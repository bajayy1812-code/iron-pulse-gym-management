/* =========================================================
   IRON PULSE — Member Dashboard Logic
   Telemetric Health Suite, Progress Analytics & Member Tools
   ========================================================= */

let attendanceChartInstance = null;
let progressChartInstance = null;
const PLAN_PRICES = { Basic: 999, Standard: 1999, Premium: 2999, Elite: 4999 };

document.addEventListener('DOMContentLoaded', () => {
  if (!Auth.requireAuth()) return;

  const user = Auth.getUser();
  if (user?.role === 'admin') {
    window.location.href = 'admin.html';
    return;
  }

  initSidebar(user);
  initLogout();
  initSectionRouting();
  initCheckIn();
  initEditProfileForm();
  initFitnessCalc();
  initProgressForm();
  initCheckout();

  // Load initial telemetry
  loadOverview();
  loadProfile();
  const preferredPlan = selectedPlan();
  if (preferredPlan) {
    showSection('membership');
    document.querySelectorAll('.sidebar-link[data-target]').forEach(el => el.classList.toggle('active', el.dataset.target === 'membership'));
    openCheckoutModal(preferredPlan);
    history.replaceState(null, '', location.pathname + location.hash);
  }
});

// ---------- Sidebar Navigation ----------
function initSidebar(user) {
  document.getElementById('sidebarUserName').textContent = user?.name || 'Member';
  document.getElementById('sidebarAvatar').textContent = initials(user?.name);

  const toggle = document.getElementById('sidebarToggle');
  const sidebar = document.getElementById('sidebar');
  toggle?.addEventListener('click', () => sidebar.classList.toggle('open'));

  // Close sidebar on click outside on mobile
  document.addEventListener('click', (e) => {
    if (window.innerWidth <= 1024 && !sidebar.contains(e.target) && !toggle.contains(e.target)) {
      sidebar.classList.remove('open');
    }
  });
}

function initLogout() {
  document.getElementById('logoutBtn').addEventListener('click', (e) => {
    e.preventDefault();
    Auth.logout();
  });
}

// ---------- Section Routing ----------
const sectionTitles = {
  overview: ['Overview', 'Your live athletic telemetry and training snapshot.'],
  profile: ['My Profile', 'Manage biometrics and account parameters.'],
  membership: ['Membership', 'Active billing plan, perks, and renewal.'],
  fitness: ['TDEE & Macros', 'Science-based metabolic & nutritional calculations.'],
  progress: ['Body Progress', 'Log weight trends and physical measurements.'],
  workout: ['Workout Routine', 'Coach-assigned split and exercise targets.'],
  diet: ['Nutrition Plan', 'Calorie-counted daily meals and macronutrients.'],
  attendance: ['Attendance Log', 'Chronological check-in logs and streaks.'],
  payments: ['Payment History', 'Invoices, methods, and transaction receipts.'],
};

function initSectionRouting() {
  const links = document.querySelectorAll('.sidebar-link[data-target]');
  links.forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const target = link.dataset.target;
      showSection(target);
      links.forEach((l) => l.classList.remove('active'));
      link.classList.add('active');
      document.getElementById('sidebar').classList.remove('open');
    });
  });
}

function showSection(target) {
  document.querySelectorAll('.dash-section').forEach((sec) => {
    sec.style.display = 'none';
    sec.classList.remove('section-enter');
  });

  const activeSection = document.getElementById(`section-${target}`);
  if (!activeSection) return;

  activeSection.style.display = 'block';
  void activeSection.offsetWidth;
  activeSection.classList.add('section-enter');

  const [title, subtitle] = sectionTitles[target] || [target, ''];
  document.getElementById('pageTitle').textContent = title;
  document.getElementById('pageSubtitle').textContent = subtitle;

  // Lazy-load relevant data per section
  if (target === 'membership') loadMembership();
  if (target === 'fitness') loadFitness();
  if (target === 'progress') loadProgress();
  if (target === 'workout') loadWorkout();
  if (target === 'diet') loadDiet();
  if (target === 'attendance') loadAttendanceHistory();
  if (target === 'payments') loadPaymentsHistory();
}

