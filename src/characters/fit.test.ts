import { describe, expect, it } from 'vitest';
import '@/content';
import { PEOPLE } from '@/content/people/starters';
import type { Body, Resident } from '@/core/types';
import { aids, cloneLook, clothing, hairs } from '@/data/defs';
import { cling, peek, posed, type Stance } from './fit.kit';
import { buildPerson, CHAIR, LIMIT, SLIP, TAGS, type Built, type Tag } from './geom/person';

const ends = (v: number): Partial<Body> => ({ weight: v, muscle: v, height: v, shoulders: v, hips: v, chest: v });
const BODIES: Record<string, [string, Partial<Body>]> = { middling: ['mara', {}], small: ['mara', ends(0)], big: ['mara', ends(1)], child: ['pip', {}], chair: ['oda', {}] };
type Size = keyof typeof BODIES;
/** Somebody in just these pieces, named without their layer where that is plain: `coat-robe top-tee`. */
function dressed(size: Size, pieces: string, hair?: string): Resident {
  const [who, body] = BODIES[size], r = structuredClone(PEOPLE[who]); Object.assign(r.body, body); r.wearing = 'everyday'; r.outfits.everyday = {}; r.aids = size === 'chair' ? [{ def: 'aid-wheelchair', look: cloneLook(aids.get('aid-wheelchair').look) }] : [];
  for (const id of pieces.split(' ')) { const d = clothing.get(id); r.outfits.everyday[d.layer] = { def: id, look: cloneLook(d.look) }; }
  if (hair) r.hair = { def: hair, look: { ...cloneLook(hairs.get(hair).look), c: r.hair.look.c } }; return r;
}
const tris = (b: Built): number => b.parts.reduce((n, p) => n + p.geometry.index!.count / 3, 0);

describe('people in many layers', () => {
  it('stay within the budget on every body, with no point moved far', () => {
    const outfits: [Size, string, string?][] = [
      ['child', 'dress-pinafore coat-cardigan scarf-beads hat-bucket shoes-sandals'], ['middling', 'hat-souwester coat-apron top-polo scarf-shawl legs-cargo shoes-clogs'], ['chair', 'hat-beret coat-wrap dress-party scarf-shawl shoes-heels'],
      ['big', 'coat-raincoat dress-party shoes-hightops hat-bobble scarf-knit', 'hair-curls-shoulder'], ['small', 'coat-robe top-kurta legs-skirt-long shoes-boots hat-flowers scarf-shawl', 'hair-locs-short'], ['big', 'coat-robe top-pyjama legs-skirt-long shoes-heels hat-turban scarf-tie glasses-goggles'],
      ['chair', 'coat-duffle top-hoodie legs-cargo shoes-hightops hat-bobble scarf-knit', 'hair-afro'], ['child', 'coat-raincoat dress-swimtunic shoes-clogs hat-crown scarf-neckerchief', 'hair-half-up'], ['middling', 'coat-duffle top-hoodie legs-skirt-long shoes-laceups hat-flowers scarf-knit', 'hair-box-braids'],
    ];
    for (const [size, pieces, hair] of outfits) { const b = buildPerson(dressed(size, pieces, hair)), what = `${pieces} on ${size}`; expect(tris(b), what).toBeLessThanOrEqual(LIMIT + (size === 'chair' ? CHAIR : 0)); expect(1 - tris(b) / b.raw, `${what}: share thinned`).toBeLessThan(0.36); expect(b.slip, what).toBeLessThanOrEqual(SLIP); }
  }, 60000);
  it('are hardly thinned in light clothes', () => { for (const size of ['middling', 'small', 'big'] as const) { const b = buildPerson(dressed(size, 'top-tee legs-shorts shoes-slippers', 'hair-buzz')); expect(1 - tris(b) / b.raw, size).toBeLessThan(0.08); } }, 60000);
});

/** What the flat faces of a swinging hem may let through at full stride, in pixels over six pictures. Cloth that really comes through shows hundreds or thousands. */
const FEW = 130;

