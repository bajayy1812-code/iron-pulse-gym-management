/* =========================================================
   IRON PULSE — Shared Frontend Utilities
   API wrapper, toasts, navbar behavior, scroll reveal, auth helpers.
   Loaded on every page.
   ========================================================= */

// ---------- Config ----------
// Backend runs on port 5000 by default (see backend/.env). If you serve the
// frontend from the same Express server (see server.js static hosting),
// relative '/api' also works. This absolute URL works when the frontend is
// opened directly or served by Live Server on a different port.
const API_BASE = (() => {
  const { protocol, hostname, port } = window.location;

  // Frontend served by Express in production or locally on port 5000
  if (!port || port === '5000') {
    return '/api';
  }

  // Frontend running separately with VS Code Live Server
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return `${protocol}//${hostname}:5000/api`;
  }

  // Production fallback
  return '/api';
})();
// ---------- HTML Escaping ----------
// Any value that originated from user input (names, emails, notes, plan
// titles, etc.) must be escaped before being inserted via innerHTML, or a
// user could register/submit a payload like <img src=x onerror=...> and
// have it execute in another user's (including an admin's) browser.
function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ---------- Toast Notifications ----------
function showToast(message, type = 'default') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3800);
}

// ---------- Auth Storage ----------
// The real credential is an httpOnly JWT cookie set by the backend
// (see authController.js) — JavaScript can't read it, which is what keeps
// it safe from theft via XSS. We used to ALSO keep a copy of the raw token
// in localStorage and send it as a Bearer header; that defeated the point
// of the httpOnly cookie, since any injected script could read
// localStorage and exfiltrate the token. Requests now rely solely on the
// cookie (sent automatically via `credentials: 'include'`). localStorage
// only keeps the non-sensitive user object (name/email/role) so the UI can
// render instantly without waiting on a round trip.
const Auth = {
  getUser() {
    try {
      return JSON.parse(localStorage.getItem('ip_user'));
    } catch {
      return null;
    }
  },
  setSession(_token, user) {
    const { _id, name, email, role } = user;
    localStorage.setItem('ip_user', JSON.stringify({ _id, name, email, role }));
  },
  clearSession() {
    localStorage.removeItem('ip_user');
  },
  isLoggedIn() {
    return !!this.getUser();
  },
  requireAuth(requiredRole) {
    if (!this.isLoggedIn()) {
      window.location.href = 'login.html';
      return false;
    }
    const user = this.getUser();
    if (requiredRole && user?.role !== requiredRole) {
      window.location.href = user?.role === 'admin' ? 'admin.html' : 'dashboard.html';
      return false;
    }
    return true;
  },
  async logout() {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      /* ignore network errors on logout */
    }
    this.clearSession();
    window.location.href = 'login.html';
  },
};

// ---------- API Wrapper ----------
async function apiRequest(endpoint, options = {}) {
  // Auth is carried by the httpOnly cookie (sent automatically below via
  // `credentials: 'include'') — no Authorization header needed, and none is
  // built from client-readable storage.
  const headers = { 'Content-Type': 'application/json', ...options.headers };

  let response;
  try {
    response = await fetch(`${API_BASE}${endpoint}`, {
      credentials: 'include',
      ...options,
      headers,
    });
  } catch (err) {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }

  let data;
  try {
    data = await response.json();
  } catch {
    if (response.ok && response.status !== 204) throw new Error('Unexpected server response. Please try again.');
    data = {};
  }

  if (!response.ok) {
    // Session cookie missing/expired/invalid: clear stale local user info
    // and bounce to login rather than leaving the page in a broken state.
    if (response.status === 401) {
      Auth.clearSession();
      if (!location.pathname.endsWith('login.html') && !location.pathname.endsWith('index.html') && location.pathname !== '/') {
        window.location.href = 'login.html';
      }
    }
    throw new Error(data.errors?.[0]?.message || data.message || `Request failed (${response.status})`);
  }
  return data;
}

