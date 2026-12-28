/* =========================================================
   IRON PULSE — Executive Admin Panel Logic
   Analytics, Directory, Operations & Program Architecture
   ========================================================= */

let allMembersCache = [];
let allTrainersCache = [];
let membersPage = 1;
const MEMBERS_PER_PAGE = 10;
let revenueChartInstance = null;
let planChartInstance = null;
let reportGrowthChartInstance = null;
let reportAttendanceChartInstance = null;

const PLAN_PRICES = { Basic: 999, Standard: 1999, Premium: 2999, Elite: 4999 };

document.addEventListener('DOMContentLoaded', () => {
  if (!Auth.requireAuth('admin')) return;

  const user = Auth.getUser();
  document.getElementById('sidebarUserName').textContent = user?.name || 'Administrator';
  document.getElementById('sidebarAvatar').textContent = initials(user?.name);

  initSidebarToggle();
  initLogout();
  initSectionRouting();
  initModals();
  initForms();
  initMemberFilters();

  loadOverview();
});

// ---------- Sidebar & Layout ----------
function initSidebarToggle() {
  const toggle = document.getElementById('sidebarToggle');
  const sidebar = document.getElementById('sidebar');
  toggle?.addEventListener('click', () => sidebar.classList.toggle('open'));

  document.addEventListener('click', (e) => {
    if (window.innerWidth <= 1024 && !sidebar.contains(e.target) && !toggle.contains(e.target)) {
      sidebar.classList.remove('open');
    }
  });
}

function initLogout() {
  document.getElementById('logoutBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    Auth.logout();
  });
}

// ---------- Section Routing ----------
const sectionTitles = {
  overview: ['Executive Analytics', 'Real-time studio revenue, membership metrics, and facility telemetry.'],
  members: ['Member Directory', 'Search, filter, assign trainers, and manage member profiles.'],
  memberships: ['Memberships Subscriptions', 'Issue and manage membership plans and billing cycles.'],
  attendance: ['Attendance Stream', 'Daily facility check-in telemetry and presence logs.'],
  payments: ['Payment Transactions', 'Revenue stream, payment methods, and invoices.'],
  workouts: ['Workout Programs', 'Assign structured training splits and routines.'],
  diets: ['Nutrition Programs', 'Assign calorie-counted nutrition and macro targets.'],
  reports: ['Deep Reports', 'Longitudinal growth analytics and studio trends.'],
};

function initSectionRouting() {
  const links = document.querySelectorAll('.sidebar-link[data-target]');
  links.forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const target = link.dataset.target;
      document.querySelectorAll('.dash-section').forEach((s) => {
        s.style.display = 'none';
        s.classList.remove('section-enter');
      });

      const sec = document.getElementById(`section-${target}`);
      if (sec) {
        sec.style.display = 'block';
        void sec.offsetWidth;
        sec.classList.add('section-enter');
      }

      links.forEach((l) => l.classList.remove('active'));
      link.classList.add('active');
      document.getElementById('sidebar').classList.remove('open');

      const [title, subtitle] = sectionTitles[target] || [target, ''];
      document.getElementById('pageTitle').textContent = title;
      document.getElementById('pageSubtitle').textContent = subtitle;

      if (target === 'members') loadMembers();
      if (target === 'memberships') loadMemberships();
      if (target === 'attendance') loadAttendance();
      if (target === 'payments') loadPayments();
      if (target === 'workouts') loadWorkouts();
      if (target === 'diets') loadDiets();
      if (target === 'reports') loadReports();
    });
  });

  document.getElementById('addMemberTopBtn')?.addEventListener('click', () => openMemberModal());
}

