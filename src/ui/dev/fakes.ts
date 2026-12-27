/** Stand-ins for the other areas, so every screen can be built and photographed alone. Never part of the game. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import '@/content';
import type { ArtService } from '@/art/contracts';
import type { BuildService, Selection } from '@/build/contracts';
import type { Actor, Game, System } from '@/core/game';
import { defineCommand, reject } from '@/core/store';
import type { GameState, Look, PlacedItem } from '@/core/types';
import { clothing, hairs, items, prints, quirks, railings, roofs, porches, sidings, wallStyles, floorStyles, type ItemCategory } from '@/data/defs';
import { hexOf, look } from '@/data/palette';
import { addPrintArt, INK, WASH } from '@/art/prints';
import { quests, type Choice, type QuestService } from '@/quests/contracts';
import type { CameraShot, GestureHandler, Hit, WorldService } from '@/world/contracts';
import { PEOPLE } from '@/content/people/starters';

export function fakeContent(): void {
  const item = (id: string, name: string, category: ItemCategory, l: Look, price: number) => { if (!items.has(id)) items.add({ id, name, category, look: l, price, parts: ['Fabric', 'Cushions', 'Legs'], size: { w: 1, d: 1, h: 1 }, mount: 'floor', uses: category === 'seating' ? [{ id: 'sit', label: 'Sit down', anim: 'sit-relax', spot: { x: 0, z: 0 }, face: 0, gives: { rest: 10 }, minutes: 30 }] : [] }); };
  item('armchair', 'Armchair', 'seating', look('marigold', 'sun', 'bark'), 80); item('dining-chair', 'Dining chair', 'seating', look('tide', 'tide', 'oak'), 30); item('coffee-table', 'Coffee table', 'tables', look('oak', 'oak', 'oak'), 45); item('floor-lamp', 'Floor lamp', 'lights', look('white', 'bark', 'bark'), 35);
  item('bed-double', 'Double bed', 'beds', look('white', 'mist', 'oak'), 180); item('bookshelf', 'Bookshelf', 'storage', look('oak', 'coral', 'bark'), 70); item('plant-bigleaf', 'Big-leaf plant', 'plants', look('fern', 'bottle', 'brick'), 25); item('planter-box', 'Planter box', 'outdoor', look('fern', 'pebble', 'coral'), 30); item('rug-plain', 'Plain rug', 'rugs', look('chalk', 'pebble', 'cream'), 40);
  const style = (reg: typeof roofs, list: [string, string, Look][], parts: [string, string, string]) => { for (const [id, name, l] of list) if (!reg.has(id)) reg.add({ id, name, look: l, parts, price: 60 }); };
  style(roofs, [['roof-gable', 'Gable', look('ink', 'white', 'brick')], ['roof-hip', 'Hipped', look('bark', 'white', 'brick')], ['roof-flat', 'Roof terrace', look('oak', 'white', 'oak')], ['roof-barrel', 'Barrel', look('bark', 'white', 'brick')]], ['Tiles', 'Trim', 'Chimney']);
  style(porches, [['porch-none', 'No porch', look('ink')], ['porch-lean', 'Lean-to porch', look('ink', 'white', 'white')]], ['Roof', 'Posts', 'Trim']);
  style(sidings, [['siding-board', 'Boards', look('white')], ['siding-shingle', 'Shingles', look('sage', 'white', 'white')]], ['Boards', 'Accent', 'Trim']); style(railings, [['rail-cable', 'Cable rail', look('white', 'oak', 'pebble')]], ['Posts', 'Handrail', 'Wires']);
  style(wallStyles, [['paint', 'Paint', look('chalk')], ['brick', 'Brick', look('brick')], ['tile', 'Tiles', look('mint')]], ['Wall', 'Pattern', 'Skirting']); style(floorStyles, [['plank', 'Planks', look('oak')], ['tile', 'Tiles', look('white')]], ['Boards', 'Second', 'Edge']);
  const wear = (id: string, name: string, layer: 'top' | 'dress' | 'legs' | 'hat' | 'shoes', l: Look, hides?: ('top' | 'legs')[]) => { if (!clothing.has(id)) clothing.add({ id, name, layer, look: l, hides, price: 0, parts: layer === 'dress' ? ['Cloth', 'Print', 'Belt'] : ['Cloth', 'Trim', 'Buttons'], printable: true, sliders: [{ id: 'length', name: 'Length', def: 0.62, low: 'Short', high: 'Long' }] }); };
  wear('dress-tiered', 'Tiered dress', 'dress', look('sun', 'amber', 'walnut', 'blossom'), ['top', 'legs']); wear('dress-slip', 'Slip dress', 'dress', look('red'), ['top', 'legs']); wear('top-tee', 'Tee', 'top', look('sun', 'white', 'sun')); wear('top-shirt', 'Shirt', 'top', look('tide', 'mint', 'white')); wear('legs-jeans', 'Jeans', 'legs', look('blue', 'navy', 'navy')); wear('hat-cap', 'Cap', 'hat', look('navy', 'white')); wear('shoes-trainers', 'Trainers', 'shoes', look('white', 'chalk', 'ink')); wear('shoes-loafers', 'Loafers', 'shoes', look('soot'));
  for (const [id, name] of [['hair-afro', 'Big curls'], ['hair-crop', 'Crop'], ['hair-bob', 'Bob']]) if (!hairs.has(id)) hairs.add({ id, name, kind: 'hair', price: 0, look: look('hairdark'), parts: ['Hair', 'Tips', 'Clips'] });
  for (const [id, name, text] of [['early-tide', 'Early tide', 'Up before the gulls.'], ['tinkerer', 'Tinkerer', 'Takes things apart to see.'], ['big-hugger', 'Big hugger', 'Hugs first.']]) if (!quirks.has(id)) quirks.add({ id, name, text });
  const dots = (c: CanvasRenderingContext2D, n: number, s: number, r: number, fill: string, off = 0) => { c.fillStyle = fill; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.beginPath(); c.arc(((i + 0.5 + off) / n) * s, ((j + 0.5 + off) / n) * s, r * s, 0, 7); c.fill(); } };
  const print = (id: string, name: string, draw: (c: CanvasRenderingContext2D, s: number) => void) => { if (!prints.has(id)) addPrintArt(name, { id, repeat: 0.3, draw }); };
  print('stripe', 'Stripes', (c, s) => { c.fillStyle = INK; for (let i = 0; i < 4; i++) c.fillRect(0, (i + 0.3) * s / 4, s, s / 9); }); print('dots', 'Dots', (c, s) => dots(c, 4, s, 0.05, INK)); print('blossom', 'Blossom', (c, s) => { dots(c, 3, s, 0.07, WASH, 0.5); dots(c, 3, s, 0.08, INK); }); print('gingham', 'Gingham', (c, s) => { c.fillStyle = 'rgba(255,0,0,.45)'; for (let i = 0; i < 4; i++) { c.fillRect(0, i * s / 4, s, s / 8); c.fillRect(i * s / 4, 0, s / 8, s); } });
  if (!quests.has('oda-step')) quests.add({ id: 'oda-step', title: 'Oda’s front step', kind: 'favour', giver: 'oda', summary: '', answers: [], start: 'a', steps: [], talk: [], rewards: [], rewardText: '' });
}

const tryDef: typeof defineCommand = (type, o, run) => defineCommand(type, o, run);
export function fakeCommands(): void {
  tryDef('player.active', {}, (s, a) => void (s.player.active = a.resident)); tryDef('clock.speed', {}, (s, a) => void (s.clock.speed = a.speed)); tryDef('settings.set', {}, (s, a) => void Object.assign(s.settings, a.patch));
  tryDef('item.look', { undo: true }, (s, a) => void (s.houses[a.house].items[a.item].look = a.look)); tryDef('exterior.set', { undo: true }, (s, a) => void Object.assign(s.houses[a.house].exterior, a.patch)); tryDef('access.set', { undo: true }, (s, a) => void (s.houses[a.house].access[a.access.id] = a.access));
  tryDef('room.style', { undo: true }, (s, a) => { const r = s.houses[a.house].rooms[a.room]; if (a.look) r[a.part] = a.look; if (a.style) r[a.part === 'wall' ? 'wallStyle' : 'floorStyle'] = a.style; });
  tryDef('room.move', { undo: true }, (s, a) => { const { house, room, ...at } = a; Object.assign(s.houses[house].rooms[room], at); }); tryDef('opening.set', { undo: true }, (s, a) => { const o = s.houses[a.house].rooms[a.room].openings; if (a.opening) o[a.id] = a.opening; else delete o[a.id]; });
  tryDef('room.add', { undo: true }, () => reject('No room on the raft for that.')); tryDef('recipe.save', { undo: true }, (s, a) => void (s.recipes[a.recipe.id] = a.recipe)); tryDef('recipe.remove', { undo: true }, (s, a) => void delete s.recipes[a.id]);
  tryDef('resident.wear', { undo: true }, (s, a) => { const o = (s.residents[a.resident].outfits[a.occasion] ??= {}); if (a.piece) o[a.layer] = a.piece; else delete o[a.layer]; }); tryDef('resident.occasion', { undo: true }, (s, a) => void (s.residents[a.resident].wearing = a.occasion)); tryDef('resident.hair', { undo: true }, (s, a) => { if (a.hair) s.residents[a.resident].hair = a.hair; if (a.beard !== undefined) s.residents[a.resident].beard = a.beard ?? undefined; });
}

/** The concept pictures' cast and numbers. */
export function conceptState(s: GameState, opts: { talk?: boolean }): GameState {
  s.clock.minute = 17 * 60; s.shells = 1240;
  for (const [id, flag] of [['noor', 'heart'], ['wren', 'waves']] as const) { const r = structuredClone(PEOPLE[id]); r.home = 'home'; r.spot = { ...s.residents.mara.spot }; if (flag === 'heart') r.bonds.x = { like: 1, love: 80, met: true }; else r.needs.company = 20; s.residents[id] = r; }
  s.houses.home.rooms['home.living'].floor = look('oak');
  s.residents.mara.outfits.everyday = { dress: { def: 'dress-tiered', look: look('sun', 'amber', 'walnut', 'blossom') }, shoes: { def: 'shoes-loafers', look: look('soot') } };
  if (opts.talk) s.residents.oda.outfits.everyday!.top!.look = look('plum');
  const sofa: PlacedItem = { id: 'sofa', def: 'sofa-three', look: look('mist', 'marigold', 'bark'), at: { kind: 'room', id: 'home.living' }, x: 2.5, z: 0.6, y: 0, rot: 0 };
  s.houses.home.items.sofa = sofa;
  s.storage.a = { def: 'armchair', look: look('coral', 'sun', 'bark') };
  return s;
}

