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
const TODAY: HeadStyle = { size: 1, rise: 1, wide: 1, round: 0, chin: 0, under: 0, neck: 1, soft: 0, eye: { x: 0.134, y: 0.462, r: 0.074, front: 0.326, open: 1, iris: 1, socket: 1, shade: 1 }, nose: 1, mouth: 1, lips: 1, brow: 1, ear: 1 };
const ALL: Record<string, HeadStyle> = {
  today: TODAY,
  natural: { size: 1.05, rise: 0.5, wide: 1.02, round: 0.35, chin: 0.15, under: 0.9, neck: 0.8, soft: 0.5, eye: { x: 0.134, y: 0.458, r: 0.078, front: 0.334, open: 1.12, iris: 1.06, socket: 0.45, shade: 0.25 }, nose: 1.12, mouth: 1.1, lips: 1.05, brow: 1.05, ear: 0.92 },
  storybook: { size: 1.15, rise: 0.6, wide: 1.06, round: 0.75, chin: 0.6, under: 0.85, neck: 0.75, soft: 1, eye: { x: 0.14, y: 0.438, r: 0.086, front: 0.346, open: 1.24, iris: 1.12, socket: 0.25, shade: 0.12 }, nose: 0.95, mouth: 1.06, lips: 1, brow: 1.15, ear: 0.9 },
  toy: { size: 1.3, rise: 0.65, wide: 1.12, round: 1, chin: 0.9, under: 0.8, neck: 0.7, soft: 1.3, eye: { x: 0.152, y: 0.425, r: 0.095, front: 0.354, open: 1.32, iris: 1.22, socket: 0.1, shade: 0.03 }, nose: 0.72, mouth: 0.95, lips: 0.8, brow: 1.45, ear: 0.85 },
};
export const HEAD: HeadStyle = ALL[(import.meta.env?.VITE_HEADS as string) || 'today'];