// ---------- Executive Analytics Dashboard ----------
async function loadOverview() {
  try {
    const data = await apiRequest('/analytics/dashboard');
    const { stats, charts, recent } = data;

    // Stat Cards
    animateCountUp(document.getElementById('statTotalMembers'), stats.totalMembers);
    animateCountUp(document.getElementById('statActiveMemberships'), stats.activeMemberships);
    animateCountUp(document.getElementById('statTodayAttendance'), stats.todayAttendanceCount);
    animateCountUp(document.getElementById('statRevenue'), stats.totalRevenue, { suffix: '', prefix: '₹' });
    document.getElementById('statRevenue').textContent = formatCurrency(stats.totalRevenue);

    document.getElementById('statAttendanceRate').textContent = `${stats.attendanceRate}% check-in`;
    document.getElementById('statNewMembersTag').textContent = `+${stats.newMembersThisMonth} this month`;

    // Charts
    renderRevenueChart(charts.revenueTrend);
    renderPlanDistributionChart(charts.planDistribution);

    // Recent Members Table
    const recentMembersTbody = document.getElementById('recentMembersBody');
    if (recentMembersTbody && recent.members) {
      if (!recent.members.length) {
        recentMembersTbody.innerHTML = `<tr><td colspan="4" class="text-muted text-center" style="padding:20px;">No recent members found.</td></tr>`;
      } else {
        recentMembersTbody.innerHTML = recent.members
          .map((m) => `
            <tr>
              <td><strong>${escapeHtml(m.name)}</strong></td>
              <td>${escapeHtml(m.email)}</td>
              <td>${formatDate(m.createdAt)}</td>
              <td>${m.isActive ? '<span class="badge badge-active">Active</span>' : '<span class="badge badge-expired">Inactive</span>'}</td>
            </tr>`)
          .join('');
      }
    }

    // Expiring Memberships Alert
    const expiringTbody = document.getElementById('expiringMembersBody');
    if (expiringTbody && recent.expiringMemberships) {
      if (!recent.expiringMemberships.length) {
        expiringTbody.innerHTML = `<tr><td colspan="4" class="text-muted text-center" style="padding:20px;">No memberships expiring in next 7 days.</td></tr>`;
      } else {
        expiringTbody.innerHTML = recent.expiringMemberships
          .map((ms) => `
            <tr>
              <td><strong>${escapeHtml(ms.user?.name || 'Member')}</strong></td>
              <td><span class="badge badge-pending">${escapeHtml(ms.plan)}</span></td>
              <td>${formatDate(ms.endDate)}</td>
              <td><button class="btn btn-outline btn-sm" onclick="renewMemberPlan('${ms._id}', '${ms.user?._id}')">Renew</button></td>
            </tr>`)
          .join('');
      }
    }
  } catch (err) {
    showToast(`Failed to load analytics: ${err.message}`, 'error');
  }
}

function renderRevenueChart(trend) {
  const ctx = document.getElementById('revenueChart');
  if (!ctx) return;

  const labels = trend.map((t) => t.label);
  const data = trend.map((t) => t.value);

  if (revenueChartInstance) revenueChartInstance.destroy();
  revenueChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Monthly Revenue (₹)',
          data,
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
        tooltip: {
          callbacks: {
            label: (ctx) => `Revenue: ₹${ctx.parsed.y.toLocaleString('en-IN')}`,
          },
        },
      },
      scales: {
        y: {
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: {
            color: '#94a3b8',
            callback: (v) => `₹${(v / 1000).toFixed(0)}k`,
          },
        },
        x: {
          grid: { display: false },
          ticks: { color: '#94a3b8' },
        },
      },
    },
  });
}

function renderPlanDistributionChart(distribution) {
  const ctx = document.getElementById('planChart');
  if (!ctx) return;

  const labels = distribution.map((d) => d.plan);
  const data = distribution.map((d) => d.count);

  if (planChartInstance) planChartInstance.destroy();
  planChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: labels.length ? labels : ['No Active Plans'],
      datasets: [
        {
          data: data.length ? data : [1],
          backgroundColor: ['#c8ff3d', '#00f0ff', '#ff4757', '#a855f7', '#10b981'],
          borderColor: '#151b22',
          borderWidth: 3,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: '#94a3b8', font: { family: 'Inter', size: 12 }, padding: 14 },
        },
      },
      cutout: '70%',
    },
  });
}