/** Real furniture pictures through a small renderer; anything without a drawer falls back to the stand-in tile. */
export function fakeThumbs(art: ArtService) {
  let gl: THREE.WebGLRenderer | null = null; const cache = new Map<string, string>(), scene = new THREE.Scene();
  const snap = (o: THREE.Object3D): string => {
    if (!gl) { gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); gl.setSize(232, 172); gl.toneMapping = THREE.AgXToneMapping; gl.toneMappingExposure = 1.3; scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture; const l = new THREE.DirectionalLight('#fff0d8', 3); l.position.set(-3, 6, 5); scene.add(l); }
    scene.add(o); const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2, cam = new THREE.PerspectiveCamera(28, 232 / 172, 0.1, 50);
    cam.position.copy(c).add(new THREE.Vector3(0.5, 0.5, 1).normalize().multiplyScalar(r / Math.sin(0.244) * 0.92)); cam.lookAt(c); gl.render(scene, cam); scene.remove(o); return gl.domElement.toDataURL();
  };
  const no = () => Promise.reject(new Error('no picture'));
  return { item: async (def: string, l: Look) => { const k = def + JSON.stringify(l); if (!cache.has(k)) cache.set(k, snap(art.itemObject(def, l))); return cache.get(k)!; }, room: no, portrait: no, style: no };
}

