import { addPrintArt, INK, WASH } from '@/art/prints';

/** Two papers for people who come back. Units of the square's side, like the rest of the prints. */
const later = 'Somebody will bring it, another Lantern Night.', TAU = Math.PI * 2;
addPrintArt('Phases', { id: 'moons', repeat: 0.3, draw(c, size) {
  c.scale(size, size);
  for (const [i, [x, y]] of ([[0.17, 0.2], [0.5, 0.2], [0.83, 0.2], [0, 0.7], [0.335, 0.7], [0.665, 0.7], [1, 0.7]] as const).entries()) {
    c.fillStyle = WASH; c.beginPath(); c.arc(x, y, 0.115, 0, TAU); c.fill();
    // The dark side slides across as you read along the row.
    const k = [-0.7, 0, 0.7, 1, 0.35, -0.35, 1][i], way = k < 0 ? -1 : 1;
    c.fillStyle = INK; c.beginPath(); c.arc(x, y, 0.1, -Math.PI / 2, Math.PI / 2, way < 0); c.ellipse(x, y, 0.1 * Math.abs(1 - Math.abs(k) * 2), 0.1, 0, Math.PI / 2, -Math.PI / 2, (Math.abs(k) < 0.5) !== way < 0); c.fill();
  }
  c.fillStyle = INK; for (const [x, y] of [[0.335, 0.45], [0.665, 0.45], [0, 0.45], [1, 0.45], [0.17, 0.95], [0.5, 0.95], [0.83, 0.95]]) { c.beginPath(); c.arc(x, y, 0.018, 0, TAU); c.fill(); }
} }, later);
addPrintArt('Strings of bulbs', { id: 'bulbs', repeat: 0.34, draw(c, size) {
  c.scale(size, size); c.lineCap = 'round';
  for (const [y, o] of [[0.12, 0], [0.62, 0.5]]) for (let s = -1; s < 2; s++) {
    c.strokeStyle = INK; c.lineWidth = 0.014; c.beginPath(); c.moveTo(s + o, y); c.quadraticCurveTo(s + o + 0.5, y + 0.36, s + o + 1, y); c.stroke();
    for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6, x = s + o + t, q = y + 0.36 * 2 * t * (1 - t); c.fillStyle = INK; c.fillRect(x - 0.012, q, 0.024, 0.03); c.fillStyle = i % 2 ? WASH : INK; c.beginPath(); c.ellipse(x, q + 0.066, 0.034, 0.044, 0, 0, TAU); c.fill(); }
  }
} }, later);