// ---------- Member Management ----------
async function loadMembers() {
  const tbody = document.getElementById('membersTableBody');
  const search = document.getElementById('memberSearch')?.value.trim() || '';
  const role = document.getElementById('memberRoleFilter')?.value || '';
  const status = document.getElementById('memberStatusFilter')?.value || '';

  let query = `?page=${membersPage}&limit=${MEMBERS_PER_PAGE}`;
  if (search) query += `&search=${encodeURIComponent(search)}`;
  if (role) query += `&role=${encodeURIComponent(role)}`;
  if (status) query += `&isActive=${encodeURIComponent(status)}`;

  try {
    const data = await apiRequest(`/users${query}`);
    const { users, total, pages } = data;
    allMembersCache = users;

    if (!users.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-state"><i class="fa-solid fa-user-slash"></i><p>No members found matching your search parameters.</p></td></tr>`;
      renderPagination('membersPagination', 1, 1, () => {});
      return;
    }

    tbody.innerHTML = users
      .map((u) => `
        <tr>
          <td>
            <div style="display:flex;align-items:center;gap:10px;">
              <div class="sidebar-avatar" style="width:32px;height:32px;font-size:0.85rem;">${initials(u.name)}</div>
              <strong>${escapeHtml(u.name)}</strong>
            </div>
          </td>
          <td>${escapeHtml(u.email)}</td>
          <td>${escapeHtml(u.phone || '—')}</td>
          <td><span class="badge ${u.role === 'admin' ? 'badge-pending' : u.role === 'trainer' ? 'badge-active' : 'badge-muted'}">${escapeHtml(u.role)}</span></td>
          <td>${u.trainer ? escapeHtml(u.trainer.name) : '<span class="text-muted">—</span>'}</td>
          <td>${u.isActive ? '<span class="badge badge-active">Active</span>' : '<span class="badge badge-expired">Inactive</span>'}</td>
          <td>
            <div style="display:flex;gap:6px;">
              ${u.isActive === false ? '<button class="btn btn-outline btn-sm" data-reactivate="' + escapeHtml(u._id) + '">Reactivate</button>' : ''}
              <button class="action-btn" onclick="openMemberModalById('${u._id}')" title="Edit Member"><i class="fa-solid fa-pen"></i></button>
              <button class="action-btn danger" onclick="deleteUser('${u._id}')" title="Delete Member"><i class="fa-solid fa-trash"></i></button>
            </div>
          </td>
        </tr>`)
      .join('');

    renderPagination('membersPagination', membersPage, pages, (p) => {
      membersPage = p;
      loadMembers();
    });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-danger">${escapeHtml(err.message)}</td></tr>`;
  }
}

function initMemberFilters() {
  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-reactivate]');
    if (!button || button.disabled) return;
    const email = button.closest('tr').cells[1].textContent;
    if (!confirm('Restore sign-in access for ' + email + '?')) return;
    button.disabled = true;
    try {
      await apiRequest('/users/' + encodeURIComponent(button.dataset.reactivate), {
        method: 'PUT', body: JSON.stringify({ isActive: true }),
      });
      showToast('Account reactivated.', 'success');
      loadMembers();
    } catch (error) {
      showToast(error.message, 'error');
      button.disabled = false;
    }
  });
  const searchInput = document.getElementById('memberSearch');
  let debounceTimeout;
  searchInput?.addEventListener('input', () => {
    clearTimeout(debounceTimeout);
    debounceTimeout = setTimeout(() => {
      membersPage = 1;
      loadMembers();
    }, 300);
  });

  document.getElementById('memberRoleFilter')?.addEventListener('change', () => {
    membersPage = 1;
    loadMembers();
  });

  document.getElementById('memberStatusFilter')?.addEventListener('change', () => {
    membersPage = 1;
    loadMembers();
  });
}

function renderPagination(containerId, current, totalPages, onChange) {
  const el = document.getElementById(containerId);
  if (!el) return;
  if (totalPages <= 1) {
    el.innerHTML = '';
    return;
  }

  let html = '';
  if (current > 1) {
    html += `<button class="page-btn" onclick="paginateMembers(${current - 1})"><i class="fa-solid fa-chevron-left"></i></button>`;
  }

  for (let i = 1; i <= totalPages; i++) {
    if (i === current) {
      html += `<button class="page-btn active">${i}</button>`;
    } else if (i === 1 || i === totalPages || (i >= current - 1 && i <= current + 1)) {
      html += `<button class="page-btn" onclick="paginateMembers(${i})">${i}</button>`;
    }
  }

  if (current < totalPages) {
    html += `<button class="page-btn" onclick="paginateMembers(${current + 1})"><i class="fa-solid fa-chevron-right"></i></button>`;
  }

  el.innerHTML = html;
  window.paginateMembers = onChange;
}