const TALK: { text: string; choices: Choice[] }[] = [
  { text: 'You’ll have seen my flag, then. I didn’t put it up. It does that by itself, the nosy thing.', choices: [] },
  { text: 'Three steps to my own front door, so I’ve been sleeping at Finn’s. What would you do?', choices: [{ id: 'ramp', text: 'Build a ramp from the jetty', icon: 'hammer', tone: 'primary' }, { id: 'hoist', text: 'Fit a hoist by the door', icon: 'box', tone: 'warm' }, { id: 'move', text: 'Move my rooms down to the deck', icon: 'armchair' }] },
];
export function fakeServices(q: URLSearchParams): System {
  return { id: 'fakes', init(game: Game) {
    const subs = new Set<() => void>(), bump = () => subs.forEach((f) => f()), onChange = (f: () => void) => { subs.add(f); return () => void subs.delete(f); };
    let sel: Selection | null = q.get('sel') ? JSON.parse(q.get('sel')!) as Selection : null, line = q.get('screen') === 'talk' ? Number(q.get('line') ?? 1) : -1;
    const s = () => game.store.state, W = () => innerWidth, H = () => innerHeight, frac = (k: string, d: string) => (q.get(k) ?? d).split(',').map(Number);
    const build: BuildService = {
      selection: () => sel, select: (x) => { sel = x; bump(); }, selectionBox: () => { if (!sel || sel.kind === 'wall' || sel.kind === 'floor' || sel.kind === 'exterior') return null; const [x, y, w, h] = frac('box', '0.387,0.295,0.485,0.112'); return { x: x * W(), y: y * H(), w: w * W(), h: h * H() }; },
      dragFromTray: (w) => { console.log('dragged', JSON.stringify(w)); }, placeForMe: (w) => { console.log('placed', JSON.stringify(w)); return w.kind === 'item'; },
      dragLabel: () => (q.has('drag') ? { title: 'Bathroom block', text: 'Let go to drop it in', ok: true, x: W() * 0.707, y: H() * 0.467 } : null), rotate() {}, duplicate() {}, store: () => { sel = null; bump(); },
      designAccess: (house, kind) => { game.store.dispatch('access.set', { house, access: { id: 'way', kind, look: look('oak', 'white', 'pebble'), x: 6, z: 7, dir: 's', width: 1.2, rail: true, legs: [{ length: 4, turn: 0 }, { length: 2, turn: 1 }] } }); bump(); }, ramp: (a) => { console.log('ramp', a); },
      accessReport: () => (q.has('ok') ? { ok: true, text: 'Oda can roll straight in from the jetty.', slope: 1 / 13 } : { ok: false, text: 'A bit steep for a chair. Make it longer, or add a leg.', slope: 1 / 7 }), onChange,
    };
    const quest: QuestService = {
      offer() {}, begin() {}, pin() {},
      log: () => {
        const at = { kind: 'favour' as const, giver: 'finn', pinned: false, started: true };
        return {
          open: [{ ...at, id: 'a', title: 'Mind the gap', kind: 'project' as const, giver: 'oda', pinned: true, text: 'Find Oda a way up to the waiting room', series: { id: 'landing', title: 'The landing', part: 1, of: 3 } }, { ...at, id: 'b', title: 'The hideous scarf', text: 'Finn is on your deck, hiding something under his coat', started: false }],
          done: [{ ...at, id: 'c', title: 'Oda’s front step', kind: 'story' as const, giver: 'oda', answer: 'Fit a hoist', text: 'Pip never stops riding it.' }, { ...at, id: 'd', title: 'Forty-one things', giver: 'pip', answer: 'Open a museum', text: 'Pip comes to dust the museum.' }],
        };
      },
      pinned: () => ({ id: 'oda-step', title: 'Oda’s front step', task: 'Find a way up without stairs', progress: 0.33, dots: { done: 1, total: 3 } }),
      talk: () => (line < 0 ? null : { quest: 'oda-step', with: 'oda', line: { who: 'oda', text: TALK[line].text }, choices: TALK[line].choices, more: line < TALK.length - 1 }),
      follow: () => false, startTalk: () => { line = 0; bump(); return true; }, next: () => { line = line < TALK.length - 1 ? line + 1 : -1; bump(); }, choose: (id) => { console.log('chose', id); line = -1; bump(); }, onChange,
    };
    const handlers: GestureHandler[] = [], shot: CameraShot = { target: [0, 0, 0], yaw: 0, pitch: 0.6, distance: 30 };
    const hitAt = (x: number, y: number): Hit => { const point = new THREE.Vector3(), local = { x: 1, y: 0, z: 1 }; return x < W() / 3 ? { kind: 'item', house: 'home', id: 'sofa', point, local } : x < W() * 2 / 3 ? { kind: 'actor', id: 'ellis', point } : y < H() / 2 ? { kind: 'flag', house: 'home', point } : { kind: 'deck', house: 'home', point, local }; };
    const world = {
      rig: { shot, free: true, limits: {}, go: async (a: unknown) => { console.log('go', JSON.stringify(a)); }, frame: async (...a: unknown[]) => { console.log('frame', JSON.stringify(a)); }, setInsets: (i: unknown) => { console.log('insets', JSON.stringify(i)); } },
      focus: (...a: unknown[]) => { console.log('focus', JSON.stringify(a)); }, toWorld: (_h: string, x: number, y: number, z: number) => new THREE.Vector3(x, y, z), toScreen: () => { const [x, y] = frac('say', '0.87,0.68'); return { x: x * W(), y: y * H(), visible: true }; },
      addGestures: (h: GestureHandler) => { handlers.push(h); handlers.sort((a, b) => b.priority - a.priority); return () => void handlers.splice(handlers.indexOf(h), 1); }, house: () => undefined,
    } as unknown as WorldService;
    document.getElementById('view')!.addEventListener('click', (e) => { for (const h of handlers) if (h.tap?.({ x: e.clientX, y: e.clientY, fingers: 1, id: 1 }, hitAt(e.clientX, e.clientY))) break; });
    game.services.provide('build', build); game.services.provide('quests', quest); game.services.provide('world', world); game.services.provide('thumbs', fakeThumbs(game.services.get('art')));
    game.services.provide('sim', { path: () => null, canReach: () => ({ ok: false }), goTo: async () => false, use: async () => true, talk: async () => true, meet: async () => true, hold() {}, place() {}, saveSpots() {}, absent: () => null, flagOf: (h) => (h === 'home' ? 'sun' : 'waves'), flagReason: (h) => (h === 'home' ? 'Everyone is getting along.' : 'Oda can’t get up her own steps.') });
    game.services.provide('save', { list: async () => [{ id: 'a', name: 'The Kittiwake', day: 5, savedAt: Date.now() - 7e6 }, { id: 'b', name: 'Second try', day: 12, savedAt: Date.now() - 3e8 }], load: async () => structuredClone(s()) as GameState, save: async () => {}, remove: async () => {}, exportFile: async () => new Blob(['{}']), importFile: async () => structuredClone(s()) as GameState, active: 'a', lasting: true, open: async () => {}, startNew: async () => {}, keepCopy: async () => true, pickFile: async () => null });
    game.actors.set('mara', { id: 'mara', house: 'home', x: 0, y: 0, z: 0, heading: 0, anim: 'idle', using: null, doing: 'Wondering about shelves', speed: 0, held: null } as Actor);
  } };
}
export const bodyColour = (screen: string): string => ({ dress: '#8fb0b3', talk: '#d98a72', decorate: '#b98a5c' }[screen] ?? hexOf('#1b7f9e'));
