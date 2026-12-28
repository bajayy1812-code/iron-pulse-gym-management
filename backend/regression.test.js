const test = require('node:test');
const assert = require('node:assert/strict');
const { getPlanPrice, PLAN_CATALOG } = require('./config/planCatalog');
const { authorize } = require('./middleware/authorize');
const { checkoutMembership } = require('./controllers/membershipController');
const { loginUser } = require('./controllers/authController');
const User = require('./models/User');
const Membership = require('./models/Membership');
const Payment = require('./models/Payment');
const express = require('express');

function response() {
  return {
    status(code) { this.code = code; return this; },
    json(data) { this.data = data; },
    cookie(name, value, options) { this.options = options; },
  };
}

test('checkout uses catalog totals for every displayed term', async t => {
  t.mock.method(Membership, 'create', async m => ({ ...m, _id: 'fixture' }));
  t.mock.method(Payment, 'create', async p => p);
  for (const [plan, item] of Object.entries(PLAN_CATALOG)) {
    for (const durationMonths of [1, 3, 6, 12]) {
      const res = response();
      await checkoutMembership({ user: { _id: 'fixture' }, body: { plan, durationMonths } }, res);
      assert.equal(res.code, 201);
      assert.equal(res.data.payment.amount, item.monthlyPrice * durationMonths);
      assert.equal(res.data.membership.status, 'pending');
    }
  }
  assert.equal(getPlanPrice('Unknown'), null);
  const res = response();
  await checkoutMembership({ body: { plan: 'Elite', durationMonths: -1 } }, res);
  assert.equal(res.code, 400);
});

test('admin role checks', () => {
  for (const role of ['member', 'trainer', 'admin']) {
    const res = response();
    authorize('admin')({ user: { role } }, res, () => res.status(200));
    assert.equal(res.code, role === 'admin' ? 200 : 403);
  }
});

test('remember me controls cookie lifetime and inactive accounts stay signed out', async t => {
  process.env.JWT_SECRET = require('node:crypto').randomUUID();
  const user = { _id: 'fixture', matchPassword: async () => true };
  t.mock.method(User, 'findOne', () => ({ select: async () => user }));
  for (const rememberMe of [true, false]) {
    const res = response();
    await loginUser({ body: { rememberMe } }, res);
    assert.equal(res.options.httpOnly, true);
    assert.equal(Boolean(res.options.maxAge), rememberMe);
  }
  user.isActive = false;
  const res = response();
  await loginUser({ body: {} }, res);
  assert.equal(res.code, 403);
  assert.equal(res.options, undefined);
  user.matchPassword = async () => false;
  const wrong = response();
  await loginUser({ body: {} }, wrong);
  assert.equal(wrong.code, 401);
});

test('email routes with a local mail stub and one-use reset', async t => {
  delete process.env.RESEND_API_KEY;
  Object.assign(process.env, { SMTP_URL: 'mock', PUBLIC_URL: 'https://example.org', MAIL_FROM: 'gym@example.org', CONTACT_EMAIL: 'desk@example.org' });
  const messages = [];
  t.mock.method(require('nodemailer'), 'createTransport', () => ({
    async sendMail(message) { messages.push(message); return { accepted: [message.to] }; }
  }));
  t.mock.method(User, 'findOne', () => ({ select: async () => ({ _id: 'fixture', email: 'test@example.org' }) }));
  let saved;
  t.mock.method(User, 'updateOne', async (_, data) => { saved = data; });
  t.mock.method(User, 'findOneAndUpdate', async (query, update) => {
    if (query.resetDigest !== saved.resetDigest) return null;
    assert.equal(update.$inc.sessionVersion, 1);
    saved = {};
    return {};
  });
  const app = express();
  app.use(express.json(), require('./routes/emailRoutes'));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await new Promise(resolve => server.once('listening', resolve));
  async function post(route, data) {
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/' + route, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    });
    return res.status;
  }
  const email = 'test@example.org';
  assert.equal(await post('contact', { email, name: 'Test', message: 'Inquiry' }), 200);
  assert.equal(messages[0].to, 'desk@example.org');
  assert.equal(await post('forgot-password', { email }), 202);
  const token = messages[1].text.split('#reset=')[1];
  const body = { token, password: require('node:crypto').randomUUID() };
  assert.equal(await post('reset-password', body), 200);
  assert.equal(await post('reset-password', body), 400);
  delete require.cache[require.resolve('./routes/emailRoutes')];
  delete process.env.SMTP_URL;
  const offline = express();
  offline.use(express.json(), require('./routes/emailRoutes'));
  const fallback = offline.listen(0, '127.0.0.1');
  t.after(() => fallback.close());
  await new Promise(resolve => fallback.once('listening', resolve));
  const result = await fetch('http://127.0.0.1:' + fallback.address().port + '/forgot-password', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({email}),
  });
  assert.equal(result.status, 503);
});

test('HTTPS email transport checks acceptance and preserves reply address', async () => {
  const createMailer = require('./utils/mailer');
  const settings = { RESEND_API_KEY: 'fixture', MAIL_FROM: 'studio@example.org' };
  const message = { to: 'desk@example.org', subject: 'Test', text: 'Inquiry', replyTo: 'sender@example.org' };
  const mail = createMailer(settings, async (url, options) => {
    assert.equal(url, 'https://api.resend.com/emails');
    assert.equal(JSON.parse(options.body).reply_to, message.replyTo);
    return { ok: true, json: async () => ({ id: 'fixture' }) };
  });
  assert.deepEqual((await mail.sendMail(message)).accepted, [message.to]);
  const refused = createMailer(settings, async () => ({ ok: false }));
  await assert.rejects(refused.sendMail(message), /did not accept/);
});

test('existing hash and absent activity flag work through the login route', async t => {
  const password = require('node:crypto').randomUUID();
  const hash = await require('bcryptjs').hash(password, 10);
  const user = User.hydrate({ email: 'member@example.org', password: hash, role: 'member' });
  t.mock.method(User, 'findOne', query => {
    assert.equal(query.email, user.email);
    return { select: async () => user };
  });
  const app = express();
  app.use(express.json(), require('./routes/authRoutes'));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await new Promise(resolve => server.once('listening', resolve));
  const res = await fetch('http://127.0.0.1:' + server.address().port + '/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ' Member@Example.org ', password }),
  });
  assert.equal(res.status, 200);
  assert.equal(user.password, hash);
});
