import { Group, HemisphereLight, Mesh, MeshStandardMaterial, NeutralToneMapping, PlaneGeometry } from 'three';
import { addLabView } from '@/app/labViews';
import { newGame } from '@/app/newGame';
import { roomToHouse } from '@/build/layout';
import type { Surface } from './contracts';
import { bakeSurfaces } from './materials';
import { items, prints, rooms } from '@/data/defs';
import { look } from '@/data/palette';
import { createThumbs } from '@/world/thumbs';
import { roomSet } from '@/world/thumbs/scenes';

/** /lab.html?rooms=living,kitchen: finished rooms in a row. */
addLabView('rooms', (into, q, { art, scene, renderer }) => {
  daylight(scene, renderer);
  let x = 0;
  for (const id of q.get('rooms')!.split(',')) { const o = roomSet(art, id); o.position.x = x; x += rooms.get(id).w + 0.6; into.add(o); }
});
/** /lab.html?raft=home: a whole raft of furnished rooms at the game's camera angle, without the world's help. */
addLabView('raft', (into, q, { art, scene, renderer }) => {
  daylight(scene, renderer);
  const h = newGame().houses[q.get('raft') || 'home'], all = Object.values(h.items), deck = art.kit(h.exterior.deckLook) as ReturnType<typeof art.kit>;
  deck.box([h.raft.w, 0.2, h.raft.d], [h.raft.w / 2, -0.42, h.raft.d / 2], { surface: 'plank', colour: 0, round: 0.01 });
  into.add(art.toObject(deck.finish().parts));
  for (const room of Object.values(h.rooms)) { const o = roomSet(art, room.def, { room, items: all.filter((i) => i.at.kind === 'room' && i.at.id === room.id) }, room.z > 2 ? ['n', 's', 'e'] : room.x > 2 ? ['s', 'w'] : ['s', 'e']), p = roomToHouse(room, 0, 0); o.position.set(p.x, 0, p.z); into.add(o); }
  for (const it of all) if (it.at.kind === 'deck') { const o = art.itemObject(it.def, it.look); o.position.set(it.x, -0.32, it.z); o.rotation.y = it.rot; into.add(o); }
});
function daylight(scene: import('three').Scene, renderer: import('three').WebGLRenderer): void { renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 0.92; scene.environmentIntensity = 0.4; scene.add(new HemisphereLight('#cfe6f7', '#c9b79f', 0.55)); }

/** /lab.html?surfaces: every surface on a wall and a floor panel. */
addLabView('surfaces', (into, q, { art, scene, renderer }) => {
  daylight(scene, renderer);
  const list: [Surface, string][] = [['plank', 'oak'], ['wood', 'oak'], ['brick', 'coral'], ['brick', 'sage'], ['tile', 'white'], ['tile', 'tide'], ['siding', 'salmon'], ['shingle', 'navy'], ['fabric', 'mist'], ['paint', 'cream'], ['leaf', 'fern'], ['metal', 'chalk'], ['chrome', 'chalk'], ['ceramic', 'red']];
  const only = q.get('surfaces'), g = new Group();
  list.filter(([s]) => !only || only.split(',').includes(s)).forEach(([s, c], i) => {
    const k = art.kit(look(c)); k.box([1.9, 1.5, 0.06], [0, 0.75, -0.95], { surface: s, colour: 0, round: 0.003 }).box([1.9, 0.06, 1.9], [0, 0.03, 0], { surface: s, colour: 0, round: 0.003 }).sphere(0.25, [0, 0.31, 0.2], { surface: s, colour: 0 });
    const o = art.toObject(k.finish().parts); o.position.set((i % 5) * 2.1, 0, Math.floor(i / 5) * 3); g.add(o);
  });
  into.add(g);
});

const show = (label: string, src: string, size: number) => { const f = document.createElement('figure'); f.style.cssText = `margin:0;width:${size}px;background:#e2eeee;border-radius:14px;overflow:hidden;font:600 11px sans-serif;text-align:center;color:#1d3439;padding-bottom:4px`; const i = new Image(); i.src = src; i.style.cssText = `width:${size}px;height:auto;display:block`; f.append(i, label); return f; };
/** /lab.html?sheet=items|rooms|prints|styles: tiles as the interface will see them. */
addLabView('sheet', async (into, q, { art }) => {
  const t0 = performance.now(); bakeSurfaces(); console.log('textures baked in', Math.round(performance.now() - t0), 'ms');
  const thumbs = createThumbs(art, () => undefined), page = document.createElement('div'), what = q.get('sheet'), size = Number(q.get('px') ?? 150);
  page.style.cssText = 'position:fixed;inset:0;background:#f7faf9;display:flex;flex-wrap:wrap;gap:8px;padding:8px;align-content:flex-start;overflow:hidden'; document.body.append(page);
  const jobs: [string, Promise<string>][] = what === 'rooms' ? rooms.all().map((r) => [r.name, thumbs.room(r.id)])
    : what === 'prints' ? prints.all().map((p, i) => { const c = [['sun', 'amber'], ['mist', 'white'], ['cream', 'coral'], ['tide', 'mint'], ['navy', 'sky'], ['blush', 'wine']][i % 6]; return [p.name, thumbs.style('print', p.id, look(c[0], c[1]))]; })
    : what === 'styles' ? (['roof:roof-gable', 'roof:roof-hip', 'roof:roof-barrel', 'roof:roof-flat', 'porch:porch-lean', 'siding:siding-board', 'wall:brick', 'wall:paint', 'floor:plank', 'floor:tile', 'railing:rail-cable', 'hull:hull', 'flag:flag', 'access:ramp', 'access:steps', 'access:hoist', 'window:win-sash', 'door:door-panel'].map((s) => { const [k, d] = s.split(':'); return [d, thumbs.style(k, d, k === 'hull' ? look('navy', 'white', 'soot') : k === 'flag' ? look('sun', 'red', 'white') : k === 'access' ? look('oak', 'white', 'ink') : k === 'railing' ? look('white', 'oak', 'pebble') : k === 'door' ? look('orange', 'white', 'sun') : look(k === 'floor' ? 'oak' : 'navy', 'white'))]; }) as [string, Promise<string>][])
    : items.all().filter((d) => !q.has('of') || q.get('of')!.split(',').includes(d.id)).map((d) => [d.name, thumbs.item(d.id, d.look)]);
  for (const [name, p] of jobs) page.append(show(name, await p, size));
  console.log(jobs.length, 'pictures in', Math.round(performance.now() - t0), 'ms'); await new Promise((r) => setTimeout(r, 200));
  into.add(new Mesh(new PlaneGeometry(1, 1), new MeshStandardMaterial()));
});
/** /lab.html?cloth=sofa-three: one piece in every print. */
addLabView('cloth', (into, q, { art, scene, renderer }) => {
  daylight(scene, renderer);
  const id = q.get('cloth') || 'sofa-three', def = items.get(id);
  prints.all().forEach((p, i) => { const o = art.itemObject(id, { ...def.look, c: [['mist', 'coral', 'marigold', 'cream'][i % 4], ['white', 'cream', 'amber', 'tide'][i % 4], def.look.c[2]] as [string, string, string], print: p.id }); o.position.set((i % 6) * (def.size.w + 0.3), 0, Math.floor(i / 6) * (def.size.d + 0.6)); into.add(o); });
});