// ---------- Modals & Helpers ----------
function initModals() {
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const modalId = btn.dataset.closeModal;
      document.getElementById(modalId)?.classList.remove('open');
    });
  });

  document.querySelectorAll('.modal-overlay').forEach((overlay) => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.classList.remove('open');
    });
  });

  document.getElementById('addMemberBtn')?.addEventListener('click', () => openMemberModal());
  document.getElementById('addMembershipBtn')?.addEventListener('click', () => openModalWithMembers('membershipModal', 'msMember'));
  document.getElementById('addPaymentBtn')?.addEventListener('click', () => openModalWithMembers('paymentModal', 'payMember'));
  document.getElementById('addWorkoutBtn')?.addEventListener('click', () => openModalWithMembers('workoutModal', 'wMember'));
  document.getElementById('addDietBtn')?.addEventListener('click', () => openModalWithMembers('dietModal', 'dMember'));

  document.getElementById('msPlan')?.addEventListener('change', (e) => {
    const plan = e.target.value;
    const duration = Number(document.getElementById('msDuration')?.value || 1);
    const base = PLAN_PRICES[plan] || 999;
    document.getElementById('msPrice').value = base * duration;
  });

  document.getElementById('msDuration')?.addEventListener('change', (e) => {
    const plan = document.getElementById('msPlan')?.value || 'Premium';
    const duration = Number(e.target.value || 1);
    const base = PLAN_PRICES[plan] || 999;
    document.getElementById('msPrice').value = base * duration;
  });
}

function openModal(id) {
  document.getElementById(id)?.classList.add('open');
}
function closeModal(id) {
  document.getElementById(id)?.classList.remove('open');
}

async function ensureMembersLoaded() {
  if (allMembersCache.length) return allMembersCache;
  const { users } = await apiRequest('/users?limit=1000');
  allMembersCache = users;
  return users;
}

