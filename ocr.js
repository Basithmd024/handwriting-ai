/**
 * ocr.js – Tesseract.js integration for in-browser handwriting recognition
 *
 * Uses a single Tesseract worker (lazy-initialized) and debounces
 * recognition so it fires ~1.2 s after the user stops drawing.
 */

let worker = null;
let workerReady = false;
let ocrDebounceTimer = null;
const OCR_DEBOUNCE_MS = 1200;

/** Lazy-init Tesseract worker */
async function initWorker() {
  if (worker) return;
  setOcrStatus('loading', 'Loading AI…');

  try {
    worker = await Tesseract.createWorker('eng', 1, {
      // Silence internal logs in the console
      logger: () => {},
    });

    // Tune PSM: 6 = assume a uniform block of text; good for multi-line handwriting
    await worker.setParameters({
      tessedit_pageseg_mode: Tesseract.PSM.SINGLE_BLOCK,
    });

    workerReady = true;
    setOcrStatus('ready', 'Ready');
  } catch (err) {
    console.error('[OCR] Worker init failed:', err);
    setOcrStatus('error', 'AI Error');
  }
}

/**
 * Debounced trigger – called by app.js after every stroke end
 * @param {HTMLCanvasElement} canvas
 */
function scheduleOcr(canvas) {
  clearTimeout(ocrDebounceTimer);
  ocrDebounceTimer = setTimeout(() => runOcr(canvas), OCR_DEBOUNCE_MS);
}

/** Cancel any pending OCR (e.g. on clear) */
function cancelOcr() {
  clearTimeout(ocrDebounceTimer);
}

/**
 * Run Tesseract recognition on the current canvas image
 * @param {HTMLCanvasElement} canvas
 */
async function runOcr(canvas) {
  if (!workerReady) {
    await initWorker();
  }
  if (!workerReady) return;

  setOcrStatus('recognizing', 'Recognizing…');

  try {
    // snapshot the canvas as a blob for Tesseract
    const imageData = canvas.toDataURL('image/png');

    const { data } = await worker.recognize(imageData);

    const rawText = (data.text || '').trim();
    const confidence = Math.round(data.confidence ?? 0);

    // Update UI
    updateRecognizedText(rawText);
    updateConfidence(confidence);

    if (rawText) {
      setOcrStatus('done', `Done ✓  (${confidence}%)`);
      renderStyledPreview(rawText);       // from fonts.js
    } else {
      setOcrStatus('ready', 'No text found');
      updateConfidence(0);
    }
  } catch (err) {
    console.error('[OCR] Recognition error:', err);
    setOcrStatus('error', 'Error – retry');
  }
}

/* ── UI helpers ── */

function setOcrStatus(state, text) {
  const pill = document.getElementById('ocrStatus');
  const label = document.getElementById('ocrStatusText');
  if (!pill || !label) return;

  pill.className = 'status-pill';
  if (state !== 'ready') pill.classList.add(state); // 'recognizing' | 'done' | 'error' | 'loading'

  label.textContent = text;
}

function updateRecognizedText(text) {
  const el = document.getElementById('recognizedText');
  if (!el) return;
  // Preserve any manual edits if user is focused inside the box
  if (document.activeElement === el) return;
  el.innerText = text;
}

function updateConfidence(pct) {
  const fill = document.getElementById('confFill');
  const label = document.getElementById('confPct');
  if (fill) fill.style.width = pct + '%';
  if (label) label.textContent = pct > 0 ? pct + '%' : '–';

  // Color the bar based on confidence level
  if (fill) {
    if (pct >= 75)      fill.style.background = 'linear-gradient(135deg,#22c55e,#16a34a)';
    else if (pct >= 45) fill.style.background = 'linear-gradient(135deg,#f59e0b,#d97706)';
    else                fill.style.background = 'linear-gradient(135deg,#ef4444,#b91c1c)';
  }
}

// Eagerly init worker when scripts load so it's warm when user starts drawing
document.addEventListener('DOMContentLoaded', initWorker);
