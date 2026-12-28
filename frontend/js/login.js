/* =========================================================
   IRON PULSE — Login Page Logic
   ========================================================= */

document.addEventListener('DOMContentLoaded', async () => {
  showPlanContext();
  // Redirect already-logged-in users straight to their dashboard.
  if (Auth.isLoggedIn()) {
    try {
      const { user } = await apiRequest('/auth/me');
      Auth.setSession(null, user);
      window.location.href = user?.role === 'admin' ? 'admin.html' : planDestination('dashboard.html');
      return;
    } catch { Auth.clearSession(); }
  }

  const form = document.getElementById('loginForm');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const loginBtn = document.getElementById('loginBtn');
  const loginBtnText = document.getElementById('loginBtnText');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    let valid = true;
    if (!/^\S+@\S+\.\S+$/.test(emailInput.value)) {
      document.getElementById('emailError').classList.add('show');
      valid = false;
    } else {
      document.getElementById('emailError').classList.remove('show');
    }

    if (!passwordInput.value) {
      document.getElementById('passwordError').classList.add('show');
      valid = false;
    } else {
      document.getElementById('passwordError').classList.remove('show');
    }

    if (!valid) return;

    loginBtn.disabled = true;
    loginBtnText.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Logging in...';

    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: emailInput.value.trim(), password: passwordInput.value }),
      });

      Auth.setSession(data.token, data.user);
      showToast('Login successful! Redirecting...', 'success');

      setTimeout(() => {
        window.location.href = data.user.role === 'admin' ? 'admin.html' : planDestination('dashboard.html');
      }, 600);
    } catch (err) {
      showToast(err.message, 'error');
      loginBtn.disabled = false;
      loginBtnText.textContent = 'Log In';
    }
  });

  // Keyboard and focus management for the honest recovery notice.
  const modal = document.getElementById('forgotModal');
  const trigger = document.getElementById('forgotPasswordLink');
  const close = document.getElementById('closeForgotModal');
  const cancel = document.getElementById('cancelForgot');
  function dismiss() { modal.classList.remove('open'); trigger.focus(); }
  trigger?.addEventListener('click', event => {
    event.preventDefault(); modal.classList.add('open'); close.focus();
  });
  [close, cancel].forEach(btn => btn?.addEventListener('click', dismiss));
  modal?.addEventListener('click', event => { if (event.target === modal) dismiss(); });
  document.addEventListener('keydown', event => {
    if (!modal.classList.contains('open')) return;
    if (event.key === 'Escape') { event.preventDefault(); dismiss(); }
    if (event.key === 'Tab') { event.preventDefault(); (document.activeElement === close ? cancel : close).focus(); }
  });
});
