(function () {
  'use strict';

  /* ─────────────────────────────────────────────────────────────────────────
     PAGE DETECTION
     change-password page uses: new_password / confirm_password / submitBtn
     registration page uses:    password / confirmPassword / regSubmitBtn
     forgot-password page uses: email (only) / submitBtn / forgotForm
  ───────────────────────────────────────────────────────────────────────── */
  const isChangePwd  = !!document.getElementById('new_password');
  const isForgotPwd  = !!document.getElementById('forgotForm')
                    || (!!document.getElementById('email')
                        && !document.getElementById('password')
                        && !document.getElementById('new_password')
                        && !document.getElementById('firstName'));

  const newPwd     = document.getElementById('new_password')     || document.getElementById('password');
  const confirmPwd = document.getElementById('confirm_password') || document.getElementById('confirmPassword');
  const submitBtn  = document.getElementById('submitBtn')        || document.getElementById('regSubmitBtn');

  /* ─────────────────────────────────────────────────────────────────────────
     SHARED RULES — single source of truth used by strength meter,
     submit gate, and inline error checkers
  ───────────────────────────────────────────────────────────────────────── */
  const nameRegex      = /^[A-Za-z\s]+$/;
  const usernameRegex  = /^[A-Za-z0-9_]+$/;
  const allowedDomains = ['@gmail.com', '@msn.com', '@yahoo.com', '@outlook.com', '@hotmail.com'];

  const PWD_REQS = {
    'req-len'    : v => v.length >= 8,
    'req-upper'  : v => /[A-Z]/.test(v),
    'req-digit'  : v => /[0-9]/.test(v),
    'req-special': v => /[^A-Za-z0-9]/.test(v),
  };

  const PWD_MSGS = {
    'req-len'    : 'Min 8 characters.',
    'req-upper'  : 'Add an uppercase letter.',
    'req-digit'  : 'Add a number.',
    'req-special': 'Add a special character.',
  };

  const STRENGTH_LEVELS = [
    { label: 'Weak',   color: '#ff4d4d', pct: 25  },
    { label: 'Fair',   color: '#ff9f43', pct: 50  },
    { label: 'Good',   color: '#f7c948', pct: 75  },
    { label: 'Strong', color: '#00e5ff', pct: 100 },
  ];

  const EYE_OPEN   = 'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z';
  const EYE_CLOSED = 'M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46A11.804 11.804 0 0 0 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z';

  /* ─────────────────────────────────────────────────────────────────────────
     ERROR HELPERS
  ───────────────────────────────────────────────────────────────────────── */
  function setError(id, message) {
    const el = document.getElementById(`${id}-error`);
    if (el) el.innerText = message;
  }

  function clearError(id) {
    const el = document.getElementById(`${id}-error`);
    if (el) el.innerText = '';
  }

  /* ─────────────────────────────────────────────────────────────────────────
     EYE TOGGLE — single handler for both pages
  ───────────────────────────────────────────────────────────────────────── */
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

  /* ─────────────────────────────────────────────────────────────────────────
     STRENGTH METER
  ───────────────────────────────────────────────────────────────────────── */
  const strengthWrap  = document.getElementById('strengthWrap');
  const strengthFill  = document.getElementById('strengthFill');
  const strengthLabel = document.getElementById('strengthLabel');

  function updateStrength(val) {
    let score = 0;
    Object.entries(PWD_REQS).forEach(([id, fn]) => {
      const el = document.getElementById(id);
      if (!el) return;
      const pass = fn(val);
      el.classList.toggle('pass', pass);
      const icon = el.querySelector('.req-icon');
      if (icon) icon.className = pass
        ? 'bi bi-check-circle-fill req-icon'
        : 'bi bi-circle req-icon';
      if (pass) score++;
    });

    if (strengthWrap) {
      if (val.length > 0) {
        strengthWrap.style.display = 'flex';
        const lvl = STRENGTH_LEVELS[score - 1] || STRENGTH_LEVELS[0];
        if (strengthFill) {
          strengthFill.style.width      = lvl.pct + '%';
          strengthFill.style.background = lvl.color;
          strengthFill.style.boxShadow  = `0 0 8px ${lvl.color}66`;
        }
        if (strengthLabel) {
          strengthLabel.textContent  = lvl.label;
          strengthLabel.style.color  = lvl.color;
        }
      } else {
        strengthWrap.style.display = 'none';
      }
    }

    return score === Object.keys(PWD_REQS).length;
  }

  /* ─────────────────────────────────────────────────────────────────────────
     INJECT SHARED STYLES — confirm feedback colors injected here so they
     work on BOTH pages regardless of which CSS file is loaded.
  ───────────────────────────────────────────────────────────────────────── */
  (function injectStyles() {
    if (document.getElementById('fv-shared-styles')) return;
    const s = document.createElement('style');
    s.id = 'fv-shared-styles';
    s.textContent = [
      '.error-msg {',
      "  font-family: 'Rajdhani', sans-serif;",
      '  font-size: 0.82rem;',
      '  font-weight: 600;',
      '  letter-spacing: 0.05em;',
      '  margin-top: 0.45rem;',
      '  min-height: 1.1rem;',
      '  transition: color 0.2s;',
      '  color: #ff4d4d;',
      '}',
      '.error-msg.confirm-match    { color: #00e5a0; }',
      '.error-msg.confirm-no-match { color: #ff4d4d; }',
    ].join('\n');
    document.head.appendChild(s);
  })();

  /* ─────────────────────────────────────────────────────────────────────────
     CONFIRM PASSWORD FEEDBACK
     Resolves the correct error element for whichever page is loaded:
       registration:    #confirmPassword-error
       change-password: #confirm_password-error
     Handles all three states: empty, mismatch, match — in one element.
  ───────────────────────────────────────────────────────────────────────── */
  const confirmErrEl = document.getElementById('confirmPassword-error')
                    || document.getElementById('confirm_password-error');

  function updateConfirmFeedback() {
    if (!confirmErrEl || !newPwd || !confirmPwd) return;
    const cv = confirmPwd.value;
    if (!cv) {
      confirmErrEl.textContent = '';
      confirmErrEl.className   = 'error-msg';
    } else if (newPwd.value === cv) {
      confirmErrEl.textContent = '\u2713 Passwords match';
      confirmErrEl.className   = 'error-msg confirm-match';
    } else {
      confirmErrEl.textContent = '\u2717 Passwords do not match';
      confirmErrEl.className   = 'error-msg confirm-no-match';
    }
  }

  /* ─────────────────────────────────────────────────────────────────────────
     PER-FIELD CHECKERS (registration page only)
  ───────────────────────────────────────────────────────────────────────── */
  function checkFirstName() {
    const el = document.getElementById('firstName');
    if (!el) return true;
    const v = el.value.trim();
    if (!v)                { setError('firstName', 'First name is required.');    return false; }
    if (!nameRegex.test(v)) { setError('firstName', 'Letters and spaces only.');  return false; }
    clearError('firstName'); return true;
  }

  function checkLastName() {
    const el = document.getElementById('lastName');
    if (!el) return true;
    const v = el.value.trim();
    if (!v)                { setError('lastName', 'Last name is required.');      return false; }
    if (!nameRegex.test(v)) { setError('lastName', 'Letters and spaces only.');   return false; }
    clearError('lastName'); return true;
  }

  function checkUsername() {
    const el = document.getElementById('username');
    if (!el) return true;
    const v = el.value.trim();
    if (!v)                     { setError('username', 'Username is required.');               return false; }
    if (!usernameRegex.test(v)) { setError('username', 'Use letters, numbers, and _ only.');   return false; }
    clearError('username'); return true;
  }

  function checkEmail() {
    const el = document.getElementById('email');
    if (!el) return true;
    const v = el.value.trim();
    if (!v) { setError('email', 'Email is required.'); return false; }
    if (!allowedDomains.some(d => v.toLowerCase().endsWith(d))) {
      setError('email', 'Use a valid provider (Gmail, Yahoo, etc.).');
      return false;
    }
    clearError('email'); return true;
  }

  function checkMobile() {
    const el = document.getElementById('mobile');
    if (!el) return true;
    const v = el.value.trim();
    if (!v)            { setError('mobile', 'Phone number is required.');  return false; }
    if (v.length < 7)  { setError('mobile', 'Enter a valid phone number.'); return false; }
    clearError('mobile'); return true;
  }

  /* ─────────────────────────────────────────────────────────────────────────
     PASSWORD CHECKERS — one writer for errors, one for match message
  ───────────────────────────────────────────────────────────────────────── */
  function checkPassword() {
    if (!newPwd) return true;
    if (!newPwd.value) { setError('password', 'Password is required.'); return false; }
    const failed = Object.entries(PWD_REQS).find(([, fn]) => !fn(newPwd.value));
    if (failed) { setError('password', PWD_MSGS[failed[0]]); return false; }
    clearError('password'); return true;
  }

  function checkConfirmPassword() {
    if (!newPwd || !confirmPwd) return true;
    // All feedback goes through updateConfirmFeedback() which owns #confirmPassword-error.
    // This function only returns the boolean used by the submit gate.
    return confirmPwd.value.length > 0 && newPwd.value === confirmPwd.value;
  }

  /* ─────────────────────────────────────────────────────────────────────────
     SINGLE SUBMIT GATE — owns the button exclusively
     Registration: checks all fields
     Change-password: checks current pwd + new pwd + match
  ───────────────────────────────────────────────────────────────────────── */
  function updateSubmitBtn() {
    if (!submitBtn) return;

    let ok = false;

    if (isForgotPwd) {
      const em = document.getElementById('email');
      ok = em && allowedDomains.some(d => em.value.trim().toLowerCase().endsWith(d));
    } else if (isChangePwd) {
      const currentPwd = document.getElementById('current_password');
      const currentOk  = currentPwd ? currentPwd.value.trim().length > 0 : false;
      const allReqs    = newPwd ? Object.values(PWD_REQS).every(fn => fn(newPwd.value)) : false;
      const matched    = (newPwd && confirmPwd)
        ? (newPwd.value === confirmPwd.value && confirmPwd.value.length > 0)
        : false;
      ok = currentOk && allReqs && matched;
    } else {
      const fn  = document.getElementById('firstName');
      const ln  = document.getElementById('lastName');
      const un  = document.getElementById('username');
      const em  = document.getElementById('email');
      const mob = document.getElementById('mobile');
      ok =
        fn  && nameRegex.test(fn.value.trim())                                              &&
        ln  && nameRegex.test(ln.value.trim())                                              &&
        un  && usernameRegex.test(un.value.trim())                                          &&
        em  && allowedDomains.some(d => em.value.trim().toLowerCase().endsWith(d))          &&
        mob && mob.value.trim().length >= 7                                                 &&
        newPwd     && Object.values(PWD_REQS).every(fn => fn(newPwd.value))                &&
        confirmPwd && newPwd.value === confirmPwd.value && confirmPwd.value.length > 0;
    }

    submitBtn.disabled = !ok;
  }

  /* ─────────────────────────────────────────────────────────────────────────
     FOCUS GLOW
  ───────────────────────────────────────────────────────────────────────── */
  document.querySelectorAll('.field-input').forEach(input => {
    const wrap = input.closest('.field-wrap');
    if (!wrap) return;
    input.addEventListener('focus', () => wrap.classList.add('focused'));
    input.addEventListener('blur',  () => wrap.classList.remove('focused'));
  });

  /* ─────────────────────────────────────────────────────────────────────────
     WIRE UP — registration-only fields
  ───────────────────────────────────────────────────────────────────────── */
  if (!isChangePwd) {

    /* Phone: strip non-digits inline, then validate */
    const mobileEl = document.getElementById('mobile');
    if (mobileEl) {
      mobileEl.addEventListener('input', () => {
        mobileEl.value = mobileEl.value.replace(/[^0-9]/g, '');
        checkMobile();
        updateSubmitBtn();
      });
      mobileEl.addEventListener('blur', () => { checkMobile(); updateSubmitBtn(); });
    }

    const bindField = (id, checker) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', () => { checker(); updateSubmitBtn(); });
      el.addEventListener('blur',  () => { checker(); updateSubmitBtn(); });
    };

    bindField('firstName', checkFirstName);
    bindField('lastName',  checkLastName);
    bindField('username',  checkUsername);
    if (!isForgotPwd) bindField('email', checkEmail);
  }

  /* ─────────────────────────────────────────────────────────────────────────
     WIRE UP — password fields (both pages)
  ───────────────────────────────────────────────────────────────────────── */
  if (newPwd) {
    newPwd.addEventListener('input', () => {
      updateStrength(newPwd.value);  /* strength meter + req checklist */
      checkPassword();               /* inline error */
      checkConfirmPassword();        /* re-evaluate match as password changes */
      updateConfirmFeedback();              /* match message below confirm field */
      updateSubmitBtn();
    });
    newPwd.addEventListener('blur', () => {
      checkPassword();
      updateSubmitBtn();
    });
  }

  if (confirmPwd) {
    confirmPwd.addEventListener('input', () => {
      checkConfirmPassword();
      updateConfirmFeedback();
      updateSubmitBtn();
    });
    confirmPwd.addEventListener('blur', () => {
      checkConfirmPassword();
      updateSubmitBtn();
    });
  }

  /* ─────────────────────────────────────────────────────────────────────────
     WIRE UP — current_password (change-password page only)
  ───────────────────────────────────────────────────────────────────────── */
  const currentPwd = document.getElementById('current_password');
  if (currentPwd) {
    currentPwd.addEventListener('input', updateSubmitBtn);
  }

  /* ─────────────────────────────────────────────────────────────────────────
     LEGACY togglePw() — kept for any inline onclick="togglePw(...)" calls
     in older templates. New code should use .toggle-eye buttons instead.
  ───────────────────────────────────────────────────────────────────────── */
  window.togglePw = function (fieldId, iconId) {
    const input = document.getElementById(fieldId);
    const icon  = document.getElementById(iconId);
    if (!input) return;
    const isHidden = input.type === 'password';
    input.type = isHidden ? 'text' : 'password';
    if (icon) icon.innerHTML = isHidden
      ? `<path d="${EYE_CLOSED}"/>`
      : `<path d="${EYE_OPEN}"/>`;
  };

  /* ─────────────────────────────────────────────────────────────────────────
     WIRE UP — forgot-password page (email only)
  ───────────────────────────────────────────────────────────────────────── */
  if (isForgotPwd) {
    const emailEl = document.getElementById('email');
    if (emailEl) {
      const recheck = () => { checkEmail(); updateSubmitBtn(); };

      // Standard events
      emailEl.addEventListener('input',  recheck);
      emailEl.addEventListener('change', recheck);
      emailEl.addEventListener('blur',   recheck);
      emailEl.addEventListener('keyup',  recheck);

      // CSS animation trick: browsers apply a special animation to autofilled
      // inputs — listening for animationstart lets us catch it reliably.
      const styleId = 'fv-autofill-detect';
      if (!document.getElementById(styleId)) {
        const s = document.createElement('style');
        s.id = styleId;
        s.textContent = [
          '@keyframes fvAutofillStart { from {} to {} }',
          '@keyframes fvAutofillCancel { from {} to {} }',
          'input:-webkit-autofill { animation-name: fvAutofillStart; }',
          'input:not(:-webkit-autofill) { animation-name: fvAutofillCancel; }',
        ].join('\n');
        document.head.appendChild(s);
      }
      emailEl.addEventListener('animationstart', (e) => {
        if (e.animationName === 'fvAutofillStart') recheck();
      });

      // Interval poller — runs every 200 ms for up to 3 seconds after load,
      // then every 500 ms indefinitely while the field is empty.
      let pollCount = 0;
      const poll = setInterval(() => {
        if (emailEl.value) { recheck(); clearInterval(poll); return; }
        pollCount++;
        if (pollCount > 15) clearInterval(poll); // stop after 3 s
      }, 200);

      // Also re-run once the page is fully loaded
      if (document.readyState === 'complete') {
        recheck();
      } else {
        window.addEventListener('load', recheck);
      }
    }
  }

  /* Start with the button disabled */
  updateSubmitBtn();

})();