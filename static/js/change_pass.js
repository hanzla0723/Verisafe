(function () {

  // ── Detect page: change-password uses new_password / confirm_password
  //                registration   uses password      / confirmPassword
  const newPwd     = document.getElementById('new_password')    || document.getElementById('password');
  const confirmPwd = document.getElementById('confirm_password') || document.getElementById('confirmPassword');

  const strengthWrap  = document.getElementById('strengthWrap');
  const strengthFill  = document.getElementById('strengthFill');
  const strengthLabel = document.getElementById('strengthLabel');

  // Each page has its own submit button id
  const submitBtn = document.getElementById('submitBtn')      // change-password
                 || document.getElementById('regSubmitBtn');  // registration (fallback)

  const matchMsg = document.getElementById('matchMsg');

  if (!newPwd || !strengthWrap) return;

  // ── Requirements (must stay in sync with validation.js PWD_REQS) ─────────
  const REQS = {
    'req-len'    : v => v.length >= 8,
    'req-upper'  : v => /[A-Z]/.test(v),
    'req-digit'  : v => /[0-9]/.test(v),
    'req-special': v => /[^A-Za-z0-9]/.test(v),
  };

  const STRENGTH_LEVELS = [
    { label: 'Weak',   color: '#ff4d4d', pct: 25  },
    { label: 'Fair',   color: '#ff9f43', pct: 50  },
    { label: 'Good',   color: '#f7c948', pct: 75  },
    { label: 'Strong', color: '#00e5ff', pct: 100 },
  ];

  const EYE_OPEN   = 'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z';
  const EYE_CLOSED = 'M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46A11.804 11.804 0 0 0 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z';

  // ── Eye toggle — handles both .toggle-eye (data-target) buttons ──────────
  document.querySelectorAll('.toggle-eye').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.target);
      if (!input) return;
      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      const path = btn.querySelector('svg path');
      if (path) path.setAttribute('d', isHidden ? EYE_CLOSED : EYE_OPEN);
    });
  });

  // ── Strength meter ────────────────────────────────────────────────────────
  function updateStrength(val) {
    let score = 0;
    Object.entries(REQS).forEach(([id, fn]) => {
      const el = document.getElementById(id);
      if (!el) return;
      const pass = fn(val);
      el.classList.toggle('pass', pass);
      el.querySelector('.req-icon').className = pass
        ? 'bi bi-check-circle-fill req-icon'
        : 'bi bi-circle req-icon';
      if (pass) score++;
    });

    if (val.length > 0) {
      strengthWrap.style.display = 'flex';
      const lvl = STRENGTH_LEVELS[score - 1] || STRENGTH_LEVELS[0];
      strengthFill.style.width      = lvl.pct + '%';
      strengthFill.style.background = lvl.color;
      strengthFill.style.boxShadow  = `0 0 8px ${lvl.color}66`;
      strengthLabel.textContent     = lvl.label;
      strengthLabel.style.color     = lvl.color;
    } else {
      strengthWrap.style.display = 'none';
    }

    return score === Object.keys(REQS).length; // true = all rules pass
  }

  // ── Match message + submit gate ───────────────────────────────────────────
  function checkMatch() {
    if (!confirmPwd) return false;
    const nv = newPwd.value;
    const cv = confirmPwd.value;

    if (matchMsg) {
      if (!cv) {
        // Confirm is empty — no message yet
        matchMsg.textContent = '';
        matchMsg.className   = 'match-msg';
      } else if (nv === cv) {
        matchMsg.textContent = '✓ Passwords match';
        matchMsg.className   = 'match-msg match';
      } else {
        matchMsg.textContent = '✗ Passwords do not match';
        matchMsg.className   = 'match-msg no-match';
      }
    }

    return nv === cv && cv.length > 0;
  }

  // ── Gate the submit button ────────────────────────────────────────────────
  function updateSubmitBtn() {
    if (!submitBtn) return;
    const allReqs  = Object.values(REQS).every(fn => fn(newPwd.value));
    const matched  = confirmPwd ? (newPwd.value === confirmPwd.value && confirmPwd.value.length > 0) : false;

    // Change-password page also requires current_password to be non-empty
    const currentPwd = document.getElementById('current_password');
    const currentOk  = currentPwd ? currentPwd.value.trim().length > 0 : true;

    // Registration: validation.js handles non-password fields; we just check pwd here
    // change-password: we own the whole form gate
    submitBtn.disabled = !(allReqs && matched && currentOk);
  }

  // ── Wire up password field ────────────────────────────────────────────────
  newPwd.addEventListener('input', () => {
    updateStrength(newPwd.value);
    checkMatch();        // re-evaluate match as you type the password
    updateSubmitBtn();
  });

  // ── Wire up confirm field ─────────────────────────────────────────────────
  if (confirmPwd) {
    confirmPwd.addEventListener('input', () => {
      checkMatch();
      updateSubmitBtn();
    });
  }

  // ── Current password (change-password page only) ──────────────────────────
  const currentPwd = document.getElementById('current_password');
  if (currentPwd) {
    currentPwd.addEventListener('input', updateSubmitBtn);
  }

  // ── Focus glow ────────────────────────────────────────────────────────────
  document.querySelectorAll('.field-input').forEach(input => {
    const wrap = input.closest('.field-wrap');
    if (!wrap) return;
    input.addEventListener('focus', () => wrap.classList.add('focused'));
    input.addEventListener('blur',  () => wrap.classList.remove('focused'));
  });

  // Start disabled
  updateSubmitBtn();

})();