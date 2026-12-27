/**
 * Where things stand on the quay and jetty for people who work there: used by the jobs, and by the
 * scenery that puts a hut, nets and tubs in the same places. World metres; `face` 0 looks towards the camera.
 */
type Spot = { x: number; z: number; face: number; anim?: string; doing?: string };
const LAMP = Math.PI / 2;
export const HUT = { x: 14, z: -55.4 }, NETS = { x: -17.4, z: -55.3 }, BAND = { x: -3.6, z: -55.4 };
export const TUBS: [number, number][] = [[0.36, 15.2], [5.6, -51.75], [-4.4, -51.75], [-13.4, -51.75]];
export const SITES: Record<'lamps' | 'nets' | 'hut' | 'band' | 'tubs', Spot[]> = {
  // From the far end of the jetty back towards the quay, ending under the last one.
  lamps: [14.2, 3.33, -7.53, -18.4, -29.27, -40.13].map((z, i) => ({ x: 1.95, z, face: LAMP, anim: i % 2 ? 'point' : 'work-hands' })),
  nets: [{ x: NETS.x - 0.3, z: NETS.z + 1.05, face: Math.PI, anim: 'work-hands' }, { x: NETS.x + 0.9, z: NETS.z + 1.0, face: Math.PI + 0.3, anim: 'knit' }],
  hut: [{ x: HUT.x - 0.35, z: HUT.z + 0.1, face: 0, anim: 'work-hands' }, { x: HUT.x + 0.4, z: HUT.z + 0.1, face: 0, anim: 'talk', doing: 'Hearing both sides of it' }, { x: HUT.x, z: HUT.z + 0.1, face: 0, anim: 'drink', doing: 'Testing the tea. Somebody must' }],
  band: [{ x: BAND.x, z: BAND.z + 0.9, face: 0, anim: 'tune' }],
  tubs: [{ x: TUBS[0][0] + 0.55, z: TUBS[0][1] - 0.35, face: -1.0, anim: 'garden' }, ...TUBS.slice(1).map(([x, z]) => ({ x, z: z - 0.85, face: 0, anim: 'garden' }))],
};