// ---------- Check-In ----------
function initCheckIn() {
  document.getElementById('checkInBtn')?.addEventListener('click', async () => {
    try {
      await apiRequest('/attendance', { method: 'POST' });
      showToast('Checked in successfully! Keep up the momentum! 🔥', 'success');
      loadOverview();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

// ---------- Overview Section ----------
async function loadOverview() {
  try {
    const { records } = await apiRequest('/attendance?limit=30');
    animateCountUp(document.getElementById('statAttendance'), records.length);

    // Calculate streak
    let streak = 0;
    const sorted = [...records].sort((a, b) => new Date(b.date) - new Date(a.date));
    let cursor = new Date();
    cursor.setHours(0, 0, 0, 0);

    for (const rec of sorted) {
      const recDate = new Date(rec.date);
      recDate.setHours(0, 0, 0, 0);
      if (recDate.getTime() === cursor.getTime()) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      } else if (recDate.getTime() < cursor.getTime()) {
        break;
      }
    }
    const badge = document.getElementById('statStreakBadge');
    if (badge) badge.innerHTML = `<i class="fa-solid fa-fire"></i> ${streak} Day Streak`;

    renderAttendanceChart(sorted.slice(0, 7).reverse());
  } catch (err) {
    // handled gracefully
  }

  // Load membership info
  try {
    const { memberships } = await apiRequest('/membership?status=active');
    const active = memberships[0];
    const statMs = document.getElementById('statMembership');
    const miniCard = document.getElementById('membershipMiniCard');

    if (active) {
      if (statMs) statMs.textContent = active.plan;
      const daysLeft = Math.max(0, Math.ceil((new Date(active.endDate) - new Date()) / (1000 * 60 * 60 * 24)));
      if (miniCard) {
        miniCard.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <div>
              <h4 style="font-size:1.15rem;font-family:var(--font-heading);">${escapeHtml(active.plan)} Plan</h4>
              <span class="text-muted" style="font-size:0.82rem;">${formatCurrency(active.price)} · ${active.durationMonths} Month Duration</span>
            </div>
            ${statusBadge(active.status)}
          </div>
          <div class="progress-bar-track" style="margin-bottom:12px;">
            <div class="progress-bar-fill" style="width:${Math.min(100, Math.max(10, (daysLeft / (active.durationMonths * 30)) * 100))}%;"></div>
          </div>
          <ul class="info-list">
            <li><span>Valid Until</span><strong>${formatDate(active.endDate)} (${daysLeft} days left)</strong></li>
            <li><span>Features</span><span>${active.features?.slice(0, 2).join(', ') || 'Full Gym Access'}</span></li>
          </ul>`;
      }
    } else {
      if (statMs) statMs.textContent = 'None';
      if (miniCard) {
        miniCard.innerHTML = `
          <p class="text-muted" style="font-size:0.9rem;margin-bottom:16px;">No active membership plan enrolled.</p>
          <button class="btn btn-primary btn-sm" onclick="showSection('membership')">
            <i class="fa-solid fa-crown"></i> Choose a Membership Plan
          </button>`;
      }
    }
  } catch {
    /* non-fatal */
  }

  // Load latest fitness targets
  try {
    const { fitness } = await apiRequest('/fitness/latest');
    if (fitness) {
      animateCountUp(document.getElementById('statCalories'), fitness.targetCalories, { suffix: ' kcal' });
      animateCountUp(document.getElementById('statBmi'), fitness.bmi, { decimals: 1 });
    }
  } catch {
    /* non-fatal */
  }
}

function renderAttendanceChart(records) {
  const ctx = document.getElementById('attendanceChart');
  if (!ctx) return;

  const labels = records.map((r) =>
    new Date(r.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })
  );
  const data = records.map(() => 1);

  if (attendanceChartInstance) attendanceChartInstance.destroy();
  attendanceChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels.length ? labels : ['No check-ins yet'],
      datasets: [
        {
          label: 'Check-in Status',
          data: data.length ? data : [0],
          backgroundColor: '#c8ff3d',
          borderRadius: 8,
          maxBarThickness: 38,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: () => 'Present (Session Completed)',
          },
        },
      },
      scales: {
        y: { display: false, beginAtZero: true, max: 1.5 },
        x: {
          grid: { display: false },
          ticks: { color: '#94a3b8', font: { family: 'Inter', size: 11 } },
        },
      },
    },
  });
}

// ---------- Profile Section ----------
async function loadProfile() {
  try {
    const { user } = await apiRequest('/users/profile');
    document.getElementById('profileName').textContent = user.name;
    document.getElementById('profileRole').innerHTML = `<i class="fa-solid fa-shield-halved"></i> ${escapeHtml(user.role.toUpperCase())}`;
    document.getElementById('profileAvatarLg').textContent = initials(user.name);
    document.getElementById('infoEmail').textContent = user.email;
    document.getElementById('infoPhone').textContent = user.phone || '—';
    document.getElementById('infoAgeGender').textContent = `${user.age || '—'} yrs / ${user.gender ? user.gender.charAt(0).toUpperCase() + user.gender.slice(1) : '—'}`;
    document.getElementById('infoTrainer').textContent = user.trainer ? `${user.trainer.name} (${user.trainer.email})` : 'None assigned yet';
    document.getElementById('infoJoin').textContent = formatDate(user.joinDate || user.createdAt);

    if (document.getElementById('athleteIdTag') && user._id) {
      document.getElementById('athleteIdTag').textContent = `ID #IP-${user._id.slice(-4).toUpperCase()}`;
    }

    const heightEl = document.getElementById('quickHeight');
    const weightEl = document.getElementById('quickWeight');
    const quickBmiEl = document.getElementById('quickBmi');
    if (heightEl) heightEl.textContent = user.height ? `${user.height} cm` : '—';
    if (weightEl) weightEl.textContent = user.weight ? `${user.weight} kg` : '—';

    if (user.height && user.weight) {
      const bmi = calcBmi(user.height, user.weight);
      if (quickBmiEl) quickBmiEl.textContent = bmi;
      animateCountUp(document.getElementById('statBmi'), bmi, { decimals: 1 });
    }

    // Try to load active tier tag
    try {
      const { memberships } = await apiRequest('/membership?status=active');
      const active = memberships[0];
      const tierEl = document.getElementById('profileTierTag');
      if (tierEl) {
        tierEl.innerHTML = active ? `<i class="fa-solid fa-crown"></i> ${escapeHtml(active.plan)} Tier` : `<i class="fa-solid fa-id-card"></i> No Active Tier`;
      }
    } catch {
      /* non-fatal */
    }

    // Fill form
    document.getElementById('editName').value = user.name || '';
    document.getElementById('editPhone').value = user.phone || '';
    document.getElementById('editAge').value = user.age || '';
    document.getElementById('editGender').value = user.gender || 'other';
    document.getElementById('editHeight').value = user.height || '';
    document.getElementById('editWeight').value = user.weight || '';
    if (user.activityLevel) document.getElementById('editActivity').value = user.activityLevel;
    if (user.fitnessGoal) document.getElementById('editGoal').value = user.fitnessGoal;
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function initEditProfileForm() {
  document.getElementById('editProfileForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('saveProfileBtn');
    btn.disabled = true;

    try {
      await apiRequest('/users/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: document.getElementById('editName').value.trim(),
          phone: document.getElementById('editPhone').value.trim(),
          age: Number(document.getElementById('editAge').value) || undefined,
          gender: document.getElementById('editGender').value,
          height: Number(document.getElementById('editHeight').value) || undefined,
          weight: Number(document.getElementById('editWeight').value) || undefined,
          activityLevel: document.getElementById('editActivity').value,
          fitnessGoal: document.getElementById('editGoal').value,
        }),
      });

      showToast('Profile updated successfully!', 'success');
      const user = Auth.getUser();
      user.name = document.getElementById('editName').value.trim();
      Auth.setSession(null, user);
      document.getElementById('sidebarUserName').textContent = user.name;
      loadProfile();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });
}

// ---------- Membership & Checkout ----------
async function loadMembership() {
  const detailsEl = document.getElementById('membershipDetails');
  const catalogEl = document.getElementById('availablePlansGrid');

  try {
    const [msRes, plansRes] = await Promise.all([
      apiRequest('/membership'),
      apiRequest('/membership/plans'),
    ]);

    const active = msRes.memberships?.find((m) => m.status === 'active');
    if (active) {
      const daysLeft = Math.max(0, Math.ceil((new Date(active.endDate) - new Date()) / (1000 * 60 * 60 * 24)));
      detailsEl.innerHTML = `
        <div class="dash-grid-2" style="align-items:center;">
          <div>
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px;">
              <h2 style="font-size:2rem;margin:0;">${escapeHtml(active.plan)} Tier</h2>
              ${statusBadge(active.status)}
            </div>
            <p class="text-secondary" style="margin-bottom:18px;">Enrolled on ${formatDate(active.startDate)} · Renews ${formatDate(active.endDate)} (${daysLeft} days remaining)</p>
            <div class="progress-bar-track" style="height:10px;margin-bottom:20px;">
              <div class="progress-bar-fill" style="width:${Math.min(100, Math.max(8, (daysLeft / (active.durationMonths * 30)) * 100))}%;"></div>
            </div>
            <ul class="plan-features">
              ${active.features?.map((f) => `<li><i class="fa-solid fa-check"></i> ${escapeHtml(f)}</li>`).join('') || ''}
            </ul>
          </div>
          <div style="background:var(--bg-elevated);padding:24px;border-radius:var(--radius-lg);text-align:center;border:1px solid var(--border-glass);">
            <div class="text-muted" style="font-size:0.82rem;text-transform:uppercase;letter-spacing:1px;">Investment</div>
            <div class="plan-price" style="font-size:2.8rem;margin:8px 0;">${formatCurrency(active.price)}</div>
            <span class="text-secondary" style="font-size:0.85rem;">Total for ${active.durationMonths} months</span>
          </div>
        </div>`;
    } else {
      detailsEl.innerHTML = `
        <div class="empty-state">
          <i class="fa-solid fa-id-card-clip"></i>
          <p>You currently do not have an active membership plan.</p>
          <button class="btn btn-primary" onclick="openCheckoutModal('Premium')"><i class="fa-solid fa-crown"></i> Enroll in a Plan Now</button>
        </div>`;
    }

    // Render available plans catalog
    if (plansRes.plans && catalogEl) {
      Object.entries(plansRes.plans).forEach(([name, plan]) => {
        if (Object.hasOwn(PLAN_PRICES, name) && Number.isFinite(plan.monthlyPrice)) {
          PLAN_PRICES[name] = plan.monthlyPrice;
          const option = Array.from(document.getElementById('coPlan').options).find(o => o.value === name);
          if (option) option.textContent = name + ' — ' + formatCurrency(plan.monthlyPrice) + ' / mo';
        }
      });
      document.getElementById('coPlan').dispatchEvent(new Event('change'));
      catalogEl.innerHTML = Object.entries(plansRes.plans)
        .map(([name, plan]) => `
          <div class="plan-card glass-card ${name === 'Premium' ? 'featured' : ''}">
            ${name === 'Premium' ? '<span class="plan-badge">Popular Choice</span>' : ''}
            <h3>${escapeHtml(name)}</h3>
            <div class="plan-price">₹${plan.monthlyPrice.toLocaleString('en-IN')}<span class="unit">/mo</span></div>
            <ul class="plan-features">
              ${plan.features.map((f) => `<li><i class="fa-solid fa-check"></i> ${escapeHtml(f)}</li>`).join('')}
            </ul>
            <button class="btn ${name === 'Premium' ? 'btn-primary' : 'btn-outline'} btn-block" onclick="openCheckoutModal('${name}')">
              Select ${escapeHtml(name)}
            </button>
          </div>`)
        .join('');
    }
  } catch (err) {
    detailsEl.innerHTML = `<p class="text-danger">${escapeHtml(err.message)}</p>`;
  }
}

function initCheckout() {
  const modal = document.getElementById('checkoutModal');
  const closeBtn = document.getElementById('closeCheckoutModal');
  const form = document.getElementById('checkoutForm');
  const planSelect = document.getElementById('coPlan');
  const durationSelect = document.getElementById('coDuration');
  const totalAmountEl = document.getElementById('coTotalAmount');

  function updateTotal() {
    const plan = planSelect.value;
    const months = Number(durationSelect.value);
    const base = PLAN_PRICES[plan] || 999;
    const total = base * months;
    totalAmountEl.textContent = formatCurrency(total);
  }

  planSelect?.addEventListener('change', updateTotal);
  durationSelect?.addEventListener('change', updateTotal);

  closeBtn?.addEventListener('click', () => modal.classList.remove('open'));
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });

  document.getElementById('upgradePlanBtn')?.addEventListener('click', () => openCheckoutModal('Premium'));

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('coConfirmBtn');
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Processing Authorization...';

    try {
      // Step 1: Create pending checkout
      const checkoutData = await apiRequest('/membership/checkout', {
        method: 'POST',
        body: JSON.stringify({
          plan: planSelect.value,
          durationMonths: Number(durationSelect.value),
          method: document.getElementById('coPaymentMethod').value,
        }),
      });

      // Step 2: Confirm sandbox payment
      if (checkoutData.payment?._id) {
        await apiRequest(`/payment/${checkoutData.payment._id}/confirm`, {
          method: 'POST',
        });
      }

      showToast('Demo membership activated. Sandbox payment recorded.', 'success');
      modal.classList.remove('open');
      loadMembership();
      loadOverview();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-lock"></i> Confirm Demo Membership';
    }
  });
}

