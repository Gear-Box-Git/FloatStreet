/** Makes people on another thread. Only what bodies, hair and clothes need is loaded here. */
import type { Resident } from '@/core/types';
import { buildPerson } from './geom/person';
import { simplify } from './geom/simple';
import { buffers, pack, type Packed } from './pack';

import.meta.glob(['../content/clothing/*.ts', '../content/people/hair.ts', '../content/people/aids.ts'], { eager: true });

export interface Order { key: string; who: Resident }
export interface Made { key: string; parts?: { key: string; geometry: Packed }[]; simple?: Packed }

self.onmessage = (e: MessageEvent<Order>) => {
  const { key, who } = e.data, send = self.postMessage as (m: Made, give?: ArrayBufferLike[]) => void;
  try {
    const b = buildPerson(who), parts = b.parts.map((p) => ({ key: p.key, geometry: pack(p.geometry) })), simple = pack(simplify(b.parts, b.m.chin[1]));
    send({ key, parts, simple }, [...parts, { geometry: simple }].flatMap((p) => buffers(p.geometry)));
  } catch { send({ key }); }
};