async function openModalWithMembers(modalId, selectId) {
  try {
    const users = await ensureMembersLoaded();
    const select = document.getElementById(selectId);
    select.innerHTML = users
      .map((u) => `<option value="${u._id}">${escapeHtml(u.name)} (${escapeHtml(u.email)})</option>`)
      .join('');
    openModal(modalId);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function openMemberModal(member = null) {
  const form = document.getElementById('memberForm');
  form.reset();
  document.getElementById('memberId').value = member?._id || '';
  document.getElementById('memberModalTitle').textContent = member ? 'Edit Member Profile' : 'Add New Member';
  document.getElementById('memberPasswordGroup').style.display = member ? 'none' : 'block';
  document.getElementById('memberPassword').required = !member;

  // Populate trainers dropdown
  try {
    const { users } = await apiRequest('/users?role=trainer');
    const trainerSelect = document.getElementById('memberTrainer');
    trainerSelect.innerHTML = '<option value="">No Trainer Assigned</option>' +
      users.map((t) => `<option value="${t._id}">${escapeHtml(t.name)} (${escapeHtml(t.email)})</option>`).join('');
  } catch {
    /* non-fatal */
  }

  if (member) {
    document.getElementById('memberName').value = member.name;
    document.getElementById('memberEmail').value = member.email;
    document.getElementById('memberPhone').value = member.phone || '';
    document.getElementById('memberRole').value = member.role;
    if (member.trainer) document.getElementById('memberTrainer').value = member.trainer._id || member.trainer;
  }
  openModal('memberModal');
}

async function openMemberModalById(id) {
  try {
    const { user } = await apiRequest(`/users/${id}`);
    openMemberModal(user);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteUser(id) {
  if (!confirm('Are you sure you want to permanently delete this user account?')) return;
  try {
    await apiRequest(`/users/${id}`, { method: 'DELETE' });
    showToast('Member deleted successfully', 'success');
    allMembersCache = [];
    loadMembers();
    loadOverview();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ---------- Forms Handling ----------
function initForms() {
  // Member Form
  document.getElementById('memberForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('memberId').value;
    const payload = {
      name: document.getElementById('memberName').value.trim(),
      email: document.getElementById('memberEmail').value.trim(),
      phone: document.getElementById('memberPhone').value.trim(),
      role: document.getElementById('memberRole').value,
      trainer: document.getElementById('memberTrainer').value || null,
    };
    if (!id) payload.password = document.getElementById('memberPassword').value;

    try {
      if (id) {
        await apiRequest(`/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
        showToast('Member profile updated successfully', 'success');
      } else {
        await apiRequest('/users', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Member account created successfully', 'success');
      }
      closeModal('memberModal');
      allMembersCache = [];
      loadMembers();
      loadOverview();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Membership Form
  document.getElementById('membershipForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/membership', {
        method: 'POST',
        body: JSON.stringify({
          user: document.getElementById('msMember').value,
          plan: document.getElementById('msPlan').value,
          price: Number(document.getElementById('msPrice').value),
          durationMonths: Number(document.getElementById('msDuration').value),
        }),
      });
      showToast('Membership issued successfully', 'success');
      closeModal('membershipModal');
      loadMemberships();
      loadOverview();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Payment Form
  document.getElementById('paymentForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/payment', {
        method: 'POST',
        body: JSON.stringify({
          user: document.getElementById('payMember').value,
          amount: Number(document.getElementById('payAmount').value),
          method: document.getElementById('payMethod').value,
        }),
      });
      showToast('Payment transaction recorded', 'success');
      closeModal('paymentModal');
      loadPayments();
      loadOverview();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Workout Form
  document.getElementById('workoutForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const dayFocus = document.getElementById('wDay').value;
    const [day, ...focusParts] = dayFocus.includes(':') ? dayFocus.split(':') : [dayFocus, ''];
    const exercises = document
      .getElementById('wExercises')
      .value.split(',')
      .map((name) => name.trim())
      .filter(Boolean)
      .map((name) => ({ name, sets: 3, reps: '10-12', restSeconds: 60 }));

    try {
      await apiRequest('/workout', {
        method: 'POST',
        body: JSON.stringify({
          user: document.getElementById('wMember').value,
          title: document.getElementById('wTitle').value.trim(),
          goal: document.getElementById('wGoal').value,
          schedule: [{ day: day.trim(), focus: focusParts.join(':').trim(), exercises }],
        }),
      });
      showToast('Workout program assigned successfully', 'success');
      closeModal('workoutModal');
      loadWorkouts();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Diet Form
  document.getElementById('dietForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const items = document
      .getElementById('dMealItems')
      .value.split(',')
      .map((i) => i.trim())
      .filter(Boolean);

    try {
      await apiRequest('/diet', {
        method: 'POST',
        body: JSON.stringify({
          user: document.getElementById('dMember').value,
          title: document.getElementById('dTitle').value.trim(),
          goal: document.getElementById('dGoal').value,
          dailyCalorieTarget: Number(document.getElementById('dCalories').value),
          meals: [
            {
              name: document.getElementById('dMealName').value.trim(),
              items,
              calories: Math.round(Number(document.getElementById('dCalories').value) / 3),
            },
          ],
        }),
      });
      showToast('Nutrition program assigned successfully', 'success');
      closeModal('dietModal');
      loadDiets();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

// ---------- Operations Loaders ----------
async function loadMemberships() {
  const tbody = document.getElementById('membershipsTableBody');
  const status = document.getElementById('membershipStatusFilter')?.value;
  let query = status ? `?status=${status}` : '';

  try {
    const { memberships } = await apiRequest(`/membership${query}`);
    if (!memberships.length) {
      tbody.innerHTML = `<tr><td colspan="8" class="empty-state"><i class="fa-solid fa-id-card"></i><p>No membership records found.</p></td></tr>`;
      return;
    }

    tbody.innerHTML = memberships
      .map((m) => `
        <tr>
          <td><strong>${escapeHtml(m.user?.name || '—')}</strong></td>
          <td><span class="badge ${m.plan === 'Elite' ? 'badge-pending' : 'badge-active'}">${escapeHtml(m.plan)}</span></td>
          <td><strong>${formatCurrency(m.price)}</strong></td>
          <td>${m.durationMonths} mo</td>
          <td>${formatDate(m.startDate)}</td>
          <td>${formatDate(m.endDate)}</td>
          <td>${statusBadge(m.status)}</td>
          <td>
            <button class="action-btn danger" onclick="deleteMembership('${m._id}')" title="Cancel Membership"><i class="fa-solid fa-trash"></i></button>
          </td>
        </tr>`)
      .join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-danger">${escapeHtml(err.message)}</td></tr>`;
  }
}

async function deleteMembership(id) {
  if (!confirm('Are you sure you want to delete/cancel this membership?')) return;
  try {
    await apiRequest(`/membership/${id}`, { method: 'DELETE' });
    showToast('Membership deleted', 'success');
    loadMemberships();
    loadOverview();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function loadAttendance() {
  const tbody = document.getElementById('attendanceTableBody');
  try {
    const { records } = await apiRequest('/attendance?limit=50');
    if (!records.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-state"><i class="fa-solid fa-calendar-xmark"></i><p>No check-in records logged yet.</p></td></tr>`;
      return;
    }

    tbody.innerHTML = records
      .map((r) => `
        <tr>
          <td><strong>${escapeHtml(r.user?.name || 'Member')}</strong></td>
          <td>${escapeHtml(r.user?.email || '—')}</td>
          <td>${formatDate(r.date)}</td>
          <td>${formatDateTime(r.checkIn)}</td>
          <td>${statusBadge(r.status)}</td>
          <td>
            <button class="action-btn danger" onclick="deleteAttendanceRecord('${r._id}')" title="Delete record"><i class="fa-solid fa-trash"></i></button>
          </td>
        </tr>`)
      .join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-danger">${escapeHtml(err.message)}</td></tr>`;
  }
}

async function deleteAttendanceRecord(id) {
  if (!confirm('Delete this attendance record?')) return;
  try {
    await apiRequest(`/attendance/${id}`, { method: 'DELETE' });
    showToast('Attendance record deleted', 'success');
    loadAttendance();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function loadPayments() {
  const tbody = document.getElementById('paymentsTableBody');
  try {
    const { payments } = await apiRequest('/payment');
    if (!payments.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-state"><i class="fa-solid fa-receipt"></i><p>No payment records found.</p></td></tr>`;
      return;
    }

    tbody.innerHTML = payments
      .map((p) => `
        <tr>
          <td><strong>${escapeHtml(p.user?.name || 'Member')}</strong></td>
          <td><strong style="color:var(--volt);">${formatCurrency(p.amount)}</strong></td>
          <td><span style="text-transform:uppercase;font-size:0.8rem;">${escapeHtml(p.method)}</span></td>
          <td><code style="font-size:0.8rem;color:var(--text-muted);">${escapeHtml(p.transactionId || '—')}</code></td>
          <td>${formatDate(p.paymentDate || p.createdAt)}</td>
          <td>${statusBadge(p.status)}</td>
          <td>
            <button class="action-btn danger" onclick="deletePaymentRecord('${p._id}')" title="Delete payment"><i class="fa-solid fa-trash"></i></button>
          </td>
        </tr>`)
      .join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-danger">${escapeHtml(err.message)}</td></tr>`;
  }
}

async function deletePaymentRecord(id) {
  if (!confirm('Delete this payment transaction record?')) return;
  try {
    await apiRequest(`/payment/${id}`, { method: 'DELETE' });
    showToast('Payment record removed', 'success');
    loadPayments();
    loadOverview();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function loadWorkouts() {
  const tbody = document.getElementById('workoutsTableBody');
  try {
    const { workouts } = await apiRequest('/workout');
    if (!workouts.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-state"><i class="fa-solid fa-dumbbell"></i><p>No workout programs assigned yet.</p></td></tr>`;
      return;
    }

    tbody.innerHTML = workouts
      .map((w) => `
        <tr>
          <td><strong>${escapeHtml(w.user?.name || 'Member')}</strong></td>
          <td>${escapeHtml(w.title)}</td>
          <td><span class="badge badge-active">${escapeHtml(w.goal)}</span></td>
          <td>${w.schedule?.map((s) => s.day).join(', ') || 'Custom'}</td>
          <td>${formatDate(w.createdAt)}</td>
          <td>
            <button class="action-btn danger" onclick="deleteWorkoutProgram('${w._id}')" title="Delete Program"><i class="fa-solid fa-trash"></i></button>
          </td>
        </tr>`)
      .join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-danger">${escapeHtml(err.message)}</td></tr>`;
  }
}

async function deleteWorkoutProgram(id) {
  if (!confirm('Delete this workout routine?')) return;
  try {
    await apiRequest(`/workout/${id}`, { method: 'DELETE' });
    showToast('Workout program deleted', 'success');
    loadWorkouts();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function loadDiets() {
  const tbody = document.getElementById('dietsTableBody');
  try {
    const { diets } = await apiRequest('/diet');
    if (!diets.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-state"><i class="fa-solid fa-apple-whole"></i><p>No nutrition programs assigned yet.</p></td></tr>`;
      return;
    }

    tbody.innerHTML = diets
      .map((d) => `
        <tr>
          <td><strong>${escapeHtml(d.user?.name || 'Member')}</strong></td>
          <td>${escapeHtml(d.title)}</td>
          <td><span class="badge badge-active">${escapeHtml(d.goal)}</span></td>
          <td><strong style="color:var(--volt);">${d.dailyCalorieTarget} kcal</strong></td>
          <td>${d.meals?.length || 0} meals</td>
          <td>
            <button class="action-btn danger" onclick="deleteDietProgram('${d._id}')" title="Delete Plan"><i class="fa-solid fa-trash"></i></button>
          </td>
        </tr>`)
      .join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-danger">${escapeHtml(err.message)}</td></tr>`;
  }
}

async function deleteDietProgram(id) {
  if (!confirm('Delete this diet plan?')) return;
  try {
    await apiRequest(`/diet/${id}`, { method: 'DELETE' });
    showToast('Diet plan deleted', 'success');
    loadDiets();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ---------- Reports Section ----------
async function loadReports() {
  try {
    const { charts } = await apiRequest('/analytics/dashboard');

    // Growth Chart
    const growthCtx = document.getElementById('reportGrowthChart');
    if (growthCtx && charts.memberGrowth) {
      if (reportGrowthChartInstance) reportGrowthChartInstance.destroy();
      reportGrowthChartInstance = new Chart(growthCtx, {
        type: 'bar',
        data: {
          labels: charts.memberGrowth.map((g) => g.label),
          datasets: [
            {
              label: 'New Registrations',
              data: charts.memberGrowth.map((g) => g.value),
              backgroundColor: '#c8ff3d',
              borderRadius: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { grid: { color: 'rgba(255, 255, 255, 0.05)' }, ticks: { color: '#94a3b8' } },
            x: { grid: { display: false }, ticks: { color: '#94a3b8' } },
          },
        },
      });
    }

    // Attendance Trend Chart
    const attCtx = document.getElementById('reportAttendanceChart');
    if (attCtx && charts.attendanceTrend) {
      if (reportAttendanceChartInstance) reportAttendanceChartInstance.destroy();
      reportAttendanceChartInstance = new Chart(attCtx, {
        type: 'line',
        data: {
          labels: charts.attendanceTrend.map((a) => a.label),
          datasets: [
            {
              label: 'Total Check-ins',
              data: charts.attendanceTrend.map((a) => a.value),
              borderColor: '#00f0ff',
              backgroundColor: 'rgba(0, 240, 255, 0.12)',
              fill: true,
              tension: 0.35,
              pointBackgroundColor: '#00f0ff',
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { grid: { color: 'rgba(255, 255, 255, 0.05)' }, ticks: { color: '#94a3b8' } },
            x: { grid: { display: false }, ticks: { color: '#94a3b8' } },
          },
        },
      });
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}
