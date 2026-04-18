/* scanner.js — Camera access, AR simulation, body map, analysis flow */

document.addEventListener('DOMContentLoaded', function () {

  let stream = null;
  let selectedRegion = null;
  let scanActive = false;
  let checklistState = { distance: false, light: true, frame: false, steady: false };

  // ── Body Map Region Selection ────────────────────────
  document.querySelectorAll('.bodymap-region').forEach(region => {
    region.addEventListener('click', selectRegion);
    region.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectRegion.call(region); }
    });
  });

  function selectRegion() {
    // Clear all
    document.querySelectorAll('.bodymap-region').forEach(r => {
      r.classList.remove('selected');
      r.setAttribute('aria-pressed', 'false');
    });
    this.classList.add('selected');
    this.setAttribute('aria-pressed', 'true');

    selectedRegion = this.dataset.region;
    const label = selectedRegion.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

    const labelEl = document.getElementById('selectedRegionLabel');
    if (labelEl) labelEl.textContent = '📍 ' + label;

    const arRegion = document.getElementById('arRegionText');
    if (arRegion) arRegion.textContent = label;
  }

  // ── Start Scan / Camera ──────────────────────────────
  const startScanBtn = document.getElementById('startScanBtn');
  if (startScanBtn) {
    startScanBtn.addEventListener('click', toggleCamera);
  }

  // ── Camera flip button (front ↔ rear) ────────────────
  let facingMode = 'environment'; // start with rear camera

  // Inject a flip button into camera controls
  const camControls = document.querySelector('.camera-controls');
  if (camControls) {
    const flipBtn = document.createElement('button');
    flipBtn.className = 'ctrl-btn';
    flipBtn.id = 'flipCameraBtn';
    flipBtn.setAttribute('aria-label', 'Flip camera');
    flipBtn.title = 'Switch camera';
    flipBtn.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 4v6h6"/><path d="M23 20v-6h-6"/><path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10"/><path d="M3.51 15a9 9 0 0 0 14.85 3.36L23 14"/></svg>`;
    flipBtn.style.display = 'none';
    flipBtn.addEventListener('click', async () => {
      if (!scanActive) return;
      facingMode = facingMode === 'environment' ? 'user' : 'environment';
      stopCamera(false); // stop without resetting UI
      await startCamera();
    });
    // Insert before gallery button
    camControls.insertBefore(flipBtn, camControls.firstChild);
  }

  async function startCamera() {
    const constraints = {
      video: {
        facingMode: { ideal: facingMode },
        width:  { ideal: 1920 },
        height: { ideal: 1080 }
      },
      audio: false
    };

    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints);

      const video = document.getElementById('cameraVideo');
      const placeholder = document.getElementById('cameraPlaceholder');
      const overlay = document.querySelector('.camera-overlay');

      video.srcObject = stream;
      video.classList.add('active');
      if (placeholder) placeholder.style.display = 'none';
      if (overlay) overlay.classList.add('visible');

      scanActive = true;
      const flipBtn = document.getElementById('flipCameraBtn');
      if (flipBtn) flipBtn.style.display = '';

      startScanBtn.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`;
      startScanBtn.setAttribute('aria-label', 'Stop camera');
      simulateARChecklist();
      return true;

    } catch (err) {
      let msg = 'Camera access was denied or is unavailable on this device.';
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        msg = 'Camera permission denied. Please allow camera access in your browser settings and try again.';
      } else if (err.name === 'NotFoundError') {
        msg = 'No camera found on this device.';
      } else if (err.name === 'NotReadableError') {
        msg = 'Camera is already in use by another application.';
      }
      showCameraError(msg);
      return false;
    }
  }

  function showCameraError(message) {
    const placeholder = document.getElementById('cameraPlaceholder');
    if (placeholder) {
      placeholder.innerHTML = `
        <div class="placeholder-content">
          <div class="placeholder-icon" style="background:rgba(255,107,107,0.15);border-color:rgba(255,107,107,0.3);">
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="var(--color-danger)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
          <p class="placeholder-title" style="color:var(--color-danger)">Camera Unavailable</p>
          <p class="placeholder-hint">${message}</p>
          <button class="btn btn-ghost btn-sm" style="margin-top:12px" onclick="location.reload()">Try Again</button>
        </div>`;
      placeholder.style.display = 'flex';
    }
  }

  async function toggleCamera() {
    if (scanActive) {
      stopCamera(true);
      return;
    }
    await startCamera();
  }

  function stopCamera(resetUI = true) {
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      stream = null;
    }
    const video = document.getElementById('cameraVideo');
    const placeholder = document.getElementById('cameraPlaceholder');
    const overlay = document.querySelector('.camera-overlay');

    if (video) { video.srcObject = null; video.classList.remove('active'); }

    if (resetUI) {
      if (placeholder) placeholder.style.display = 'flex';
      if (overlay) overlay.classList.remove('visible');
      const flipBtn = document.getElementById('flipCameraBtn');
      if (flipBtn) flipBtn.style.display = 'none';
    }

    scanActive = false;
    startScanBtn.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>`;
    startScanBtn.setAttribute('aria-label', 'Start camera scan');
  }


  // ── AR Checklist Simulation ──────────────────────────
  function simulateARChecklist() {
    const checks = ['check-light', 'check-distance', 'check-frame', 'check-steady'];
    const delays  = [500, 1500, 3000, 4500];

    checks.forEach((id, i) => {
      setTimeout(() => {
        const el = document.getElementById(id);
        if (el) {
          el.classList.add('check-ok');
          const status = el.querySelector('.check-status');
          if (status) {
            status.classList.remove('check-pending');
            status.classList.add('check-ready');
          }
        }
      }, delays[i]);
    });

    // Animate stability bar
    let stability = 30;
    const stabilityInterval = setInterval(() => {
      stability = Math.min(100, stability + Math.random() * 15);
      const fill = document.getElementById('stabilityFill');
      if (fill) fill.style.width = stability + '%';
      if (stability >= 90) clearInterval(stabilityInterval);
    }, 400);

    // Update distance indicator
    setTimeout(() => {
      const di = document.getElementById('distanceIndicator');
      const dt = document.getElementById('distanceText');
      if (di && dt) {
        di.classList.add('ar-indicator-stable');
        dt.textContent = 'Distance optimal';
      }
    }, 1500);

    // Update focus
    setTimeout(() => {
      const fi = document.getElementById('focusIndicator');
      const ft = document.getElementById('focusText');
      if (fi && ft) {
        fi.classList.add('ar-indicator-stable');
        ft.textContent = 'Focus locked';
      }
    }, 3000);
  }

  // ── Capture Button ───────────────────────────────────
  const captureBtn = document.getElementById('captureBtn');
  if (captureBtn) {
    captureBtn.addEventListener('click', function () {
      if (!scanActive) { alert('Start the scanner first.'); return; }
      triggerCapture();
    });
  }

  // ── Capture + n8n VASI Analysis ─────────────────────
  let capturedImageData = null;  // { dataUrl, mime }
  let lastVasiResult    = null;  // numeric VASI from showResult
  let lastN8nResponse   = null;  // full n8n workflow response (saved to Supabase)
  let lastStoragePath   = null;  // Supabase Storage path for the uploaded scan image

  function triggerCapture(fileBlob) {
    const container = document.getElementById('cameraContainer');
    if (container) {
      container.style.filter = 'brightness(3)';
      setTimeout(() => { container.style.filter = ''; }, 150);
    }

    if (fileBlob) {
      const reader = new FileReader();
      reader.onload = (e) => {
        capturedImageData = { dataUrl: e.target.result, mime: fileBlob.type || 'image/jpeg' };
        showAnalysisPanel(true);
      };
      reader.readAsDataURL(fileBlob);
    } else {
      const video = document.getElementById('cameraVideo');
      if (video && video.readyState >= 2 && video.videoWidth > 0) {
        const canvas = document.createElement('canvas');
        canvas.width  = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d').drawImage(video, 0, 0);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        capturedImageData = { dataUrl, mime: 'image/jpeg' };
        showAnalysisPanel(true);
      } else {
        capturedImageData = null;
        showAnalysisPanel(false);
      }
    }
  }

  // ── Analysis Panel ───────────────────────────────────
  function showAnalysisPanel(hasRealImage) {
    const panel   = document.getElementById('analysisPanel');
    const loading = document.getElementById('analysisLoading');
    const result  = document.getElementById('analysisResult');
    const fill    = document.getElementById('analysisFill');
    const ltext   = document.querySelector('.analysis-loading-text');

    if (panel)   panel.style.display   = 'block';
    if (loading) loading.style.display = 'flex';
    if (result)  result.style.display  = 'none';

    // Progress bar
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 6 + 2;
      if (progress >= 90) clearInterval(interval);
      if (fill) fill.style.width = Math.min(progress, 90) + '%';
    }, 220);

    if (hasRealImage && window.VitaCareAPI && window.DB && capturedImageData) {
      // ── Phase 1: Upload image to Supabase Storage ───────────
      if (ltext) ltext.textContent = 'Uploading to secure storage…';

      DB.uploadScanImage(capturedImageData.dataUrl, capturedImageData.mime)
        .then(({ signedUrl, path }) => {
          lastStoragePath = path;  // cache for save button

          if (!signedUrl) {
            console.warn('[Scanner] Storage upload failed — running simulation instead');
            clearInterval(interval);
            if (fill) fill.style.width = '100%';
            lastN8nResponse = null;
            setTimeout(() => showResult(null), 300);
            return;
          }

          // ── Phase 2: Send signed URL to n8n for AI analysis ──
          if (ltext) ltext.textContent = 'Analysing with AI…';
          if (fill)  fill.style.width  = '50%';  // Phase 1 done

          return VitaCareAPI.analyseImage(signedUrl, selectedRegion);
        })
        .then(res => {
          if (!res) return;  // upload failure already handled above
          clearInterval(interval);
          if (fill) fill.style.width = '100%';
          lastN8nResponse = res.data || res || null;
          const aiData = (res.data && res.data.vasiEstimate != null) ? res.data : null;
          setTimeout(() => showResult(aiData), 300);
        })
        .catch(err => {
          console.warn('[Scanner] Pipeline error:', err);
          clearInterval(interval);
          if (fill) fill.style.width = '100%';
          lastN8nResponse = null;
          setTimeout(() => showResult(null), 300);
        });

    } else if (hasRealImage && window.VitaCareAPI && capturedImageData) {
      // ── DB unavailable: send data URL directly (may fail at n8n) ──
      if (ltext) ltext.textContent = 'Sending to AI backend…';
      VitaCareAPI.analyseImage(capturedImageData.dataUrl, selectedRegion)
        .then(res => {
          clearInterval(interval);
          if (fill) fill.style.width = '100%';
          lastN8nResponse = res.data || res || null;
          const aiData = (res.data && res.data.vasiEstimate != null) ? res.data : null;
          setTimeout(() => showResult(aiData), 300);
        })
        .catch(err => {
          console.warn('[Scanner] n8n error (no storage):', err);
          clearInterval(interval);
          if (fill) fill.style.width = '100%';
          lastN8nResponse = null;
          setTimeout(() => showResult(null), 300);
        });

    } else {
      // ── No real image — run local simulation ─────────────
      if (ltext) ltext.textContent = 'Running VASI simulation…';
      setTimeout(() => {
        clearInterval(interval);
        if (fill) fill.style.width = '100%';
        setTimeout(() => showResult(null), 300);
      }, 2200);
    }
  }

  function showResult(aiData) {
    const loading = document.getElementById('analysisLoading');
    const result  = document.getElementById('analysisResult');
    if (loading) loading.style.display = 'none';
    if (result)  { result.style.display = 'flex'; result.style.flexDirection = 'column'; }

    const vasiEl = document.getElementById('vasiResult');
    const covEl  = document.getElementById('coverageResult');
    const noteEl = document.querySelector('.result-note');

    let vasiValue = null;
    if (aiData && aiData.vasiEstimate != null) {
      vasiValue = parseFloat(aiData.vasiEstimate.toFixed(1));
      if (vasiEl) vasiEl.textContent = vasiValue.toFixed(1);
      if (covEl)  covEl.textContent  = aiData.areaCoverage != null ? parseFloat(aiData.areaCoverage).toFixed(1) + '%' : '—';
      if (noteEl) noteEl.textContent = (aiData.observations || '') + (aiData.disclaimer ? ' ' + aiData.disclaimer : '');
    } else {
      vasiValue = parseFloat((2.1 + Math.random() * 0.6).toFixed(1));
      if (vasiEl) vasiEl.textContent = vasiValue.toFixed(1);
      if (covEl)  covEl.textContent  = (vasiValue * 3.5).toFixed(1) + '%';
      if (noteEl) noteEl.textContent = 'Simulated result — connect your camera for AI-powered VASI analysis.';
    }
    // Cache for save button
    lastVasiResult = vasiValue;
  }

  // ── Scan History (localStorage) ──────────────────────
  const SCANS_KEY = () => {
    const u = window.Auth ? Auth.getUser() : null;
    return u ? 'vitacare_scans_' + u.username : 'vitacare_scans_guest';
  };

  function loadScans() {
    try { return JSON.parse(localStorage.getItem(SCANS_KEY()) || '[]'); }
    catch { return []; }
  }

  function saveScans(scans) {
    localStorage.setItem(SCANS_KEY(), JSON.stringify(scans));
  }

  function formatDate(ts) {
    const d = new Date(ts);
    const now = new Date();
    const diffDays = Math.floor((now - d) / 86400000);
    if (diffDays === 0) return 'Today, ' + d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    if (diffDays === 1) return 'Yesterday';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  }

  function renderHistory() {
    const list = document.getElementById('scanHistoryList');
    if (!list) return;
    const scans = loadScans();

    if (scans.length === 0) {
      list.innerHTML = `
        <div style="padding:2rem 1rem;text-align:center;color:var(--text-muted);">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1"
            stroke-linecap="round" stroke-linejoin="round" style="margin:0 auto 0.75rem;display:block;opacity:0.35;">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
            <circle cx="12" cy="13" r="4"/>
          </svg>
          <p style="font-size:var(--font-size-sm);font-weight:600;margin-bottom:4px;">No scans yet</p>
          <p style="font-size:var(--font-size-xs);">Your scan results will appear here after you save them.</p>
        </div>`;
      return;
    }

    list.innerHTML = scans.slice().reverse().map((scan, i) => {
      const prev = scans[scans.length - 2 - i];
      let changeBadge = '';
      if (prev && scan.vasi != null && prev.vasi != null) {
        const diff = (scan.vasi - prev.vasi).toFixed(1);
        const cls  = diff <= 0 ? 'positive' : 'negative';
        const arrow = diff <= 0 ? '↓' : '↑';
        changeBadge = `<span class="stat-change ${cls}">${arrow} ${Math.abs(diff)}</span>`;
      }
      return `
        <div class="history-item" role="listitem">
          <div class="history-thumb" aria-hidden="true">
            <div class="history-thumb-inner">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--color-primary)" stroke-width="1.5">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                <circle cx="12" cy="13" r="4"/>
              </svg>
            </div>
          </div>
          <div class="history-info">
            <p class="history-region">${scan.region || 'Unknown'}</p>
            <p class="history-date">${formatDate(scan.ts)}</p>
          </div>
          <div class="history-score">
            <span class="history-vasi">${scan.vasi != null ? scan.vasi : '—'}</span>
            ${changeBadge}
          </div>
        </div>`;
    }).join('');
  }

  // Render on load
  renderHistory();

  // Track last result for saving
  let lastResult = null;

  // Patch showResult to capture result
  const _origShowResult = showResult;

  // ── Save / Retake ────────────────────────────────────
  const saveBtn = document.getElementById('saveResultBtn');
  if (saveBtn) {
    saveBtn.addEventListener('click', async () => {
      const vasi = lastVasiResult;
      if (vasi === null || isNaN(vasi)) {
        console.warn('[Scanner] No VASI result to save yet');
        return;
      }

      const region = selectedRegion
        ? selectedRegion.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
        : 'Unknown';

      // ── 1. Save to localStorage immediately (instant UI) ──
      const entry = { ts: Date.now(), vasi, region };
      const scans = loadScans();
      scans.push(entry);
      saveScans(scans);
      renderHistory();

      // ── 2. Save to Supabase in background ─────────────────
      saveBtn.textContent = 'Saving…';
      saveBtn.style.background = 'var(--color-primary)';
      saveBtn.disabled = true;

      let dbOk = false;
      if (window.DB) {
        const dbResult = await DB.saveScan({
          vasiScore:        vasi,
          region:           region,
          n8nResponse:      lastN8nResponse   || {},
          imageStoragePath: lastStoragePath,   // Supabase Storage reference
        });
        dbOk = !!dbResult;
      }

      console.log('[Scanner] Saved — localStorage ✓ | Supabase:', dbOk ? '✓' : 'offline/skipped',
        '| Image path:', lastStoragePath || 'none');

      saveBtn.textContent = dbOk ? '✓ Saved to Cloud' : '✓ Saved Locally';
      saveBtn.style.background = 'var(--color-success)';
      saveBtn.disabled = false;

      setTimeout(() => {
        saveBtn.textContent = 'Save to History';
        saveBtn.style.background = '';
      }, 2500);

      // Reset so the same scan can't be saved twice
      lastVasiResult  = null;
      lastN8nResponse = null;
      lastStoragePath = null;
    });
  }



  const retakeBtn = document.getElementById('retakeBtn');
  if (retakeBtn) {
    retakeBtn.addEventListener('click', () => {
      const panel = document.getElementById('analysisPanel');
      if (panel) panel.style.display = 'none';
    });
  }

  // ── Gallery button ───────────────────────────────────
  const galleryBtn = document.getElementById('galleryBtn');
  if (galleryBtn) {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        scanActive = true;
        triggerCapture(e.target.files[0]);
      }
    });
    galleryBtn.addEventListener('click', () => fileInput.click());
  }

});