function openCheckoutModal(planName = 'Premium') {
  const modal = document.getElementById('checkoutModal');
  const planSelect = document.getElementById('coPlan');
  if (planSelect && planName) planSelect.value = planName;
  modal.classList.add('open');
  const plan = planSelect.value;
  const months = Number(document.getElementById('coDuration').value || 3);
  const total = (PLAN_PRICES[plan] || 999) * months;
  document.getElementById('coTotalAmount').textContent = formatCurrency(total);
}

// ---------- Fitness & Macros Suite ----------
async function loadFitness() {
  try {
    const { user } = await apiRequest('/users/profile');
    if (user.height) document.getElementById('fHeight').value = user.height;
    if (user.weight) document.getElementById('fWeight').value = user.weight;
    if (user.activityLevel) document.getElementById('fActivity').value = user.activityLevel;
    if (user.fitnessGoal) {
      document.getElementById('fGoal').value = user.fitnessGoal;
      document.querySelectorAll('#calcGoalChips .goal-chip').forEach((chip) => {
        chip.classList.toggle('active', chip.dataset.goal === user.fitnessGoal);
      });
    }

    const { fitness } = await apiRequest('/fitness/latest');
    if (fitness) {
      displayFitnessResults(fitness);
    }
  } catch {
    /* non-fatal */
  }
}

