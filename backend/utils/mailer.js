const nodemailer = require('nodemailer');

function createMailer({ RESEND_API_KEY, MAIL_FROM, SMTP_URL }, request = globalThis.fetch) {
  if (!MAIL_FROM) return null;
  if (!RESEND_API_KEY) return SMTP_URL ? nodemailer.createTransport(SMTP_URL) : null;

  return {
    async sendMail({ to, subject, text, replyTo }) {
      const response = await request('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + RESEND_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from: MAIL_FROM, to: [to], subject, text, reply_to: replyTo }),
        signal: AbortSignal.timeout(12000),
        redirect: 'error',
      });
      if (!response.ok || !(await response.json()).id) {
        throw new Error('Email provider did not accept message');
      }
      return { accepted: [to] };
    },
  };
}

module.exports = createMailer;