// ---------- Navbar Scroll + Mobile Menu ----------
document.addEventListener('DOMContentLoaded', () => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // ---------- Preloader ----------
  const preloader = document.getElementById('preloader');
  const preloaderFill = document.getElementById('preloaderFill');
  if (preloader) {
    requestAnimationFrame(() => {
      if (preloaderFill) preloaderFill.style.width = '100%';
    });
    window.addEventListener('load', () => {
      setTimeout(() => preloader.classList.add('hidden'), 350);
    });
    // Fallback in case 'load' already fired or takes too long
    setTimeout(() => preloader.classList.add('hidden'), 2200);
  }

  // ---------- Scroll Progress Bar ----------
  const scrollProgress = document.getElementById('scrollProgress');
  function updateScrollProgress() {
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
    if (scrollProgress) scrollProgress.style.width = `${pct}%`;
    return pct;
  }

  const navbar = document.getElementById('navbar');
  if (navbar) {
    window.addEventListener('scroll', () => {
      navbar.classList.toggle('scrolled', window.scrollY > 40);
      updateScrollProgress();
      updateBackToTop();
    });
  }

  const navToggle = document.getElementById('navToggle');
  const navLinks = document.getElementById('navLinks');
  if (navToggle && navLinks) {
    function setMenu(open) {
      navLinks.classList.toggle('mobile-open', open);
      navToggle.classList.toggle('active', open);
      navToggle.setAttribute('aria-expanded', String(open));
    }
    navToggle.addEventListener('click', () => setMenu(!navLinks.classList.contains('mobile-open')));
    document.addEventListener('click', event => {
      if (!navToggle.contains(event.target)) setMenu(false);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && navLinks.classList.contains('mobile-open')) {
        setMenu(false);
        navToggle.focus();
      }
    });
  }

  // ---------- Nav Scrollspy + Sliding Indicator ----------
  const navIndicator = document.getElementById('navIndicator');
  const navAnchors = navLinks ? [...navLinks.querySelectorAll('a[href^="#"]')] : [];
  const spySections = navAnchors
    .map((a) => document.querySelector(a.getAttribute('href')))
    .filter(Boolean);

  function moveIndicatorTo(link) {
    if (!navIndicator || !link) return;
    navIndicator.style.left = `${link.offsetLeft}px`;
    navIndicator.style.width = `${link.offsetWidth}px`;
    navIndicator.style.opacity = '1';
  }

  function setActiveNav(id) {
    navAnchors.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${id}`));
    const activeLink = navAnchors.find((a) => a.getAttribute('href') === `#${id}`);
    if (activeLink) moveIndicatorTo(activeLink);
  }

  if (spySections.length && 'IntersectionObserver' in window) {
    const spyObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveNav(entry.target.id);
        });
      },
      { rootMargin: '-40% 0px -55% 0px', threshold: 0 }
    );
    spySections.forEach((sec) => spyObserver.observe(sec));
  }

  window.addEventListener('resize', () => {
    const active = navAnchors.find((a) => a.classList.contains('active'));
    if (active) moveIndicatorTo(active);
  });

  // ---------- Cursor Glow ----------
  const cursorGlow = document.getElementById('cursorGlow');
  if (cursorGlow && isFinePointer && !prefersReducedMotion) {
    let cgX = window.innerWidth / 2;
    let cgY = window.innerHeight / 2;
    let cgTargetX = cgX;
    let cgTargetY = cgY;
    document.addEventListener('mousemove', (e) => {
      cgTargetX = e.clientX;
      cgTargetY = e.clientY;
      cursorGlow.classList.add('active');
    });
    document.addEventListener('mouseleave', () => cursorGlow.classList.remove('active'));
    function animateCursorGlow() {
      cgX += (cgTargetX - cgX) * 0.12;
      cgY += (cgTargetY - cgY) * 0.12;
      cursorGlow.style.transform = `translate(${cgX}px, ${cgY}px)`;
      requestAnimationFrame(animateCursorGlow);
    }
    animateCursorGlow();
  }

  // ---------- Scroll Reveal ----------
  const revealEls = document.querySelectorAll('.reveal, .reveal-scale');
  if (revealEls.length && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('in-view'));
  }

  // ---------- Animated Counters (hero stats, plan prices) ----------
  const counters = document.querySelectorAll('[data-count-target]');
  if (counters.length && 'IntersectionObserver' in window) {
    const counterObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          animateCounter(entry.target);
          counterObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.5 }
    );
    counters.forEach((el) => counterObserver.observe(el));
  } else {
    counters.forEach((el) => animateCounter(el));
  }

  function animateCounter(el) {
    const target = parseFloat(el.dataset.countTarget);
    const suffix = el.dataset.suffix || '';
    const isDecimal = el.dataset.countTarget.includes('.');
    const duration = prefersReducedMotion ? 0 : 1200;
    if (duration === 0) {
      el.textContent = formatCounterValue(target, isDecimal) + suffix;
      return;
    }
    const start = performance.now();
    function tick(now) {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = target * eased;
      el.textContent = formatCounterValue(current, isDecimal) + suffix;
      if (progress < 1) requestAnimationFrame(tick);
      else el.textContent = formatCounterValue(target, isDecimal) + suffix;
    }
    requestAnimationFrame(tick);
  }

  function formatCounterValue(value, isDecimal) {
    if (isDecimal) return value.toFixed(1);
    return Math.round(value).toLocaleString('en-IN');
  }

  // ---------- 3D Tilt Cards ----------
  if (isFinePointer && !prefersReducedMotion) {
    document.querySelectorAll('[data-tilt]').forEach((card) => {
      const maxTilt = parseFloat(card.dataset.tiltMax) || 8;
      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        card.style.transition = 'transform 0.05s linear';
        card.style.transform = `perspective(900px) rotateX(${(-py * maxTilt).toFixed(2)}deg) rotateY(${(px * maxTilt).toFixed(2)}deg) translateY(-4px)`;
      });
      card.addEventListener('mouseleave', () => {
        card.style.transition = 'transform 0.5s cubic-bezier(0.25, 1, 0.5, 1)';
        card.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0)';
      });
    });
  }

  // ---------- Magnetic Buttons ----------
  if (isFinePointer && !prefersReducedMotion) {
    document.querySelectorAll('.magnetic').forEach((btn) => {
      btn.addEventListener('mousemove', (e) => {
        const rect = btn.getBoundingClientRect();
        const x = e.clientX - rect.left - rect.width / 2;
        const y = e.clientY - rect.top - rect.height / 2;
        btn.style.transition = 'transform 0.08s linear';
        btn.style.transform = `translate(${x * 0.18}px, ${y * 0.35}px)`;
      });
      btn.addEventListener('mouseleave', () => {
        btn.style.transition = 'transform 0.4s cubic-bezier(0.25, 1, 0.5, 1)';
        btn.style.transform = 'translate(0, 0)';
      });
    });
  }

  // ---------- Back to Top ----------
  const backToTop = document.getElementById('backToTop');
  const backToTopRing = document.getElementById('backToTopRing');
  const RING_CIRCUMFERENCE = 119.4;
  function updateBackToTop() {
    if (!backToTop) return;
    const pct = updateScrollProgress();
    backToTop.classList.toggle('visible', window.scrollY > 500);
    if (backToTopRing) {
      backToTopRing.style.strokeDashoffset = `${RING_CIRCUMFERENCE - (pct / 100) * RING_CIRCUMFERENCE}`;
    }
  }
  if (backToTop) {
    backToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    });
    updateBackToTop();
  }

  // ---------- Page Transition on Internal Navigation ----------
  const pageTransition = document.getElementById('pageTransition');
  if (pageTransition) {
    document.querySelectorAll('a[href$=".html"]').forEach((link) => {
      if (link.target === '_blank' || link.hasAttribute('download')) return;
      link.addEventListener('click', (e) => {
        const href = link.getAttribute('href');
        if (!href || href.startsWith('http')) return;
        e.preventDefault();
        pageTransition.classList.add('active');
        setTimeout(() => {
          window.location.href = href;
        }, 320);
      });
    });
  }

  // ---------- Contact Form (Landing Page) ----------
  const contactForm = document.getElementById('contactForm');
  if (contactForm) {
    const status = document.getElementById('contactStatus');
    contactForm.addEventListener('input', () => { status.textContent = ''; });
    contactForm.addEventListener('submit', async event => {
      event.preventDefault();
      const button = document.getElementById('contactSubmitBtn');
      if (button.disabled) return;
      button.disabled = true;
      status.textContent = 'Submitting inquiry…';
      const [name, email, message] = [...contactForm.querySelectorAll('.form-control')].map(field => field.value.trim());
      try {
        const result = await apiRequest('/contact', { method: 'POST', body: JSON.stringify({ name, email, message }) });
        if (!result.success) throw new Error('Please try again.');
        status.textContent = 'Your inquiry was accepted by the mail server.';
      } catch (error) {
        status.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    });
    document.getElementById('copyInquiry').addEventListener('click', async event => {
      event.preventDefault();
      const fields = [...contactForm.querySelectorAll('.form-control')];
      const empty = fields.find(field => !field.value.trim());
      if (empty) {
        empty.focus();
        status.textContent = 'Please complete all fields.';
        return;
      }
      const inquiry = fields.map(field => field.value.trim()).join('\n');
      try {
        await navigator.clipboard.writeText(inquiry);
        status.textContent = 'Copied. Paste your inquiry into your messaging app to send it.';
      } catch {
        status.textContent = 'Copy this message manually: ' + inquiry;
      }
    });
  }

  // ---------- Password Visibility Toggle (Login/Register) ----------
  document.querySelectorAll('.password-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = btn.previousElementSibling;
      const icon = btn.querySelector('i');
      btn.setAttribute('aria-pressed', String(input.type === 'password'));
      if (input.type === 'password') {
        input.type = 'text';
        icon.classList.replace('fa-eye', 'fa-eye-slash');
      } else {
        input.type = 'password';
        icon.classList.replace('fa-eye-slash', 'fa-eye');
      }
    });
  });

  // Initial paint of scroll-dependent UI
  updateScrollProgress();
  updateBackToTop();
});

