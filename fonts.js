/**
 * fonts.js – Handwriting font definitions, selection state, and preview/export rendering
 */

const FONTS = [
  {
    id: 'caveat',
    name: 'Caveat',
    label: 'Casual Notes',
    family: "'Caveat', cursive",
    weight: 700,
    sample: 'Hello!',
  },
  {
    id: 'dancing-script',
    name: 'Dancing Script',
    label: 'Elegant Cursive',
    family: "'Dancing Script', cursive",
    weight: 700,
    sample: 'Hello!',
  },
  {
    id: 'homemade-apple',
    name: 'Homemade Apple',
    label: 'Authentic Feel',
    family: "'Homemade Apple', cursive",
    weight: 400,
    sample: 'Hi',
  },
  {
    id: 'pacifico',
    name: 'Pacifico',
    label: 'Bold Rounded',
    family: "'Pacifico', cursive",
    weight: 400,
    sample: 'Hey!',
  },
  {
    id: 'satisfy',
    name: 'Satisfy',
    label: 'Flowing Script',
    family: "'Satisfy', cursive",
    weight: 400,
    sample: 'Hello!',
  },
  {
    id: 'kalam',
    name: 'Kalam',
    label: 'Pen Strokes',
    family: "'Kalam', cursive",
    weight: 700,
    sample: 'Hello!',
  },
  {
    id: 'patrick-hand',
    name: 'Patrick Hand',
    label: 'Neat Printing',
    family: "'Patrick Hand', cursive",
    weight: 400,
    sample: 'Hello!',
  },
  {
    id: 'indie-flower',
    name: 'Indie Flower',
    label: 'Bubbly & Fun',
    family: "'Indie Flower', cursive",
    weight: 400,
    sample: 'Hello!',
  },
];

let selectedFontId = 'caveat';

/**
 * Build and inject font cards into #fontGrid
 */
function buildFontGrid() {
  const grid = document.getElementById('fontGrid');
  grid.innerHTML = '';

  FONTS.forEach((font, i) => {
    const card = document.createElement('div');
    card.className = 'font-card' + (font.id === selectedFontId ? ' selected' : '');
    card.id = `font-card-${font.id}`;
    card.setAttribute('role', 'radio');
    card.setAttribute('aria-checked', font.id === selectedFontId ? 'true' : 'false');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', `${font.name} – ${font.label}`);
    card.style.animationDelay = `${i * 0.06}s`;

    card.innerHTML = `
      <div class="font-card-preview" style="font-family:${font.family}; font-weight:${font.weight};">${font.sample}</div>
      <div class="font-card-name">${font.label}</div>
    `;

    card.addEventListener('click', () => selectFont(font.id));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectFont(font.id); }
    });

    grid.appendChild(card);
  });
}

/**
 * Select a font and update the preview
 */
function selectFont(fontId) {
  selectedFontId = fontId;

  // Update card states
  document.querySelectorAll('.font-card').forEach(card => {
    const id = card.id.replace('font-card-', '');
    card.classList.toggle('selected', id === fontId);
    card.setAttribute('aria-checked', id === fontId ? 'true' : 'false');
  });

  // Re-render preview with current text
  renderStyledPreview();
}

/**
 * Render the recognized/typed text into the styled preview box
 */
function renderStyledPreview(text) {
  const preview = document.getElementById('styledPreview');
  const font = FONTS.find(f => f.id === selectedFontId) || FONTS[0];

  // Use provided text or fall back to the recognized/typed text box
  if (text === undefined) {
    text = document.getElementById('recognizedText')?.innerText?.trim();
  }

  if (!text) {
    preview.style.fontFamily = font.family;
    preview.style.fontWeight = font.weight;
    preview.textContent = 'Your styled text will appear here…';
    preview.style.color = '';
    return;
  }

  preview.style.fontFamily = font.family;
  preview.style.fontWeight = font.weight;
  preview.style.color = '';
  preview.textContent = text;

  // Tiny "flash" animation to signal update
  preview.style.animation = 'none';
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      preview.style.animation = 'fadeInUp 0.35s ease';
    });
  });
}

/**
 * Export the styled preview as a PNG image
 */
function exportAsPng() {
  const preview = document.getElementById('styledPreview');
  const text = preview.textContent?.trim();
  if (!text || text === 'Your styled text will appear here…') {
    showToast('✍️ Nothing to export yet!', 'warn');
    return;
  }

  const font = FONTS.find(f => f.id === selectedFontId) || FONTS[0];

  // Render onto off-screen canvas
  const scale = 2;
  const W = 900, H = 400;
  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  // Background
  ctx.fillStyle = '#0a0d14';
  ctx.fillRect(0, 0, W, H);

  // Text
  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Measure and scale font size to fit
  let fontSize = 72;
  ctx.font = `${font.weight} ${fontSize}px ${font.family}`;
  let metrics = ctx.measureText(text);
  while (metrics.width > W - 80 && fontSize > 18) {
    fontSize -= 4;
    ctx.font = `${font.weight} ${fontSize}px ${font.family}`;
    metrics = ctx.measureText(text);
  }

  ctx.fillText(text, W / 2, H / 2);

  // Small watermark
  ctx.font = '400 11px Inter, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillText('Handwriting AI', W - 70, H - 18);

  const link = document.createElement('a');
  link.download = 'handwriting-ai.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
  showToast('✅ PNG downloaded!');
}

/**
 * Export the styled preview as a PDF via jsPDF
 */
function exportAsPdf() {
  const preview = document.getElementById('styledPreview');
  const text = preview.textContent?.trim();
  if (!text || text === 'Your styled text will appear here…') {
    showToast('✍️ Nothing to export yet!', 'warn');
    return;
  }

  // jsPDF can embed system fonts only; we convert to canvas first then embed image
  const font = FONTS.find(f => f.id === selectedFontId) || FONTS[0];
  const scale = 2;
  const W = 900, H = 400;
  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  ctx.fillStyle = '#0a0d14';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let fontSize = 72;
  ctx.font = `${font.weight} ${fontSize}px ${font.family}`;
  while (ctx.measureText(text).width > W - 80 && fontSize > 18) {
    fontSize -= 4;
    ctx.font = `${font.weight} ${fontSize}px ${font.family}`;
  }
  ctx.fillText(text, W / 2, H / 2);

  ctx.font = '400 11px Inter, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillText('Handwriting AI', W - 70, H - 18);

  const imgData = canvas.toDataURL('image/png');

  // A4 landscape
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  // Fit image proportionally
  const imgW = pageW - 40;
  const imgH = imgW * (H / W);
  const y = (pageH - imgH) / 2;
  doc.addImage(imgData, 'PNG', 20, y, imgW, imgH);
  doc.save('handwriting-ai.pdf');
  showToast('✅ PDF downloaded!');
}

/**
 * Show a transient toast notification
 * @param {string} msg
 * @param {'success'|'warn'} type
 */
function showToast(msg, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.style.background = type === 'warn' ? 'var(--warn)' : 'var(--success)';
  toast.classList.add('visible');
  setTimeout(() => toast.classList.remove('visible'), 2800);
}

// Initialize font grid on DOM ready
document.addEventListener('DOMContentLoaded', buildFontGrid);
