# Handwriting AI

Draw on a canvas, and the app recognizes your handwriting in real time using OCR. Then pick from 8+ handwriting font styles to restyle your text and export it as PNG or PDF.

## What it does

- Freehand drawing canvas with adjustable pen size, color, eraser, and undo
- Real-time handwriting recognition using Tesseract.js (runs in the browser)
- Confidence score displayed for OCR accuracy
- 8 handwriting font styles to choose from (Caveat, Dancing Script, Kalam, etc.)
- Live preview of styled text
- Export the styled preview as PNG or PDF
- Dark/light theme toggle

## Tech used

- HTML5 Canvas API for drawing
- Tesseract.js v5 for OCR (no server needed)
- jsPDF for PDF export
- Google Fonts for handwriting styles

## How to run

1. Open `index.html` in your browser
2. Draw or write on the canvas
3. OCR runs automatically and shows recognized text
4. Pick a font style, preview it, and export

## Notes

- OCR works best with clear, large handwriting
- No server or API key required — everything runs client-side
