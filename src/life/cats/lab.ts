import { addLabView } from '@/app/labViews';
import { look } from '@/data/palette';
import { coats } from '@/data/defs';
import '@/content/cats/coats';
import { CAT_ANIMS, type CatAnim } from './pose';
import { CatView } from './view';

/**
 * ?cat=coat-grey&pose=sit&t=2       one cat, or several of either, by commas. pose=all, cat=all
 * &gap=0.6 &cols=4 &turn=30 &collar=coral &speed=0.55 (walks on the spot) &simple &side=-1 &hello &slim
 */
addLabView('cat', (into, q, env) => {
  env.renderer.toneMappingExposure = 0.95;
  const list = <T extends string>(k: string, all: readonly T[], d: T) => (q.get(k) === 'all' ? [...all] : (q.get(k) || d).split(',') as T[]);
  const fur = list('cat', coats.all().map((c) => c.id), 'coat-grey'), poses = list<CatAnim>('pose', CAT_ANIMS, 'sit'), n = Math.max(fur.length, poses.length), cols = Number(q.get('cols') ?? Math.min(n, 5)), gap = Number(q.get('gap') ?? 0.62), speed = Number(q.get('speed') ?? 0);
  const cats = Array.from({ length: n }, (_, i) => {
    const pose = poses[i % poses.length], v = new CatView(`lab${i}`, fur[i % fur.length], q.has('collar') ? look(q.get('collar') || 'coral', 'sun') : null);
    v.root.position.set(((i % cols) - (Math.min(n, cols) - 1) / 2) * gap, 0, -Math.floor(i / cols) * gap * 1.15); v.root.rotation.y = Number(q.get('turn') ?? 25) * Math.PI / 180;
    v.setSide(Number(q.get('side') ?? 1) as 1 | -1); v.play(pose, 0); v.setPart(Number(q.get('part') ?? 0.5)); v.setSpeed(speed || (pose === 'trot' ? 1.3 : 0.55)); v.setManner(q.has('hello'), q.has('slim')); if (q.has('simple')) v.setDetail(1);
    into.add(v.root); return { v, pose, z: v.root.position.z, x: v.root.position.x };
  });
  let t = 0;
  return (dt) => { t += dt; for (const c of cats) { if (c.pose === 'walk' || c.pose === 'trot') { const s = speed || (c.pose === 'trot' ? 1.3 : 0.55), h = c.v.root.rotation.y; c.v.root.position.x += Math.sin(h) * s * dt; c.v.root.position.z += Math.cos(h) * s * dt; } c.v.update(dt); } };
});
