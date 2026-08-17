(function () {
  const dropZone    = document.getElementById('dropZone');
  const audioFile   = document.getElementById('audioFile');
  const filePreview = document.getElementById('filePreview');
  const fileName    = document.getElementById('fileName');
  const fileSize    = document.getElementById('fileSize');
  const removeBtn   = document.getElementById('removeFile');
  const scanBtn     = document.getElementById('scanBtn');
  const form        = document.getElementById('voiceForm');
  const scanProgress= document.getElementById('scanProgress');
  const resultBlock = document.getElementById('resultBlock');
  const resultCard  = document.getElementById('resultCard');
  const progressFill= document.getElementById('progressFill');
  const progressPct = document.getElementById('progressPct');

  // ── Audio player elements ─────────────────────────────────────────────────
  const audioPlayer      = document.getElementById('audioPlayer');
  const audioElement     = document.getElementById('audioElement');
  const playPauseBtn     = document.getElementById('playPauseBtn');
  const playIcon         = document.getElementById('playIcon');
  const audioSeek        = document.getElementById('audioSeek');
  const audioCurrentTime = document.getElementById('audioCurrentTime');
  const audioDuration    = document.getElementById('audioDuration');

  const STEPS = ['step1','step2','step3','step4','step5'];
  const PCTS  = [18, 38, 60, 80, 96];

  // ── Helpers ───────────────────────────────────────────────────────────────
  function formatBytes(b) {
    if (b < 1024)    return b + ' B';
    if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
    return (b / 1048576).toFixed(1) + ' MB';
  }

  function formatTime(s) {
    if (isNaN(s)) return '0:00';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, '0')}`;
  }

  function getCsrf() {
    return document.querySelector('[name=csrfmiddlewaretoken]').value;
  }

  function checkReady() {
    scanBtn.disabled = !(audioFile.files && audioFile.files.length > 0);
  }

  // ── Audio player logic ────────────────────────────────────────────────────
  function setupPlayer(file) {
    // revoke any previous object URL to free memory
    if (audioElement.src && audioElement.src.startsWith('blob:')) {
      URL.revokeObjectURL(audioElement.src);
    }

    audioElement.src = URL.createObjectURL(file);
    audioElement.load();

    audioElement.onloadedmetadata = () => {
      audioSeek.max = audioElement.duration;
      audioDuration.textContent = formatTime(audioElement.duration);
    };

    audioElement.ontimeupdate = () => {
      audioSeek.value = audioElement.currentTime;
      audioCurrentTime.textContent = formatTime(audioElement.currentTime);
    };

    audioElement.onended = () => {
      playIcon.className = 'bi bi-play-fill';
      audioSeek.value = 0;
      audioCurrentTime.textContent = '0:00';
    };

    audioSeek.oninput = () => {
      audioElement.currentTime = parseFloat(audioSeek.value);
    };

    playPauseBtn.onclick = () => {
      if (audioElement.paused) {
        audioElement.play();
        playIcon.className = 'bi bi-pause-fill';
      } else {
        audioElement.pause();
        playIcon.className = 'bi bi-play-fill';
      }
    };

    // Use .visible class so CSS controls the display value
    audioPlayer.classList.add('visible');
  }

  function resetPlayer() {
    audioElement.pause();
    if (audioElement.src && audioElement.src.startsWith('blob:')) {
      URL.revokeObjectURL(audioElement.src);
    }
    audioElement.src = '';
    playIcon.className = 'bi bi-play-fill';
    audioSeek.value = 0;
    audioCurrentTime.textContent = '0:00';
    audioDuration.textContent = '0:00';
    audioPlayer.classList.remove('visible');
  }

  // ── File display ──────────────────────────────────────────────────────────
  function showFile(file) {
    fileName.textContent = file.name;
    fileSize.textContent = formatBytes(file.size);
    filePreview.classList.add('visible');
    setupPlayer(file);
    resultBlock.innerHTML = '';
    checkReady();
  }

  function clearFile() {
    audioFile.value = '';
    filePreview.classList.remove('visible');
    fileName.textContent = '—';
    fileSize.textContent = '—';
    resetPlayer();
    checkReady();
  }

  audioFile.addEventListener('change', () => {
    if (audioFile.files.length) showFile(audioFile.files[0]);
  });

  removeBtn.addEventListener('click', () => {
    clearFile();
    resultBlock.innerHTML = '';
    resultCard.classList.remove('visible');
    resetProgress();
  });

  // ── Drag & drop ───────────────────────────────────────────────────────────
  dropZone.addEventListener('dragover',  e => { e.preventDefault(); dropZone.classList.add('dragover'); });
  dropZone.addEventListener('dragleave', ()  => dropZone.classList.remove('dragover'));
  dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    const files = e.dataTransfer.files;
    if (files.length) {
      const dt = new DataTransfer();
      dt.items.add(files[0]);
      audioFile.files = dt.files;
      showFile(files[0]);
    }
  });

  // ── Progress animation ────────────────────────────────────────────────────
  let progressTimer = null;

  function startProgress() {
    scanProgress.classList.add('visible');
    STEPS.forEach(id => document.getElementById(id).className = 'scan-step');
    progressFill.style.width = '0%';
    progressPct.textContent  = '0%';

    let i = 0;
    function tick() {
      if (i > 0) document.getElementById(STEPS[i - 1]).className = 'scan-step done';
      if (i < STEPS.length) {
        document.getElementById(STEPS[i]).className = 'scan-step active';
        progressFill.style.width = PCTS[i] + '%';
        progressPct.textContent  = PCTS[i] + '%';
        i++;
        progressTimer = setTimeout(tick, 480);
      }
    }
    tick();
  }

  function finishProgress() {
    clearTimeout(progressTimer);
    STEPS.forEach(id => document.getElementById(id).className = 'scan-step done');
    progressFill.style.width = '100%';
    progressPct.textContent  = '100%';
    setTimeout(() => scanProgress.classList.remove('visible'), 800);
  }

  function resetProgress() {
    clearTimeout(progressTimer);
    scanProgress.classList.remove('visible');
    STEPS.forEach(id => document.getElementById(id).className = 'scan-step');
    progressFill.style.width = '0%';
    progressPct.textContent  = '0%';
  }

  // ── Lightbox ──────────────────────────────────────────────────────────────
  function initLightbox() {
    if (document.getElementById('graphLightbox')) return;

    const lb = document.createElement('div');
    lb.id = 'graphLightbox';
    lb.style.cssText = `
      position:fixed; inset:0; z-index:9999;
      background:rgba(0,0,0,0.88);
      backdrop-filter:blur(8px);
      display:flex; align-items:center; justify-content:center;
      opacity:0; pointer-events:none;
      transition:opacity 0.25s ease;
    `;
    lb.innerHTML = `
      <div style="position:relative; max-width:92vw; max-height:90vh;">
        <img id="lbImg" src="" alt="" style="
          max-width:92vw; max-height:88vh;
          border-radius:10px;
          border:1px solid rgba(0,229,255,0.25);
          box-shadow:0 0 60px rgba(0,229,255,0.15);
          display:block;
        ">
        <button id="lbClose" style="
          position:absolute; top:-14px; right:-14px;
          background:#0d0d1a; border:1px solid rgba(0,229,255,0.3);
          color:#00e5ff; font-size:1.1rem; line-height:1;
          width:32px; height:32px; border-radius:50%;
          cursor:pointer; display:flex; align-items:center; justify-content:center;
          transition:background 0.2s;
        ">✕</button>
        <p id="lbLabel" style="
          font-family:'Share Tech Mono',monospace;
          font-size:0.7rem; letter-spacing:0.14em;
          color:rgba(0,229,255,0.6); text-transform:uppercase;
          text-align:center; margin:0.6rem 0 0;
        "></p>
      </div>`;

    document.body.appendChild(lb);
    lb.addEventListener('click', e => { if (e.target === lb) closeLightbox(); });
    document.getElementById('lbClose').addEventListener('click', closeLightbox);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLightbox(); });
  }

  function openLightbox(src, label) {
    const lb = document.getElementById('graphLightbox');
    document.getElementById('lbImg').src = src;
    document.getElementById('lbLabel').textContent = label;
    lb.style.pointerEvents = 'all';
    requestAnimationFrame(() => lb.style.opacity = '1');
  }

  function closeLightbox() {
    const lb = document.getElementById('graphLightbox');
    lb.style.opacity = '0';
    lb.style.pointerEvents = 'none';
  }

  function bindGraphLightbox() {
    resultBlock.querySelectorAll('img[data-lightbox]').forEach(img => {
      img.addEventListener('click', () => openLightbox(img.src, img.dataset.lightbox));
    });
  }

  // ── Result rendering ──────────────────────────────────────────────────────
  function showResult(data) {
    initLightbox();

    const isReal       = data.status === 'Real';
    const verdict      = isReal ? '✓ REAL HUMAN VOICE' : '✗ AI-GENERATED';
    const verdictColor = isReal ? '#00e5ff' : '#ff4d4d';

    const hasSpectrogram = !!data.spectrogram;
    const hasHeatmap     = !!data.heatmap;

    const specCol = hasSpectrogram ? `
      <div style="background:rgba(0,229,255,0.03); border:1px solid rgba(0,229,255,0.15); border-radius:10px; padding:1rem; min-width:0;">
        <p style="font-family:'Share Tech Mono',monospace; font-size:0.68rem; letter-spacing:0.14em; color:#00e5ff; text-transform:uppercase; margin:0 0 0.75rem;">🎵 Voice Fingerprint</p>
        <div style="position:relative; cursor:zoom-in;">
          <img src="data:image/png;base64,${data.spectrogram}" alt="Voice frequency map" data-lightbox="Voice Fingerprint"
            style="width:100%; height:320px; object-fit:fill; border-radius:6px; display:block; transition:transform 0.2s, box-shadow 0.2s;"
            onmouseover="this.style.transform='scale(1.015)'; this.style.boxShadow='0 0 24px rgba(0,229,255,0.25)';"
            onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='none';">
          <div style="position:absolute; inset:0; border-radius:6px; display:flex; align-items:center; justify-content:center; background:rgba(0,0,0,0); transition:background 0.2s; pointer-events:none;" class="graph-hover-hint">
            <span style="font-family:'Share Tech Mono',monospace; font-size:0.72rem; letter-spacing:0.1em; color:#00e5ff; background:rgba(0,0,0,0.65); padding:0.35rem 0.8rem; border-radius:20px; border:1px solid rgba(0,229,255,0.3); opacity:0; transition:opacity 0.2s;" class="graph-zoom-pill">🔍 CLICK TO EXPAND</span>
          </div>
        </div>
      </div>` : '';

    const heatCol = hasHeatmap ? `
      <div style="background:rgba(0,229,255,0.03); border:1px solid rgba(0,229,255,0.15); border-radius:10px; padding:1rem; min-width:0;">
        <p style="font-family:'Share Tech Mono',monospace; font-size:0.68rem; letter-spacing:0.14em; color:#00e5ff; text-transform:uppercase; margin:0 0 0.75rem;">🔍 Model Attention (Grad-CAM)</p>
        <div style="position:relative; cursor:zoom-in;">
          <img src="data:image/png;base64,${data.heatmap}" alt="Grad-CAM heatmap" data-lightbox="Model Attention (Grad-CAM)"
            style="width:100%; height:320px; object-fit:fill; border-radius:6px; display:block; transition:transform 0.2s, box-shadow 0.2s;"
            onmouseover="this.style.transform='scale(1.015)'; this.style.boxShadow='0 0 24px rgba(0,229,255,0.25)';"
            onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='none';">
          <div style="position:absolute; inset:0; border-radius:6px; display:flex; align-items:center; justify-content:center; background:rgba(0,0,0,0); transition:background 0.2s; pointer-events:none;" class="graph-hover-hint">
            <span style="font-family:'Share Tech Mono',monospace; font-size:0.72rem; letter-spacing:0.1em; color:#00e5ff; background:rgba(0,0,0,0.65); padding:0.35rem 0.8rem; border-radius:20px; border:1px solid rgba(0,229,255,0.3); opacity:0; transition:opacity 0.2s;" class="graph-zoom-pill">🔍 CLICK TO EXPAND</span>
          </div>
        </div>
      </div>` : '';

    const legendHtml = `
      <div style="margin-top:1.5rem; padding-top:1.5rem; border-top:1px solid rgba(0,229,255,0.15);">
        <p style="font-family:'Share Tech Mono',monospace; font-size:0.65rem; letter-spacing:0.12em; color:rgba(0,229,255,0.5); text-transform:uppercase; margin:0 0 1rem;">How to read the heatmap</p>
        <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:12px; margin-bottom:1rem;">
          <div style="background:rgba(255,255,255,0.04); border:1px solid rgba(0,229,255,0.1); border-radius:10px; padding:0.9rem 1rem;">
            <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px;">
              <div style="width:28px; height:14px; border-radius:3px; background:linear-gradient(to right,#e24b4a,#f09595);"></div>
              <span style="font-family:'Share Tech Mono',monospace; font-size:0.75rem; color:#fff;">Red / orange</span>
            </div>
            <p style="font-size:0.78rem; color:rgba(255,255,255,0.45); margin:0; line-height:1.6;">High model attention — frequency bands the CNN focused on most when making its decision.</p>
          </div>
          <div style="background:rgba(255,255,255,0.04); border:1px solid rgba(0,229,255,0.1); border-radius:10px; padding:0.9rem 1rem;">
            <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px;">
              <div style="width:28px; height:14px; border-radius:3px; background:linear-gradient(to right,#178add,#85b7eb);"></div>
              <span style="font-family:'Share Tech Mono',monospace; font-size:0.75rem; color:#fff;">Blue / purple</span>
            </div>
            <p style="font-size:0.78rem; color:rgba(255,255,255,0.45); margin:0; line-height:1.6;">Low attention — regions the model largely ignored when forming its verdict.</p>
          </div>
          <div style="background:rgba(255,255,255,0.04); border:1px solid rgba(0,229,255,0.1); border-radius:10px; padding:0.9rem 1rem;">
            <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px;">
              <div style="width:28px; height:14px; border-radius:3px; background:linear-gradient(to right,#ef9f27,#fac775);"></div>
              <span style="font-family:'Share Tech Mono',monospace; font-size:0.75rem; color:#fff;">Yellow / green</span>
            </div>
            <p style="font-size:0.78rem; color:rgba(255,255,255,0.45); margin:0; line-height:1.6;">Medium attention — contributing evidence, not the primary signal.</p>
          </div>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
          <div style="background:rgba(255,77,77,0.06); border:1px solid rgba(255,77,77,0.18); border-radius:8px; padding:0.85rem 1rem;">
            <p style="font-family:'Share Tech Mono',monospace; font-size:0.65rem; color:#ff6b6b; margin:0 0 5px; letter-spacing:0.08em; text-transform:uppercase;">AI-generated</p>
            <p style="font-size:0.78rem; color:rgba(255,255,255,0.45); margin:0; line-height:1.6;">Hotspots cluster in narrow horizontal bands — neural vocoders leave unnaturally smooth, repetitive artifacts in specific mel-bands.</p>
          </div>
          <div style="background:rgba(0,229,160,0.05); border:1px solid rgba(0,229,160,0.18); border-radius:8px; padding:0.85rem 1rem;">
            <p style="font-family:'Share Tech Mono',monospace; font-size:0.65rem; color:#00e5a0; margin:0 0 5px; letter-spacing:0.08em; text-transform:uppercase;">Real voice</p>
            <p style="font-size:0.78rem; color:rgba(255,255,255,0.45); margin:0; line-height:1.6;">Attention spreads broadly and irregularly — natural speech has varied breath and pitch producing distributed, textured patterns.</p>
          </div>
        </div>
      </div>`;

    const isWide = window.innerWidth >= 768;
    const gridCols = (hasSpectrogram && hasHeatmap && isWide) ? '1fr 1fr' : '1fr';
    const graphsHtml = (hasSpectrogram || hasHeatmap) ? `
      <div style="display:grid; grid-template-columns:${gridCols}; gap:1.25rem; margin-top:1.5rem; padding-top:1.5rem; border-top:1px solid rgba(0,229,255,0.15);">
        ${specCol}${heatCol}
      </div>` : '';

    const confidenceDisplay = window.innerWidth >= 768
      ? `<span style="font-family:'Share Tech Mono',monospace; font-size:2.5rem; font-weight:700; color:rgba(255,255,255,0.1);">${data.confidence}%</span>`
      : '';

    resultBlock.innerHTML = `
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:0.6rem;">
        <span style="font-family:'Share Tech Mono',monospace; font-size:1.75rem; font-weight:700; letter-spacing:0.1em; color:${verdictColor};">${verdict}</span>
        ${confidenceDisplay}
      </div>
      <p style="font-family:'Share Tech Mono',monospace; font-size:0.85rem; color:rgba(255,255,255,0.45); margin-bottom:0;">
        confidence: ${data.confidence}% &nbsp;|&nbsp; scan duration: ${data.duration || '—'}s
      </p>
      ${graphsHtml}${legendHtml}`;

    resultCard.classList.add('visible');
    resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    bindGraphLightbox();
  }

  function showError(message) {
    resultBlock.innerHTML = `
      <div style="display:flex; align-items:center; padding-bottom:1rem; border-bottom:1px solid rgba(255,80,80,0.2); margin-bottom:0.6rem;">
        <span style="font-family:'Share Tech Mono',monospace; font-size:1.35rem; font-weight:700; letter-spacing:0.1em; color:#ff5050;">✗ SCAN FAILED</span>
      </div>
      <p style="font-family:'Share Tech Mono',monospace; font-size:0.82rem; color:rgba(255,255,255,0.45); margin:0;">${message}</p>`;
    resultCard.classList.add('visible');
  }

  // ── AJAX form submit ──────────────────────────────────────────────────────
  form.addEventListener('submit', function (e) {
    e.preventDefault();

    if (!audioFile.files || audioFile.files.length === 0) return;

    resultBlock.innerHTML = '';
    resultCard.classList.remove('visible');

    scanBtn.disabled  = true;
    scanBtn.innerHTML = '<i class="bi bi-hourglass-split"></i> Scanning...';
    startProgress();

    const formData = new FormData();
    formData.append('audio_file', audioFile.files[0]);

    const startTime = Date.now();

    fetch('/voice_analysis', {
      method : 'POST',
      headers: { 'X-CSRFToken': getCsrf() },
      body   : formData,
    })
    .then(res => {
      if (!res.ok) throw new Error(`Server error: ${res.status}`);
      return res.json();
    })
    .then(data => {
      data.duration = ((Date.now() - startTime) / 1000).toFixed(1);
      finishProgress();
      setTimeout(() => showResult(data), 900);
    })
    .catch(err => {
      resetProgress();
      showError(err.message || 'Could not process the file. Please try again.');
      console.error(err);
    })
    .finally(() => {
      scanBtn.disabled  = false;
      scanBtn.innerHTML = '<i class="bi bi-cpu"></i> Run Forensic Scan';
    });
  });

  // ── Scroll fade-up ────────────────────────────────────────────────────────
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) entry.target.classList.add('visible');
    });
  }, { threshold: 0.1 });
  document.querySelectorAll('.fade-up').forEach(el => observer.observe(el));

})();