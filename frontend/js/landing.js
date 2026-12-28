/* Landing interactions: external listener avoids inline-handler/CSP failures. */
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('landingBmiForm');
  const height = document.getElementById('lHeight');
  const weight = document.getElementById('lWeight');
  const result = document.getElementById('lBmiResult');
  const category = document.getElementById('lBmiCategory');
  const error = document.getElementById('bmiError');
  function resetResult() {
    result.textContent = '—';
    category.textContent = 'Enter your measurements';
    category.className = 'badge badge-muted';
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const h = Number(height.value);
    const w = Number(weight.value);
    const validHeight = height.value.trim() && Number.isFinite(h) && h > 0 && h <= 300;
    const validWeight = weight.value.trim() && Number.isFinite(w) && w > 0 && w <= 700;
    height.setAttribute('aria-invalid', String(!validHeight));
    weight.setAttribute('aria-invalid', String(!validWeight));
    if (!validHeight || !validWeight) {
      resetResult();
      error.textContent = 'Enter a positive height (up to 300 cm) and weight (up to 700 kg).';
      error.hidden = false;
      (!validHeight ? height : weight).focus();
      return;
    }
    error.hidden = true;
    const bmi = calcBmi(h, w);
    result.textContent = bmi.toFixed(1);
    category.textContent = 'BMI estimate';
    category.className = 'badge badge-active';
  });
  [height, weight].forEach(field => field.addEventListener('input', () => {
    resetResult();
    field.removeAttribute('aria-invalid');
    error.hidden = true;
  }));
  // Use the authoritative public catalog when reachable. Static displayed
  // prices are a usable first paint (not misleading zero placeholders).
  apiRequest('/membership/plans', { cache: 'no-cache' }).then(({ plans }) => {
    document.querySelectorAll('[data-plan-price]').forEach(el => {
      const price = plans?.[el.dataset.planPrice]?.monthlyPrice;
      if (Number.isFinite(price) && price > 0) el.textContent = price.toLocaleString('en-IN');
    });
  }).catch(() => {});
});