describe('what is under a coat', () => {
  /** Pixels, over six sides of a person drawn 340 high, where inner cloth is seen just in front of the coat. */
  const out = (size: Size, pieces: string, inner: Tag[], stance: Stance): number => { const r = dressed(size, pieces), k = peek(posed(buildPerson(r), r, stance), 'coat', inner, { turns: 6 }); expect(k.shown).toBeGreaterThan(5000); return k.poke; };
  const cases: [string, Tag[], [Size, string, Stance][]][] = [
    ['a dress', ['dress'], [['middling', 'coat-raincoat dress-party', 'stand'], ['big', 'coat-raincoat dress-party', 'walk0.25'], ['small', 'coat-wrap dress-wrap', 'walk0.6'], ['middling', 'coat-duffle dress-tiered', 'sit'], ['child', 'coat-cardigan dress-pinafore', 'stand'], ['chair', 'coat-wrap dress-party', 'chair']]],
    ['a skirt or trousers', ['legs'], [['middling', 'coat-robe legs-skirt-long top-tee', 'walk0.25'], ['big', 'coat-reefer legs-skirt-long top-tee', 'stand'], ['small', 'coat-duffle legs-skirt-pleated top-tee', 'walk0.6'], ['middling', 'coat-apron legs-wide top-tee', 'stand'], ['child', 'coat-raincoat legs-shalwar top-tee', 'sit']]],
    ['a wide sleeve', ['dress', 'top'], [['middling', 'coat-robe dress-kaftan', 'stand'], ['small', 'coat-duffle dress-kaftan', 'walk0.25'], ['big', 'coat-raincoat top-blouse legs-jeans', 'walk0.6'], ['middling', 'coat-reefer top-sailor legs-jeans', 'stand']]],
  ];
  for (const [name, inner, list] of cases) it(`stays inside: ${name}`, () => { for (const [size, pieces, stance] of list) expect(out(size, pieces, inner, stance), `${pieces} on ${size}, ${stance}`).toBeLessThan(FEW); }, 60000);
  it('stays inside a long shirt too', () => { for (const [size, legs, stance] of [['middling', 'legs-wide', 'stand'], ['middling', 'legs-shalwar', 'walk0.25'], ['small', 'legs-skirt-pleated', 'walk0.25']] as const) { const r = dressed(size, `top-kurta ${legs}`); expect(peek(posed(buildPerson(r), r, stance), 'top', ['legs'], { turns: 6 }).poke, legs).toBeLessThan(FEW); } }, 60000);
});

describe('hats', () => {
  it('keep the widest jaw inside a hijab', () => {
    for (const id of ['theo', 'noor', 'pip', 'oda']) { const r = structuredClone(PEOPLE[id]); r.outfits.everyday = { hat: { def: 'hat-hijab', look: cloneLook(clothing.get('hat-hijab').look) } }; r.aids = []; r.body.face.jaw = 1; const b = buildPerson(r); expect(peek(posed(b, r, 'stand'), 'hat', ['skin'], { low: b.m.chin[1] }).poke, id).toBeLessThan(100); }
  }, 60000);
  it('have no holes in the crown, however many clothes are worn with them', () => {
    for (const hat of ['hat-souwester', 'hat-bucket', 'hat-bobble', 'hat-cap', 'hat-hijab']) for (const hair of ['hair-afro', 'hair-bob']) {
      const r = dressed('middling', `coat-cardigan dress-pinafore scarf-beads shoes-sandals ${hat}`, hair), b = buildPerson(r), line = b.m.chin[1] + b.m.headH * 0.82, k = peek(posed(b, r, 'stand'), 'hat', ['skin', 'hair'], { low: line }); expect(k.poke, `${hat} on ${hair}`).toBeLessThan(6); expect(k.shown).toBeGreaterThan(300);
    }
  }, 60000);
  it('leave hair above an open band as it was', () => {
    const top = (pieces: string, hair: string) => { let y = 0; for (const p of buildPerson(dressed('middling', pieces, hair)).parts) if (/hair|curl|plait/.test(p.key)) { const P = p.geometry.attributes.position, t = p.geometry.userData.tags as Uint8Array; t.forEach((g, i) => { if (g >> 2 === TAGS.indexOf('hair')) y = Math.max(y, P.getY(p.geometry.index!.getX(i * 3))); }); } return y; };
    for (const hair of ['hair-high-puff', 'hair-two-puffs', 'hair-space-buns', 'hair-afro']) { const bare = top('top-tee legs-jeans', hair); for (const hat of ['hat-flowers', 'hat-crown']) expect(top(`top-tee legs-jeans ${hat}`, hair), `${hair} in ${hat}`).toBeGreaterThan(bare - 0.006); expect(top('top-tee legs-jeans hat-cap', hair), `${hair} in a cap`).toBeLessThan(bare - 0.006); }
  }, 60000);
});

