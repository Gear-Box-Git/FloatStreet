/** The cast's shared look: everything about heads that is the same for everybody, before their own face and body. */
export interface HeadStyle {
  /** Head height against a natural one, and how much of that goes up rather than down. */
  size: number; rise: number;
  /** Skull width, all the way up, and how far its outline goes from long towards round. */
  wide: number; round: number; /** Chin lifted, for a shorter lower face. */ chin: number;
  /** How far the underside lifts towards the ears and nape, 0 to 1. This is what gives a jawline. */
  under: number; neck: number;
  /** Spreads the cheeks and the smile out, 0 as modelled. */ soft: number;
  eye: { x: number; y: number; r: number; /** How far forward the ball comes. */ front: number; /** Opening against the ball. */ open: number; iris: number; socket: number; shade: number };
  nose: number; mouth: number; lips: number; brow: number; ear: number;
}
/** A little larger and rounder than life, with big clear eyes, so a face still reads from across the deck. */
export const HEAD: HeadStyle = { size: 1.15, rise: 0.6, wide: 1.06, round: 0.75, chin: 0.6, under: 0.85, neck: 0.75, soft: 1, eye: { x: 0.14, y: 0.438, r: 0.086, front: 0.346, open: 1.24, iris: 1.12, socket: 0.25, shade: 0.12 }, nose: 0.95, mouth: 1.06, lips: 1, brow: 1.15, ear: 0.9 };
