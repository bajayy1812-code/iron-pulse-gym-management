/* =========================================================
   IRON PULSE — Login Page Logic
   ========================================================= */

document.addEventListener('DOMContentLoaded', () => {
  // Redirect already-logged-in users straight to their dashboard.
  if (Auth.isLoggedIn()) {
    const user = Auth.getUser();
    window.location.href = user?.role === 'admin' ? 'admin.html' : 'dashboard.html';
    return;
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
        window.location.href = data.user.role === 'admin' ? 'admin.html' : 'dashboard.html';
      }, 600);
    } catch (err) {
      showToast(err.message, 'error');
      loginBtn.disabled = false;
      loginBtnText.textContent = 'Log In';
    }
  });

  // ---------- Forgot Password Modal (frontend UI only) ----------
  const forgotModal = document.getElementById('forgotModal');
  const forgotLink = document.getElementById('forgotPasswordLink');
  const closeForgotModal = document.getElementById('closeForgotModal');
  const cancelForgot = document.getElementById('cancelForgot');
  const sendResetLink = document.getElementById('sendResetLink');

  forgotLink?.addEventListener('click', (e) => {
    e.preventDefault();
    forgotModal.classList.add('open');
  });

  [closeForgotModal, cancelForgot].forEach((btn) =>
    btn?.addEventListener('click', () => forgotModal.classList.remove('open'))
  );

  forgotModal?.addEventListener('click', (e) => {
    if (e.target === forgotModal) forgotModal.classList.remove('open');
  });

  sendResetLink?.addEventListener('click', () => {
    const email = document.getElementById('resetEmail').value;
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      showToast('Please enter a valid email address', 'error');
      return;
    }
    forgotModal.classList.remove('open');
    showToast('If an account exists for that email, a reset link has been sent.', 'success');
  });
});