describe('thin straps', () => {
  const stances: Stance[] = ['do:cheer', 'do:hug', 'do:wave', 'do:sad', 'do:dance', 'walk0.25', 'sit'];
  /** How far a garment stands off bare shoulders at rest, and the most it lifts further in any of the poses, in millimetres. */
  const straps = (size: Size, pieces: string, cloth: Tag) => {
    const r = dressed(size, pieces), nude = structuredClone(r); nude.outfits.everyday = {}; const b = buildPerson(r), n = buildPerson(nude), { m } = b;
    const c = cling(posed(b, r, 'stand'), posed(n, nude, 'stand'), { cloth, from: m.pit - 0.02, inside: m.shoulder[0] * 0.95 });
    return { rest: c.rest * 1000, most: Math.max(...stances.map((s) => c.most(posed(b, r, s), posed(n, nude, s)))) * 1000 };
  };
  it('of a slip dress lie on the skin in every pose', () => { for (const size of ['middling', 'small', 'big', 'child'] as const) { const s = straps(size, 'dress-slip', 'dress'); expect(s.rest, `${size}, standing`).toBeGreaterThan(1); expect(s.rest, `${size}, standing`).toBeLessThan(8); expect(s.most, `${size}, moving`).toBeLessThan(6); } }, 60000);
  it('of dungarees stay on the shoulders, over whatever is under them', () => {
    for (const [size, top] of [['middling', 'top-jumper'], ['small', 'top-tee'], ['big', 'top-shirt'], ['child', 'top-tee']] as const) {
      const pieces = `${top} legs-dungarees`, s = straps(size, pieces, 'legs'), r = dressed(size, pieces), b = buildPerson(r); expect(s.most, `${pieces} on ${size}, moving`).toBeLessThan(6); expect(s.rest, `${pieces} on ${size}, standing`).toBeLessThan(21);
      for (const stance of ['stand', 'do:sad'] as const) expect(peek(posed(b, r, stance), 'legs', ['top'], { turns: 6, low: b.m.pit, deep: 0.012 }).poke, `${pieces} on ${size}, ${stance}`).toBeLessThan(FEW);
    }
  }, 60000);
});

describe('skirts at every stride', () => {
  /** Six moments of a step. Shins below the hem count for up to about 300 pixels; a leg through the cloth shows as 500 to 1900. */
  const steps = Array.from({ length: 6 }, (_, i): Stance => `walk${(i + 0.5) / 6}`);
  it('are not walked through by the leading leg', () => {
    for (const [size, piece] of [['middling', 'legs-skirt-long'], ['big', 'legs-skirt-long'], ['big', 'legs-skirt-wrap'], ['middling', 'dress-kaftan'], ['big', 'dress-kaftan'], ['middling', 'dress-nightshirt'], ['small', 'dress-tiered'], ['child', 'dress-party']] as const) {
      const legs = piece.startsWith('legs'), r = dressed(size, legs ? `${piece} top-tee` : piece), b = buildPerson(r); for (const s of steps) expect(peek(posed(b, r, s), legs ? 'legs' : 'dress', ['skin'], { turns: 6, deep: 0.12, high: b.m.crotch }).poke, `${piece} on ${size}, ${s}`).toBeLessThan(330);
    }
  }, 90000);
});