// ---------- Small Helpers ----------
function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function formatCurrency(amount) {
  return '₹' + Number(amount || 0).toLocaleString('en-IN');
}

function initials(name) {
  if (!name) return '?';
  return name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function calcBmi(heightCm, weightKg) {
  if (!(heightCm > 0 && weightKg > 0) || !Number.isFinite(Number(heightCm)) || !Number.isFinite(Number(weightKg))) return 0;
  const m = heightCm / 100;
  return +(weightKg / (m * m)).toFixed(1);
}

function getBmiCategory(bmi) {
  if (!bmi || bmi <= 0) return { label: '—', color: 'var(--text-muted)' };
  if (bmi < 18.5) return { label: 'Underweight', color: 'var(--ice)' };
  if (bmi < 25) return { label: 'Normal weight', color: 'var(--volt)' };
  if (bmi < 30) return { label: 'Overweight', color: 'var(--warning)' };
  return { label: 'Obese', color: 'var(--danger)' };
}

function statusBadge(status) {
  const s = String(status || '').toLowerCase();
  let badgeClass = 'badge-muted';
  let icon = 'fa-circle-dot';
  if (['active', 'completed', 'present', 'paid'].includes(s)) {
    badgeClass = 'badge-active';
    icon = 'fa-circle-check';
  } else if (['pending', 'late'].includes(s)) {
    badgeClass = 'badge-pending';
    icon = 'fa-clock';
  } else if (['expired', 'failed', 'absent', 'cancelled'].includes(s)) {
    badgeClass = 'badge-expired';
    icon = 'fa-circle-xmark';
  }
  return `<span class="badge ${badgeClass}"><i class="fa-solid ${icon}"></i> ${escapeHtml(status || '—')}</span>`;
}

// ---------- Animated Counter ----------
function animateCountUp(el, target, { decimals = 0, duration = 700, suffix = '' } = {}) {
  if (!el) return;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const end = Number(target);
  if (Number.isNaN(end)) {
    el.textContent = target;
    return;
  }
  if (prefersReducedMotion) {
    el.textContent = end.toFixed(decimals) + suffix;
    return;
  }

  const start = Number(el.dataset.countValue || 0);
  const startTime = performance.now();

  function tick(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
    const current = start + (end - start) * eased;
    el.textContent = current.toFixed(decimals) + suffix;
    if (progress < 1) {
      requestAnimationFrame(tick);
    } else {
      el.dataset.countValue = end;
      el.textContent = end.toFixed(decimals) + suffix;
    }
  }
  requestAnimationFrame(tick);
}

// Carry only a recognized plan name, never a price or payment instruction.
const requestedPlan = new URLSearchParams(location.search).get('plan');
const selectedPlan = ['Basic', 'Standard', 'Premium', 'Elite'].includes(requestedPlan) ? requestedPlan : null;
const memberDestination = selectedPlan ? 'dashboard.html?plan=' + selectedPlan : 'dashboard.html';
document.addEventListener('DOMContentLoaded', () => {
  const header = document.querySelector('.auth-card-head');
  if (!header || !selectedPlan) return;
  const summary = document.createElement('p');
  summary.className = 'plan-summary';
  summary.textContent = selectedPlan + ' selected · Review in checkout';
  header.appendChild(summary);
  document.querySelector('.auth-footer a').search = '?plan=' + selectedPlan;
});
