/* =========================================================
   IRON PULSE — Login Page Logic
   ========================================================= */

document.addEventListener('DOMContentLoaded', () => {
  // Redirect already-logged-in users straight to their dashboard.
  const dialog = document.getElementById('forgotModal');
  const recovery = document.getElementById('recovery');
  const field = document.getElementById('recoveryValue');
  const status = document.getElementById('recoveryStatus');
  const submit = document.getElementById('recoverBtn');
  let token = new URLSearchParams(location.hash.slice(1)).get('reset');
  if (token) {
    history.replaceState(null, '', location.pathname + location.search);
    document.getElementById('recoveryLabel').textContent = 'New password (at least 6 characters)';
    field.type = 'password';
    field.minLength = 6;
    field.autocomplete = 'new-password';
    submit.textContent = 'Save password';
    dialog.showModal();
  }
  recovery.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    status.textContent = 'Please wait…';
    try {
      const result = await apiRequest(token ? '/reset-password' : '/forgot-password', {
        method: 'POST', body: JSON.stringify(token ? { token, password: field.value } : { email: field.value.trim() }),
      });
      if (!result.success) throw new Error('Please try again.');
      if (token) {
        Auth.clearSession();
        history.replaceState(null, '', location.pathname + location.search + '#updated');
        location.reload();
        return;
      }
      status.textContent = 'If an active account matches, check your inbox for a link valid for 15 minutes. If it does not arrive, contact the front desk.';
    } catch (err) {
      status.textContent = err.message;
    } finally {
      submit.disabled = false;
    }
  });
  if (location.hash === '#updated') {
    history.replaceState(null, '', location.pathname + location.search);
    showToast('Password updated. Log in with your new password.', 'success');
  }
  if (!token && Auth.isLoggedIn()) {
    const user = Auth.getUser();
    window.location.href = user?.role === 'admin' ? 'admin.html' : memberDestination;
    return;
  }

  const form = document.getElementById('loginForm');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const loginBtn = document.getElementById('loginBtn');
  const loginBtnText = document.getElementById('loginBtnText');

  const requestError = form.querySelector('.request-error');
  const fields = [...form.querySelectorAll('.form-error')].map(error => {
    const input = document.getElementById(error.id === 'confirmError' ? 'confirmPassword' : error.id.replace('Error', ''));
    input.setAttribute('aria-describedby', error.id);
    input.addEventListener('input', () => {
      error.classList.remove('show');
      input.removeAttribute('aria-invalid');
      requestError.textContent = '';
    });
    return { input, error };
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (loginBtn.disabled) return;
    requestError.textContent = '';
    const label = loginBtnText.innerHTML;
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

    fields.forEach(({input, error}) => input.setAttribute('aria-invalid', String(error.classList.contains('show'))));
    if (!valid) {
      form.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }

    loginBtn.disabled = true;
    loginBtnText.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Logging in...';

    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: emailInput.value.trim(), password: passwordInput.value, rememberMe: document.getElementById("rememberMe").checked }),
      });

      Auth.setSession(data.token, data.user);
      showToast('Login successful! Redirecting...', 'success');

      setTimeout(() => {
        window.location.href = data.user.role === 'admin' ? 'admin.html' : memberDestination;
      }, 600);
    } catch (err) {
      requestError.textContent = err.message;
      requestError.scrollIntoView({block: 'nearest'});
      loginBtn.disabled = false;
      loginBtnText.innerHTML = label;
    }
  });

  document.getElementById('forgotPasswordLink').addEventListener('click', event => {
    event.preventDefault();
    if (!token) {
      field.value = emailInput.value.trim();
      status.textContent = '';
      apiRequest('/email-options').then(options => {
        if (options.recovery === false) {
          status.textContent = 'Password reset email is not configured. Contact the gym administrator for help.';
          submit.disabled = true;
        } else {
          submit.disabled = false;
        }
      }).catch(() => { submit.disabled = false; });
    }
    dialog.showModal();
  });
});
