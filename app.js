/**
 * app.js – Canvas drawing engine
 *
 * Handles:
 *  • Freehand drawing (mouse + touch + pointer events)
 *  • Pen / Eraser tool switching
 *  • Pen size & color controls
 *  • Undo (single-level via ImageData snapshot)
 *  • Clear canvas
 *  • Theme toggle
 *  • Export button wiring
 *  • Copy-to-clipboard
 *  • Triggering OCR debounce after each stroke
 */

(function () {
  'use strict';

  /* ── DOM refs ── */
  const canvas      = document.getElementById('drawingCanvas');
  const wrapper     = document.getElementById('canvasWrapper');
  const hint        = document.getElementById('canvasHint');
  const penSizeEl   = document.getElementById('penSize');
  const penSizeVal  = document.getElementById('penSizeVal');
  const penColorEl  = document.getElementById('penColor');
  const btnPen      = document.getElementById('btnPen');
  const btnEraser   = document.getElementById('btnEraser');
  const btnUndo     = document.getElementById('btnUndo');
  const btnClear    = document.getElementById('btnClear');
  const btnCopyText = document.getElementById('btnCopyText');
  const btnEditText = document.getElementById('btnEditText');
  const recogText   = document.getElementById('recognizedText');
  const btnExportPng = document.getElementById('btnExportPng');
  const btnExportPdf = document.getElementById('btnExportPdf');
  const themeToggle  = document.getElementById('themeToggle');

  const ctx = canvas.getContext('2d');

  /* ── State ── */
  let tool        = 'pen';   // 'pen' | 'eraser'
  let drawing     = false;
  let lastX       = 0;
  let lastY       = 0;
  let penSize     = 4;
  let penColor    = '#e2e8f0';
  let undoSnapshot = null;   // single-level undo
  let hasDrawn    = false;
  let isDark      = true;

  /* ── Canvas sizing ── */
  function resizeCanvas() {
    const rect = wrapper.getBoundingClientRect();
    const dpr  = window.devicePixelRatio || 1;
    // Save current image before resize
    let saved = null;
    if (canvas.width > 0 && canvas.height > 0) {
      saved = ctx.getImageData(0, 0, canvas.width, canvas.height);
    }
    canvas.width  = rect.width  * dpr;
    canvas.height = rect.height * dpr;
    canvas.style.width  = rect.width  + 'px';
    canvas.style.height = rect.height + 'px';
    ctx.scale(dpr, dpr);
    applyCtxDefaults();
    // Restore saved pixels (best-effort; scale may differ)
    if (saved) {
      ctx.putImageData(saved, 0, 0);
    }
  }

  function applyCtxDefaults() {
    ctx.lineCap   = 'round';
    ctx.lineJoin  = 'round';
    ctx.lineWidth = penSize;
    ctx.strokeStyle = tool === 'eraser' ? (isDark ? '#0a0d14' : '#f1f5f9') : penColor;
  }

  /* ── Pointer helpers ── */
  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    const dpr  = window.devicePixelRatio || 1;
    if (e.touches && e.touches.length > 0) {
      return {
        x: (e.touches[0].clientX - rect.left),
        y: (e.touches[0].clientY - rect.top),
      };
    }
    return {
      x: (e.clientX - rect.left),
      y: (e.clientY - rect.top),
    };
  }

  /* ── Drawing ── */
  function startDraw(e) {
    e.preventDefault();
    drawing = true;

    // Save undo snapshot BEFORE this stroke
    undoSnapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);

    const { x, y } = getPos(e);
    lastX = x;
    lastY = y;

    // Dot for single tap
    ctx.beginPath();
    ctx.arc(x, y, (penSize / 2) * (tool === 'eraser' ? 3 : 1), 0, Math.PI * 2);
    ctx.fillStyle = tool === 'eraser' ? (isDark ? '#0a0d14' : '#f1f5f9') : penColor;
    ctx.fill();

    wrapper.classList.add('drawing');

    if (!hasDrawn) {
      hasDrawn = true;
      hint.classList.add('hidden');
    }
  }

  function draw(e) {
    if (!drawing) return;
    e.preventDefault();

    const { x, y } = getPos(e);

    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
    ctx.lineTo(x, y);
    ctx.strokeStyle = tool === 'eraser' ? (isDark ? '#0a0d14' : '#f1f5f9') : penColor;
    ctx.lineWidth   = tool === 'eraser' ? penSize * 4 : penSize;
    ctx.stroke();

    lastX = x;
    lastY = y;
  }

  function endDraw(e) {
    if (!drawing) return;
    drawing = false;
    wrapper.classList.remove('drawing');
    // Trigger OCR after stroke ends
    scheduleOcr(canvas);
  }

  /* ── Event wiring: mouse ── */
  canvas.addEventListener('mousedown',  startDraw);
  canvas.addEventListener('mousemove',  draw);
  canvas.addEventListener('mouseup',    endDraw);
  canvas.addEventListener('mouseleave', endDraw);

  /* ── Event wiring: touch ── */
  canvas.addEventListener('touchstart', startDraw, { passive: false });
  canvas.addEventListener('touchmove',  draw,      { passive: false });
  canvas.addEventListener('touchend',   endDraw);

  /* ── Tool buttons ── */
  function setTool(t) {
    tool = t;
    btnPen.classList.toggle('active', t === 'pen');
    btnEraser.classList.toggle('active', t === 'eraser');
    btnPen.setAttribute('aria-pressed', t === 'pen');
    btnEraser.setAttribute('aria-pressed', t === 'eraser');
    applyCtxDefaults();
  }

  btnPen.addEventListener('click', () => setTool('pen'));
  btnEraser.addEventListener('click', () => setTool('eraser'));

  /* ── Pen size ── */
  penSizeEl.addEventListener('input', () => {
    penSize = parseInt(penSizeEl.value, 10);
    penSizeVal.textContent = penSize;
    applyCtxDefaults();
  });

  /* ── Pen color ── */
  penColorEl.addEventListener('input', () => {
    penColor = penColorEl.value;
    if (tool === 'pen') applyCtxDefaults();
  });

  /* ── Undo ── */
  btnUndo.addEventListener('click', () => {
    if (undoSnapshot) {
      ctx.putImageData(undoSnapshot, 0, 0);
      undoSnapshot = null;
      cancelOcr();
      scheduleOcr(canvas);
    }
  });

  /* ── Clear ── */
  btnClear.addEventListener('click', () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    undoSnapshot = null;
    hasDrawn = false;
    hint.classList.remove('hidden');
    cancelOcr();
    updateRecognizedText('');
    updateConfidence(0);
    renderStyledPreview('');
    setOcrStatus('ready', 'Ready');
  });

  /* ── Copy text ── */
  btnCopyText.addEventListener('click', async () => {
    const text = recogText.innerText.trim();
    if (!text) { showToast('✍️ Nothing to copy yet!', 'warn'); return; }
    try {
      await navigator.clipboard.writeText(text);
      showToast('📋 Copied to clipboard!');
    } catch {
      showToast('❌ Copy failed', 'warn');
    }
  });

  /* ── Edit text (focus the box) ── */
  btnEditText.addEventListener('click', () => {
    recogText.focus();
    // Move caret to end
    const range = document.createRange();
    const sel   = window.getSelection();
    range.selectNodeContents(recogText);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
  });

  /* Live re-render when user manually edits the text */
  recogText.addEventListener('input', () => {
    renderStyledPreview(recogText.innerText.trim());
  });

  /* ── Export buttons ── */
  btnExportPng.addEventListener('click', exportAsPng);
  btnExportPdf.addEventListener('click', exportAsPdf);

  /* ── Theme toggle ── */
  function applyTheme(dark) {
    isDark = dark;
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    themeToggle.textContent = dark ? '🌙' : '☀️';
    // Update eraser color to match new background
    applyCtxDefaults();
  }

  themeToggle.addEventListener('click', () => applyTheme(!isDark));

  /* Check system preference */
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
    applyTheme(false);
    penColorEl.value = '#0f172a';
    penColor = '#0f172a';
  }

  /* ── Init ── */
  function init() {
    resizeCanvas();
    applyCtxDefaults();
  }

  window.addEventListener('resize', () => {
    // Debounce resize to avoid thrashing
    clearTimeout(window._resizeTimer);
    window._resizeTimer = setTimeout(resizeCanvas, 120);
  });

  document.addEventListener('DOMContentLoaded', init);

  // If DOMContentLoaded already fired (scripts deferred), init immediately
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(init, 0);
  }

})();
