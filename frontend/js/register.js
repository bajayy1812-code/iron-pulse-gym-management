/* =========================================================
   IRON PULSE — Registration Page Logic
   ========================================================= */

document.addEventListener('DOMContentLoaded', () => {
  if (Auth.isLoggedIn()) {
    const user = Auth.getUser();
    window.location.href = user?.role === 'admin' ? 'admin.html' : memberDestination;
    return;
  }

  const form = document.getElementById('registerForm');
  const nameInput = document.getElementById('name');
  const emailInput = document.getElementById('email');
  const phoneInput = document.getElementById('phone');
  const ageInput = document.getElementById('age');
  const genderInput = document.getElementById('gender');
  const passwordInput = document.getElementById('password');
  const confirmInput = document.getElementById('confirmPassword');
  const termsInput = document.getElementById('terms');
  const registerBtn = document.getElementById('registerBtn');
  const registerBtnText = document.getElementById('registerBtnText');

  // ---------- Password Strength Meter ----------
  const bars = [document.getElementById('bar1'), document.getElementById('bar2'), document.getElementById('bar3'), document.getElementById('bar4')];
  const strengthColors = ['#ff5470', '#ffc23d', '#4dd8ff', '#c8ff3d'];

  passwordInput.addEventListener('input', () => {
    const val = passwordInput.value;
    let score = 0;
    if (val.length >= 6) score++;
    if (val.length >= 10) score++;
    if (/[A-Z]/.test(val) && /[0-9]/.test(val)) score++;
    if (/[^A-Za-z0-9]/.test(val)) score++;

    bars.forEach((bar, i) => {
      bar.style.background = i < score ? strengthColors[Math.max(score - 1, 0)] : 'var(--bg-elevated)';
    });
  });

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
    if (registerBtn.disabled) return;
    requestError.textContent = '';
    const label = registerBtnText.innerHTML;
    let valid = true;

    const setError = (id, condition) => {
      const el = document.getElementById(id);
      if (condition) {
        el.classList.add('show');
        valid = false;
      } else {
        el.classList.remove('show');
      }
    };

    setError('nameError', nameInput.value.trim().length < 2);
    setError('emailError', !/^\S+@\S+\.\S+$/.test(emailInput.value));
    setError('passwordError', passwordInput.value.length < 6);
    setError('confirmError', confirmInput.value !== passwordInput.value || !confirmInput.value);

    setError('ageError', !ageInput.validity.valid);
    setError('termsError', !termsInput.checked);

    fields.forEach(({input, error}) => input.setAttribute('aria-invalid', String(error.classList.contains('show'))));
    if (!valid) {
      form.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }

    registerBtn.disabled = true;
    registerBtnText.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Creating account...';

    try {
      const data = await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: nameInput.value.trim(),
          email: emailInput.value.trim(),
          password: passwordInput.value,
          phone: phoneInput.value.trim(),
          age: ageInput.value ? Number(ageInput.value) : undefined,
          gender: genderInput.value,
        }),
      });

      Auth.setSession(data.token, data.user);
      showToast('Account created! Redirecting to your dashboard...', 'success');

      setTimeout(() => {
        window.location.href = data.user.role === 'admin' ? 'admin.html' : memberDestination;
      }, 600);
    } catch (err) {
      requestError.textContent = err.message;
      requestError.scrollIntoView({block: 'nearest'});
      registerBtn.disabled = false;
      registerBtnText.innerHTML = label;
    }
  });
});