function displayFitnessResults(data) {
  document.getElementById('resTargetCal').textContent = Math.round(data.targetCalories || data.targets?.dailyCalories);
  document.getElementById('resGoalBadge').textContent = (data.goal || 'Custom').toUpperCase();
  document.getElementById('resTdee').textContent = Math.round(data.maintenanceCalories || data.tdee);
  document.getElementById('resProtein').textContent = Math.round(data.protein || data.targets?.protein);
  document.getElementById('resProteinCal').textContent = Math.round((data.protein || data.targets?.protein) * 4);
  document.getElementById('resCarbs').textContent = Math.round(data.carbs || data.targets?.carbs);
  document.getElementById('resCarbsCal').textContent = Math.round((data.carbs || data.targets?.carbs) * 4);
  document.getElementById('resFat').textContent = Math.round(data.fat || data.targets?.fat);
  document.getElementById('resFatCal').textContent = Math.round((data.fat || data.targets?.fat) * 9);
  document.getElementById('resBmr').textContent = `${Math.round(data.bmr)} kcal`;
  document.getElementById('resBmiCategory').textContent = `${data.bmiCategory} (BMI: ${data.bmi})`;
}

function initFitnessCalc() {
  const chips = document.querySelectorAll('#calcGoalChips .goal-chip');
  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      chips.forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      document.getElementById('fGoal').value = chip.dataset.goal;
    });
  });

  document.getElementById('fitnessCalcForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('calcSubmitBtn');
    btn.disabled = true;

    try {
      const data = await apiRequest('/fitness/calculate', {
        method: 'POST',
        body: JSON.stringify({
          height: Number(document.getElementById('fHeight').value),
          weight: Number(document.getElementById('fWeight').value),
          activityLevel: document.getElementById('fActivity').value,
          goal: document.getElementById('fGoal').value,
        }),
      });

      showToast('Fitness metrics & macro split calculated and saved!', 'success');
      displayFitnessResults(data.result);
      loadOverview();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });
}

