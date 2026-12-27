import { roomRect } from '@/build/layout';
import type { Id } from '@/core/types';
import { rng } from '@/core/util';
import { hexOf } from '@/data/palette';
import type { Mooring } from '@/life/contracts';
import { BERTHS, berthOrigin, berthRect, GANGWAY_W, WALKWAYS } from '@/world/berths';
import { state } from '../ctx';

/** What the chart shows, in world metres. */
export const CHART = { x0: -91, z0: -79, x1: 26, z1: 19 };
/** Pixels to a metre, and where the world's middle falls on the screen, between the edges that nothing covers. */
export interface Fit { k: number; x: number; y: number; from: number; to: number }

const r = rng(41), near = (x: number, z: number) => WALKWAYS.some((w) => x > w.x0 - 21 && x < w.x1 + 21 && z > w.z0 - 19 && z < w.z1 + 12);
/** Wavelets and soundings, only where nobody will ever moor. */
const sea = Array.from({ length: 420 }, () => ({ x: -190 + r() * 320, z: -140 + r() * 230, deep: 3 + Math.floor(r() * 8), kind: r() })).filter((p) => !near(p.x, p.z));
/** The water between the fingers is as shallow as the water beside them. */
const BAY = { id: 'bay', x0: -60, z0: -51, x1: 0, z1: 0 };
const box = (q: { x0: number; z0: number; x1: number; z1: number }) => ({ x: q.x0, y: q.z0, width: q.x1 - q.x0, height: q.z1 - q.z0 });

/** The whole harbour as somebody with good pencils would draw it. Decoration only: the pins over it do the talking. */
export function Chart({ fit, spots, at }: { fit: Fit; spots: Mooring[]; at: Id }) {
  const s = state.value;
  return <svg class="hb-chart" aria-hidden="true"><defs>
    <pattern id="hb-planks" width="1.1" height="1.1" patternUnits="userSpaceOnUse"><path d="M0 .55h1.1" stroke="#a87443" stroke-width=".12" /></pattern><pattern id="hb-planks2" width="1.1" height="1.1" patternUnits="userSpaceOnUse"><path d="M.55 0v1.1" stroke="#a87443" stroke-width=".12" /></pattern>
  </defs><g transform={`translate(${fit.x} ${fit.y}) scale(${fit.k})`}>
    {[[92, '#c1dfdf'], [68, '#cfe7e4'], [44, '#deefe9']].map(([w, c]) => <g key={w} fill={c as string} stroke={c as string} stroke-width={w} stroke-linejoin="round">{[...WALKWAYS, BAY].map((q) => <rect key={q.id} {...box(q)} />)}</g>)}
    <g fill="none" stroke="#7fb3b8" stroke-width=".32" stroke-linecap="round">{sea.filter((p) => p.kind < 0.62).map((p, i) => <path key={i} d={`M${p.x} ${p.z}q.9-1 1.8 0t1.8 0`} />)}</g>
    <g class="hb-deep">{sea.filter((p) => p.kind > 0.9).map((p, i) => <text key={i} x={p.x} y={p.z}>{p.deep}</text>)}</g>
    <g stroke="#7a4f2c" stroke-width=".36" stroke-linejoin="round">{WALKWAYS.map((w) => <g key={w.id}><rect {...box(w)} rx=".4" fill="#e8c795" /><rect {...box(w)} rx=".4" fill={`url(#hb-planks${w.id === 'quay' ? '2' : ''})`} /></g>)}</g>
    {spots.map((m) => {
      const b = BERTHS[m.id], h = m.house ? s.houses[m.house] : null;
      if (!b) return null;
      if (!h) {
        const q = berthRect(b, b.site ? { w: 9, d: 8 } : s.houses[s.player.house]?.raft ?? { w: 11, d: 11 });
        return <g key={m.id} class={`hb-water ${m.state} ${b.site ? 'site' : ''} ${at === m.id ? 'on' : ''}`}><rect {...box(q)} rx="1.2" />
          {b.site && [0.14, 0.5, 0.86].flatMap((u) => [0.16, 0.84].map((v) => <circle key={`${u}${v}`} cx={q.x0 + (q.x1 - q.x0) * u} cy={q.z0 + (q.z1 - q.z0) * v} r=".42" />))}</g>;
      }
      const o = berthOrigin(b, h.raft), x = h.exterior, roof = hexOf(x.roofLook.c[0]), sideways = b.edge !== 's', gx = Math.min(b.x, b.jetty.x), gz = Math.min(b.z, b.jetty.z);
      const rooms = Object.values(h.rooms).filter((q) => q.level === 0).map(roomRect);
      return <g key={m.id} class="hb-raft">
        <rect x={sideways ? gx : b.x - GANGWAY_W / 2} y={sideways ? b.z - GANGWAY_W / 2 : gz} width={sideways ? Math.abs(b.x - b.jetty.x) : GANGWAY_W} height={sideways ? GANGWAY_W : Math.abs(b.z - b.jetty.z)} fill="#b98d62" stroke="#7a4f2c" stroke-width=".25" />
        <g transform={`translate(${o.x} ${o.z}) rotate(${(-o.rot * 180) / Math.PI})`}>
          {at === m.id && <rect x="-1.5" y="-1.5" width={h.raft.w + 3} height={h.raft.d + 3} rx="1.9" fill="none" stroke="#e2613f" stroke-width=".9" />}
          <rect x=".5" y=".9" width={h.raft.w} height={h.raft.d} rx=".7" fill="#0d2c3a30" /><rect width={h.raft.w} height={h.raft.d} rx=".7" fill={hexOf(x.hullLook.c[0])} /><rect x=".45" y=".45" width={h.raft.w - 0.9} height={h.raft.d - 0.9} rx=".4" fill={hexOf(x.deckLook.c[0])} />
          {/* Eaves first, then roofs over them, so rooms side by side read as one roof. */}
          <g fill="#fff" stroke="#fff" stroke-width=".7" stroke-linejoin="round">{rooms.map((q, i) => <rect key={i} x={q.x} y={q.z} width={q.w} height={q.d} />)}</g>
          <g fill={roof} stroke={roof} stroke-width=".12">{rooms.map((q, i) => <rect key={i} x={q.x} y={q.z} width={q.w} height={q.d} />)}</g>
          <g stroke="#0000001f" stroke-width=".22">{rooms.map((q, i) => (q.w >= q.d ? <path key={i} d={`M${q.x} ${q.z + q.d / 2}h${q.w}`} /> : <path key={i} d={`M${q.x + q.w / 2} ${q.z}v${q.d}`} />))}</g>
        </g>
      </g>;
    })}
    <g transform="translate(-41 7)" class="hb-rose"><circle r="7" /><circle r="5.7" /><path d="M0-9.4 1.5-1.5 9.4 0 1.5 1.5 0 9.4-1.5 1.5-9.4 0-1.5-1.5z" fill="#fff" /><path d="M0-9.4V0L1.5-1.5zM9.4 0H0l1.5 1.5zM0 9.4V0l-1.5 1.5zM-9.4 0H0l-1.5-1.5z" fill="#17545c" stroke="none" /><text y="-11">N</text></g>
    <g class="hb-names"><text x="-25" y="-53.1">The quay</text><text transform="translate(-66.3 -19) rotate(-90)" y="-.1">The quiet finger</text><text transform="translate(2.2 9) rotate(-90)" y="-.1">Long jetty</text></g>
  </g></svg>;
}
