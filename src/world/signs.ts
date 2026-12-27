import { BufferAttribute, BufferGeometry, CanvasTexture, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';

/** Painted signs, all on one sheet, so every board in the harbour is one draw. */
interface Board { ground: string; ink: string; lines: [text: string, size: number, weight?: number][]; w: number; h: number; art?: (c: CanvasRenderingContext2D, w: number, h: number) => void }
const WHITE = '#f6f1e4', NAVY = '#1f3a5f', INK = '#1d3439', CORAL = '#d9603f';
const site = (name: string): Board => ({ ground: WHITE, ink: INK, w: 256, h: 160, lines: [['Kept for', 30, 500], [name, 40, 700]] });
const BOARDS = {
  ferry: { ground: NAVY, ink: WHITE, w: 512, h: 128, lines: [['FERRY', 92, 700]] },
  times: { ground: WHITE, ink: INK, w: 160, h: 224, lines: [['Ferry', 34, 700], ['First light', 22, 500], ['High tide', 22, 500], ['Lamplight', 22, 500], ['Or thereabouts', 18, 500]] },
  bread: { ground: CORAL, ink: '#fff6e6', w: 384, h: 96, lines: [['Noor’s bread', 60, 700]] },
  shut: { ground: '#e9e2d0', ink: '#5b4a3c', w: 256, h: 160, lines: [['Not open yet', 38, 700], ['Good things coming', 23, 500]] },
  board: { ground: '#8a5a34', ink: INK, w: 384, h: 256, lines: [], art: notices },
  p1: site('a boathouse'), p2: site('a light'), p3: site('a book barge'), p4: site('a landing'),
} satisfies Record<string, Board>;
export type SignId = keyof typeof BOARDS;
const SHEET = 1024, GUTTER = 4;

function notices(c: CanvasRenderingContext2D, w: number, h: number): void {
  const note = (x: number, y: number, nw: number, nh: number, turn: number, ground: string, words: string[], big = 20) => {
    c.save(); c.translate(x, y); c.rotate(turn); c.fillStyle = 'rgba(40,22,10,.28)'; c.fillRect(-nw / 2 + 3, -nh / 2 + 4, nw, nh);
    c.fillStyle = ground; c.fillRect(-nw / 2, -nh / 2, nw, nh); c.fillStyle = CORAL; c.beginPath(); c.arc(0, -nh / 2 + 8, 5, 0, 7); c.fill();
    c.fillStyle = INK; words.forEach((t, i) => { c.font = `${i ? 500 : 700} ${i ? big * 0.72 : big}px "Outfit Variable", sans-serif`; c.fillText(t, 0, -nh / 2 + 30 + i * big * 1.05); });
    c.restore();
  };
  note(w * 0.2, h * 0.38, 120, 130, -0.04, '#fff7e2', ['Lost', 'one glove', 'one gull']); note(w * 0.53, h * 0.33, 118, 108, 0.05, '#cfe3e6', ['Stories', 'Oda’s deck', 'bring a cup']); note(w * 0.83, h * 0.42, 96, 136, -0.03, '#f6d98c', ['Lemon', 'watch', 'still none']);
  note(w * 0.37, h * 0.79, 150, 78, 0.03, '#f3c7bb', ['Lantern Night', 'Saturday']); note(w * 0.74, h * 0.83, 104, 64, 0.06, '#fff7e2', ['Shells', 'swap: Pip'], 18);
}

let sheet: { material: MeshStandardMaterial; at: Record<string, [number, number, number, number]> } | null = null;
function paint(): NonNullable<typeof sheet> {
  if (sheet) return sheet;
  const el = document.createElement('canvas'); el.width = el.height = SHEET;
  const c = el.getContext('2d')!, at: Record<string, [number, number, number, number]> = {}, map = new CanvasTexture(el);
  let x = GUTTER, y = GUTTER, row = 0;
  for (const [id, b] of Object.entries(BOARDS) as [string, Board][]) { if (x + b.w > SHEET) { x = GUTTER; y += row + GUTTER * 2; row = 0; } at[id] = [x, y, b.w, b.h]; x += b.w + GUTTER * 2; row = Math.max(row, b.h); }
  const draw = () => {
    for (const [id, b] of Object.entries(BOARDS) as [string, Board][]) {
      const [bx, by] = at[id];
      c.save(); c.translate(bx, by); c.fillStyle = b.ground; c.fillRect(-GUTTER, -GUTTER, b.w + GUTTER * 2, b.h + GUTTER * 2); c.fillStyle = b.ink; c.textAlign = 'center'; c.textBaseline = 'middle';
      const tall = b.lines.reduce((n, [, s]) => n + s * 1.22, 0); let ty = (b.h - tall) / 2;
      for (const [text, size, weight = 600] of b.lines) { c.font = `${weight} ${size}px "Outfit Variable", "Outfit", sans-serif`; c.fillText(text, b.w / 2, ty + size * 0.64, b.w - 16); ty += size * 1.22; }
      b.art?.(c, b.w, b.h); c.restore();
    }
    map.needsUpdate = true;
  };
  draw();
  // The lettering may still be on its way. Paint again when it arrives.
  void document.fonts?.load('600 40px "Outfit Variable"').then(draw, () => {});
  map.colorSpace = SRGBColorSpace; map.anisotropy = 4;
  return (sheet = { material: new MeshStandardMaterial({ map, roughness: 0.7 }), at });
}

export interface Sign { id: SignId; /** Middle of the board. */ x: number; y: number; z: number; w: number; h: number; /** Turn about y; 0 faces the front. */ rot?: number }
export function signs(list: Sign[]): Mesh {
  const { material, at } = paint(), pos: number[] = [], nor: number[] = [], uv: number[] = [], index: number[] = [];
  for (const s of list) {
    const c = Math.cos(s.rot ?? 0), n = Math.sin(s.rot ?? 0), [u, v, w, h] = at[s.id], k = pos.length / 3;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(s.x + (i * s.w) / 2 * c, s.y + (j * s.h) / 2, s.z - (i * s.w) / 2 * n); nor.push(n, 0, c); uv.push((u + (i > 0 ? w : 0)) / SHEET, 1 - (v + (j > 0 ? 0 : h)) / SHEET);
    }
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(index);
  const m = new Mesh(g, material); m.receiveShadow = true; m.raycast = () => {}; m.name = 'signs';
  return m;
}