// ---------- Progress & Body Tracking ----------
async function loadProgress() {
  try {
    const { entries } = await apiRequest('/progress');
    renderProgressChart(entries || []);
    renderProgressTable(entries || []);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderProgressChart(entries) {
  const ctx = document.getElementById('progressChart');
  if (!ctx) return;

  const sorted = [...entries].sort((a, b) => new Date(a.date) - new Date(b.date));
  const labels = sorted.map((e) => formatDate(e.date));
  const weights = sorted.map((e) => e.weight);

  if (progressChartInstance) progressChartInstance.destroy();
  progressChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels.length ? labels : ['No records'],
      datasets: [
        {
          label: 'Weight (kg)',
          data: weights.length ? weights : [0],
          borderColor: '#c8ff3d',
          backgroundColor: 'rgba(200, 255, 61, 0.12)',
          fill: true,
          tension: 0.35,
          pointBackgroundColor: '#c8ff3d',
          pointRadius: 5,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
      },
      scales: {
        y: {
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#94a3b8' },
        },
        x: {
          grid: { display: false },
          ticks: { color: '#94a3b8' },
        },
      },
    },
  });
}

function renderProgressTable(entries) {
  const tbody = document.getElementById('progressTableBody');
  if (!tbody) return;

  if (!entries.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty-state"><i class="fa-solid fa-weight-scale"></i><p>No progress records logged yet. Use the form above to record your first entry.</p></td></tr>`;
    return;
  }

  const sorted = [...entries].sort((a, b) => new Date(b.date) - new Date(a.date));
  tbody.innerHTML = sorted
    .map((e) => `
      <tr>
        <td><strong>${formatDate(e.date)}</strong></td>
        <td><strong style="color:var(--volt);">${e.weight} kg</strong></td>
        <td>${e.bodyFatPercent ? e.bodyFatPercent + '%' : '—'}</td>
        <td>${e.measurements?.chest ? e.measurements.chest + ' cm' : '—'}</td>
        <td>${e.measurements?.waist ? e.measurements.waist + ' cm' : '—'}</td>
        <td><span class="text-secondary">${escapeHtml(e.notes || '—')}</span></td>
        <td>
          <button class="action-btn danger" onclick="deleteProgressEntry('${e._id}')" title="Delete entry">
            <i class="fa-solid fa-trash"></i>
          </button>
        </td>
      </tr>`)
    .join('');
}

