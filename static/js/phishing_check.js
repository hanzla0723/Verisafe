(function () {
  const urlInput    = document.getElementById('urlInput');
  const urlClearBtn = document.getElementById('urlClearBtn');
  const urlPreview  = document.getElementById('urlPreview');
  const scanBtn     = document.getElementById('scanBtn');
  const urlInputBox = document.getElementById('urlInputBox');
  const form        = document.getElementById('linkForm');
  const resultBlock = document.getElementById('resultBlock');

  // ── URL Preview Parser ────────────────────────────────────────────────────
  function parseURL(raw) {
    try {
      const u = new URL(raw.startsWith('http') ? raw : 'https://' + raw);
      return {
        protocol: u.protocol.replace(':', '').toUpperCase(),
        domain  : u.hostname,
        path    : u.pathname === '/' ? '—' : u.pathname,
        params  : u.search ? u.search.substring(1) : '—',
      };
    } catch { return null; }
  }

  function checkReady() {
    const val = urlInput.value.trim();
    scanBtn.disabled = val.length < 4;
    urlClearBtn.style.display = val.length ? 'flex' : 'none';

    const parsed = parseURL(val);
    if (parsed && val.length > 5) {
      document.getElementById('previewProtocol').textContent = parsed.protocol;
      document.getElementById('previewDomain').textContent   = parsed.domain;
      document.getElementById('previewPath').textContent     = parsed.path;
      document.getElementById('previewParams').textContent   = parsed.params;
      urlPreview.classList.add('visible');
    } else {
      urlPreview.classList.remove('visible');
    }
  }

  urlInput.addEventListener('input', checkReady);

  urlClearBtn.addEventListener('click', () => {
    urlInput.value = '';
    urlPreview.classList.remove('visible');
    urlClearBtn.style.display = 'none';
    scanBtn.disabled = true;
    resultBlock.className = 'result-block';   // hide previous result
    urlInput.focus();
  });

  urlInput.addEventListener('focus', () => urlInputBox.classList.add('focused'));
  urlInput.addEventListener('blur',  () => urlInputBox.classList.remove('focused'));

  // ── Progress Animation ────────────────────────────────────────────────────
  const steps = ['step1','step2','step3','step4','step5'];
  const pcts  = [18, 38, 60, 80, 96];
  let tickInterval = null;

  function startProgress() {
    document.getElementById('scanProgress').classList.add('visible');
    steps.forEach(s => document.getElementById(s).className = 'scan-step');
    document.getElementById('progressFill').style.width = '0%';
    document.getElementById('progressPct').textContent  = '0%';

    let i = 0;
    tickInterval = setInterval(() => {
      if (i > 0) document.getElementById(steps[i-1]).className = 'scan-step done';
      if (i < steps.length) {
        document.getElementById(steps[i]).className = 'scan-step active';
        document.getElementById('progressFill').style.width = pcts[i] + '%';
        document.getElementById('progressPct').textContent  = pcts[i] + '%';
        i++;
      } else {
        clearInterval(tickInterval);
      }
    }, 480);
  }

  function finishProgress() {
    clearInterval(tickInterval);
    steps.forEach(s => document.getElementById(s).className = 'scan-step done');
    document.getElementById('progressFill').style.width = '100%';
    document.getElementById('progressPct').textContent  = '100%';
    setTimeout(() => {
      document.getElementById('scanProgress').classList.remove('visible');
    }, 600);
  }

  // ── Render Result ─────────────────────────────────────────────────────────
  function renderResult(data, scannedUrl) {
    const isSafe   = data.status.toUpperCase() === 'SAFE';
    const verdictEl= document.getElementById('resultVerdict');
    const urlEl    = document.getElementById('resultUrl');
    const metaEl   = document.getElementById('resultMeta');
    const sigsBox  = document.getElementById('resultSignals');
    const sigsGrid = document.getElementById('signalsGrid');

    // verdict
    resultBlock.className = 'result-block visible ' + (isSafe ? 'safe' : 'danger');
    verdictEl.className   = 'result-verdict ' + (isSafe ? 'safe' : 'danger');
    verdictEl.innerHTML   = isSafe
      ? '<i class="bi bi-shield-check"></i> SAFE'
      : '<i class="bi bi-shield-x"></i> PHISHING DETECTED';

    // scanned url
    urlEl.textContent = scannedUrl;

    // meta
    metaEl.textContent = `risk score: ${data.risk_score}%  |  confidence: ${data.confidence}%`;

    // signals
    if (data.top_signals && data.top_signals.length > 0) {
      sigsGrid.innerHTML = '';
      data.top_signals.forEach(([name, value]) => {
        const isHigh = value > 0;
        sigsGrid.innerHTML += `
          <div class="signal-item">
            <span class="signal-name">${name.replace(/_/g,' ')}</span>
            <span class="signal-val ${isHigh ? 'high' : 'low'}">${value}</span>
          </div>`;
      });
      sigsBox.style.display = 'block';
    } else {
      sigsBox.style.display = 'none';
    }

    // scroll result into view smoothly
    resultBlock.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // ── AJAX Submit ───────────────────────────────────────────────────────────

  // minimum animation duration in ms — result never shows before this
  const MIN_ANIM_MS = 2650; // 5 steps × 480ms + 250ms buffer

  form.addEventListener('submit', function (e) {
    e.preventDefault();   // no page reload

    const url = urlInput.value.trim();
    if (!url || scanBtn.disabled) return;

    // reset previous result
    resultBlock.className = 'result-block';

    // lock button + start animation + note the start time
    scanBtn.disabled = true;
    scanBtn.innerHTML = '<i class="bi bi-hourglass-split"></i> Scanning...';
    startProgress();
    const animStart = Date.now();

    const csrfToken = document.querySelector('[name=csrfmiddlewaretoken]').value;

    fetch('/phishing_check', {
      method : 'POST',
      headers: {
        'Content-Type' : 'application/x-www-form-urlencoded',
        'X-CSRFToken'  : csrfToken,
      },
      body: new URLSearchParams({ url }),
    })
    .then(res => {
      if (!res.ok) throw new Error(`Server error: ${res.status}`);
      return res.json();
    })
    .then(data => {
      // how long the animation still needs to run
      const elapsed   = Date.now() - animStart;
      const remaining = Math.max(0, MIN_ANIM_MS - elapsed);

      // wait for animation to finish, then show result
      setTimeout(() => {
        finishProgress();
        // small extra delay so finishProgress 600ms hide animation starts first
        setTimeout(() => renderResult(data, url), 650);
      }, remaining);
    })
    .catch(err => {
      const elapsed   = Date.now() - animStart;
      const remaining = Math.max(0, MIN_ANIM_MS - elapsed);

      setTimeout(() => {
        finishProgress();
        setTimeout(() => {
          resultBlock.className = 'result-block visible danger';
          resultBlock.innerHTML = `
            <div class="result-verdict danger">
              <i class="bi bi-exclamation-triangle"></i> ERROR
            </div>
            <div class="result-meta">${err.message || 'Something went wrong. Please try again.'}</div>`;
        }, 650);
      }, remaining);
    })
    .finally(() => {
      scanBtn.disabled  = false;
      scanBtn.innerHTML = '<i class="bi bi-shield-check"></i> Scan This Link';
    });
  });

})();