function initProgressForm() {
  document.getElementById('logProgressForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/progress', {
        method: 'POST',
        body: JSON.stringify({
          weight: Number(document.getElementById('pWeight').value),
          bodyFatPercent: Number(document.getElementById('pBodyFat').value) || undefined,
          measurements: {
            chest: Number(document.getElementById('pChest').value) || undefined,
            waist: Number(document.getElementById('pWaist').value) || undefined,
          },
          notes: document.getElementById('pNotes').value.trim(),
        }),
      });

      showToast('Progress entry logged successfully! 📈', 'success');
      document.getElementById('logProgressForm').reset();
      loadProgress();
      loadOverview();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

async function deleteProgressEntry(id) {
  if (!confirm('Are you sure you want to delete this progress log?')) return;
  try {
    await apiRequest(`/progress/${id}`, { method: 'DELETE' });
    showToast('Progress log removed', 'success');
    loadProgress();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ---------- Workout Routine ----------
async function loadWorkout() {
  const container = document.getElementById('workoutContent');
  try {
    const { workouts } = await apiRequest('/workout');
    if (!workouts || !workouts.length) {
      container.innerHTML = `
        <div class="empty-state">
          <i class="fa-solid fa-dumbbell"></i>
          <p>No customized workout routine assigned yet. Your coach will upload your plan shortly.</p>
        </div>`;
      return;
    }

    const plan = workouts[0];
    container.innerHTML = `
      <div style="margin-bottom:24px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div>
          <h2 style="font-size:1.6rem;margin-bottom:4px;">${escapeHtml(plan.title)}</h2>
          <span class="badge badge-active"><i class="fa-solid fa-bullseye"></i> Goal: ${escapeHtml(plan.goal)}</span>
        </div>
      </div>
      <div class="routine-cards-grid">
        ${plan.schedule
          .map((day) => `
            <div class="routine-card">
              <div class="routine-header">
                <span class="routine-day-badge">${escapeHtml(day.day)}</span>
                <span class="routine-focus">${escapeHtml(day.focus || 'Training Split')}</span>
              </div>
              <div style="margin-top:12px;">
                ${day.exercises
                  .map((ex) => `
                    <div class="exercise-item">
                      <div><strong>${escapeHtml(ex.name)}</strong></div>
                      <div class="exercise-sets-chip">${ex.sets} sets × ${escapeHtml(ex.reps)} reps</div>
                      <div class="exercise-rest-chip"><i class="fa-regular fa-clock"></i> ${ex.restSeconds || 60}s rest</div>
                    </div>`)
                  .join('')}
              </div>
            </div>`)
          .join('')}
      </div>`;
  } catch (err) {
    container.innerHTML = `<p class="text-danger">${escapeHtml(err.message)}</p>`;
  }
}

// ---------- Diet Plan ----------
async function loadDiet() {
  const container = document.getElementById('dietContent');
  try {
    const { diets } = await apiRequest('/diet');
    if (!diets || !diets.length) {
      container.innerHTML = `
        <div class="empty-state">
          <i class="fa-solid fa-apple-whole"></i>
          <p>No customized nutrition plan assigned yet. Your coach will upload your meal plan shortly.</p>
        </div>`;
      return;
    }

    const diet = diets[0];
    container.innerHTML = `
      <div style="margin-bottom:24px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div>
          <h2 style="font-size:1.6rem;margin-bottom:4px;">${escapeHtml(diet.title)}</h2>
          <span class="badge badge-active"><i class="fa-solid fa-fire"></i> Target: ${diet.dailyCalorieTarget} kcal/day</span>
        </div>
      </div>
      <div>
        ${diet.meals
          .map((m) => `
            <div class="meal-card">
              <div class="meal-head">
                <span class="meal-title">${escapeHtml(m.name)}</span>
                <span class="meal-cal-badge">${m.calories || 0} kcal</span>
              </div>
              <div class="meal-items-list">
                ${m.items.map((it) => `<div class="meal-item-row"><i class="fa-solid fa-check"></i> ${escapeHtml(it)}</div>`).join('')}
              </div>
            </div>`)
          .join('')}
      </div>`;
  } catch (err) {
    container.innerHTML = `<p class="text-danger">${escapeHtml(err.message)}</p>`;
  }
}

// ---------- Attendance History ----------
async function loadAttendanceHistory() {
  const tbody = document.getElementById('attendanceTableBody');
  try {
    const { records } = await apiRequest('/attendance?limit=50');
    if (!records.length) {
      tbody.innerHTML = `<tr><td colspan="3" class="empty-state"><i class="fa-solid fa-calendar-xmark"></i><p>No attendance records logged yet.</p></td></tr>`;
      return;
    }
    tbody.innerHTML = records
      .map((r) => `
        <tr>
          <td><strong>${formatDate(r.date)}</strong></td>
          <td>${formatDateTime(r.checkIn)}</td>
          <td>${statusBadge(r.status)}</td>
        </tr>`)
      .join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="3" class="text-danger">${escapeHtml(err.message)}</td></tr>`;
  }
}

// ---------- Payments History ----------
async function loadPaymentsHistory() {
  const tbody = document.getElementById('paymentsTableBody');
  try {
    const { payments } = await apiRequest('/payment');
    if (!payments.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-state"><i class="fa-solid fa-receipt"></i><p>No billing or transaction records found.</p></td></tr>`;
      return;
    }
    tbody.innerHTML = payments
      .map((p) => `
        <tr>
          <td>${formatDate(p.paymentDate || p.createdAt)}</td>
          <td><strong style="color:var(--volt);">${formatCurrency(p.amount)}</strong></td>
          <td><span style="text-transform:uppercase;font-size:0.8rem;">${escapeHtml(p.method)}</span></td>
          <td><code style="font-size:0.8rem;color:var(--text-muted);">${escapeHtml(p.transactionId || '—')}</code></td>
          <td>${statusBadge(p.status)}</td>
        </tr>`)
      .join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-danger">${escapeHtml(err.message)}</td></tr>`;
  }
}
