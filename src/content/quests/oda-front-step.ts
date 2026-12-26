import { navOf } from '@/sim/nav';
import type { Game } from '@/core/game';
import type { Access, GameState, House } from '@/core/types';
import { look } from '@/data/palette';
import { quests, scenes, type Effect, type GoalStatus } from '@/quests/contracts';
import { answerOf, colourWord, openTool, setFacts, setVars, thank, varsOf } from '@/quests/goals';

const ID = 'oda-front-step', HOUSE = 'oda-house', WHEELS = { wheels: true };
type Way = 'ramp' | 'hoist' | 'move';
const oda = (s: Readonly<GameState>): House => s.houses[HOUSE];
const goingUp = (h: House): Access | undefined => {
  const good = navOf(h).ways.filter((w) => w.room && w.kind !== 'steps').map((w) => h.access[w.id]);
  return good.find((a) => a.kind === 'ramp') ?? good[0];
};
/** What the player really built, which may not be what they said they would. */
export const wayUp = (h: House): Way => {
  if (!Object.values(h.rooms).some((r) => r.raised && r.level === 0)) return 'move';
  return goingUp(h)?.kind === 'hoist' ? 'hoist' : 'ramp';
};
/** Every downstairs room has to be somewhere Oda can roll to by herself. */
export function odaCanGetHome(game: Game): GoalStatus {
  const h = oda(game.store.state), sim = game.services.find('sim'), rooms = Object.values(h.rooms).filter((r) => r.level === 0).map((r) => r.id);
  if (!rooms.length) return { done: false, progress: 0, hint: 'Oda will need at least one room.' };
  const reach = rooms.map((r) => (sim ? sim.canReach(h, r, WHEELS) : navOf(h).canReach(r, true))), ok = reach.filter((r) => r.ok).length;
  // Half a hoist left over from the last idea is beside the point once the plan is to do without.
  const up = Object.values(h.rooms).filter((r) => r.raised && r.level === 0).length;
  if (ok < rooms.length && up && answerOf(game.store.state, ID) === 'move') return { done: false, progress: (1 - up / rooms.length) * 0.8, hint: `${up === 1 ? 'One room is' : `${up === 2 ? 'Two' : up} rooms are`} still up on the steps.` };
  return ok === rooms.length ? { done: true, progress: 1 } : { done: false, progress: ok / rooms.length * 0.8, hint: reach.find((r) => !r.ok)?.why };
}
const WOOD = new Set(['oak', 'brown', 'walnut', 'sandy', 'amber', 'grey', 'white', '']);
/** Things about the design that Oda has opinions on. */
function describe(h: House): Record<string, string | number | boolean> {
  const way = wayUp(h), a = goingUp(h), nav = navOf(h), w = nav.ways.find((q) => q.id === a?.id);
  const colour = way === 'move' ? colourWord(Object.values(h.rooms)[0].wall.c[0]) : a ? colourWord(a.look.c[0]) : '';
  const landings = w?.pieces.filter((p) => p.kind === 'landing').length ?? 0;
  return { way, colour, painted: !WOOD.has(colour) || !!a?.look.print, gentle: way === 'ramp' && (w?.slope ?? 1) <= 1 / 11, turns: landings, rail: !!a?.rail, wide: (a?.width ?? 0) >= 1.25 };
}
/** Settle on the answer that was built, and note the design for later. */
const takeStock: Effect = {
  do: 'run', fn: (game) => {
    const d = describe(oda(game.store.state));
    game.store.dispatch('quest.answer', { quest: ID, answer: String(d.way) });
    setVars(game, ID, d);
  },
};
const v = (s: Readonly<GameState>) => varsOf(s, ID);
const start = (task: Way): Effect[] => [{ do: 'lend', house: HOUSE, on: true }, { do: 'step', step: 'build' }, { do: 'set', key: 'task', value: task }, openTool];

quests.add({
  id: ID, title: 'Oda’s front step', kind: 'story', giver: 'oda', order: 0,
  summary: 'Oda’s flag has been showing waves',
  when: (s) => !!s.houses[HOUSE] && !!s.residents.oda,
  answers: [
    { id: 'ramp', label: 'Build a ramp', designed: true, legacy: 'Neighbours wheel cakes up it.' },
    { id: 'hoist', label: 'Fit a hoist', designed: true, legacy: 'Pip never stops riding it.' },
    { id: 'move', label: 'Bring the rooms down', designed: true, legacy: 'Oda tells stories on her deck at tea time.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Oda what is wrong', talk: { with: 'oda', start: 'hello' }, marker: () => ({ house: HOUSE, resident: 'oda' }) },
    {
      id: 'build', phase: 1, talk: { with: 'oda', start: 'again' },
      task: (s) => ({ ramp: 'Build a ramp Oda can roll up', hoist: 'Fit a hoist by Oda’s front door', move: 'Bring Oda’s rooms down to the deck' })[(answerOf(s, ID) ?? 'ramp') as Way] ?? 'Find a way up without stairs',
      tool: (s) => ({ mode: 'build', args: { house: HOUSE, task: answerOf(s, ID) ?? 'ramp' } }),
      goal: odaCanGetHome,
      then: [takeStock, { do: 'set', key: 'seen.oda-goes-in', value: false }, { do: 'step', step: 'try' }, { do: 'scene', scene: 'oda-goes-in' }],
      marker: () => ({ house: HOUSE }),
    },
    {
      id: 'try', phase: 1, task: 'Stand by while Oda tries it',
      goal: (game) => ({ done: v(game.store.state)['seen.oda-goes-in'] === true }),
      // If the way up was taken away again in the meantime, it is back to the drawing board.
      then: [{ do: 'step', step: 'home' }, { do: 'run', fn: (game) => { if (!odaCanGetHome(game).done) game.store.dispatch('quest.apply', { quest: ID, key: 'again', effects: [{ do: 'step', step: 'build' }] }); } }],
      marker: () => ({ house: HOUSE, resident: 'oda' }),
    },
    { id: 'home', phase: 2, task: 'Talk to Oda, at home', talk: { with: 'oda', start: 'end', auto: true }, marker: () => ({ house: HOUSE, resident: 'oda' }) },
  ],
  talk: [
    {
      id: 'hello', lines: [
        { who: 'player', text: 'Your flag’s been showing waves, Oda. Is everything all right?' },
        { who: 'oda', text: 'That flag is a gossip. I’m perfectly all right. I’m just outside.' },
        { who: 'oda', text: 'Three steps to my own front door, so I’ve been sleeping at Finn’s. What would you do?', anim: 'talk-big' },
      ],
      choices: [
        { id: 'ramp', text: 'Build a ramp from the jetty', icon: 'hammer', tone: 'primary', answer: 'ramp', to: 'ramp' },
        { id: 'hoist', text: 'Fit a hoist by the door', icon: 'hoist', tone: 'warm', answer: 'hoist', to: 'hoist' },
        { id: 'move', text: 'Move your rooms down to the deck', icon: 'armchair', tone: 'plain', answer: 'move', to: 'move' },
      ],
    },
    {
      id: 'ramp', effects: start('ramp'), lines: [
        { who: 'oda', text: 'A ramp. Long and lazy, mind. I’m not a delivery of coal.' },
        { who: 'oda', text: 'Ten along for every one up, or I’ll be doing it at a run. You draw it. I’ll supervise.', mood: 'happy' },
      ],
    },
    {
      id: 'hoist', effects: start('hoist'), lines: [
        { who: 'oda', text: 'A hoist. Up I go, like a piano.', mood: 'happy' },
        { who: 'oda', text: 'Snug against the door, please, with room to roll off. And if I’m to be winched, I’ll be winched in a good colour.' },
      ],
    },
    {
      id: 'move', effects: start('move'), lines: [
        { who: 'oda', text: 'Bring the house down to me? Well. I’ve waited years for somebody to say that.', mood: 'surprised' },
        { who: 'oda', text: 'It can all come as it is. Mind the shelf with the owls. They’ve been through enough.' },
      ],
    },
    {
      id: 'again', lines: [{ who: 'oda', text: 'How’s it coming along? I’m not hovering. That’s rather the trouble, I can’t.' }],
      choices: [
        { id: 'on', text: 'Nearly there. Back to it', icon: 'hammer', tone: 'primary', effects: [openTool] },
        { id: 'change', text: 'I’ve had a different idea', icon: 'undo', tone: 'warm', to: 'change' },
        { id: 'finn', text: 'How is it at Finn’s?', icon: 'chat', tone: 'plain', to: 'finn' },
      ],
    },
    {
      id: 'change', lines: [{ who: 'oda', text: 'The best ones come second. Go on, then. What is it now?' }],
      choices: [
        { id: 'ramp', text: 'Build a ramp', icon: 'ramp', tone: 'primary', answer: 'ramp', effects: start('ramp') },
        { id: 'hoist', text: 'Fit a hoist', icon: 'hoist', tone: 'warm', answer: 'hoist', effects: start('hoist') },
        { id: 'move', text: 'Bring the rooms down', icon: 'armchair', tone: 'plain', answer: 'move', effects: start('move') },
      ],
    },
    {
      id: 'finn', to: 'again', lines: [
        { who: 'oda', text: 'He’s given me his second-best bunk, under his best net. He means well.' },
        { who: 'oda', text: 'But he talks in his sleep, {me}. He talks about haddock.', mood: 'tired' },
      ],
    },
    { id: 'end', lines: [], go: (s) => `end-${v(s).way ?? answerOf(s, ID) ?? 'ramp'}` },

    { id: 'end-ramp', lines: [{ who: 'oda', text: 'Well. Up I went, and nobody had to say “one, two, three, lift”.', mood: 'happy' }], go: (s) => (v(s).gentle ? 'ramp-gentle' : Number(v(s).turns) > 0 ? 'ramp-turn' : 'ramp-straight') },
    { id: 'ramp-gentle', lines: [{ who: 'oda', text: 'And so gentle. I could do that with a full cup of tea. I intend to.' }], go: rampRail },
    { id: 'ramp-turn', lines: [{ who: 'oda', text: 'I like the corner. I can stop on it and disapprove of things.' }], go: rampRail },
    { id: 'ramp-straight', lines: [{ who: 'oda', text: 'Straight up, no nonsense. If it were a sentence I’d have written it.' }], go: rampRail },
    { id: 'ramp-rail', lines: [{ who: 'oda', text: 'A rail, too. You were thinking about the way down. Most people only think about up.' }], go: rampColour },
    { id: 'ramp-norail', lines: [{ who: 'oda', text: 'No rail, I notice. You trust my steering. People had stopped doing that.' }], go: rampColour },
    { id: 'ramp-colour', to: 'ramp-last', lines: [{ who: 'oda', text: 'And that {colour}. They’ll see it from the ferry. Good.', mood: 'happy' }] },
    { id: 'ramp-plain', to: 'ramp-last', lines: [{ who: 'oda', text: 'Plain boards. They’ll go silver in a year or two. It suits some of us.' }] },
    { id: 'ramp-last', to: 'bye', lines: [{ who: 'oda', text: 'Noor wants to know if her cake trolley fits. I said there’s one way to find out, and to bring a big one.' }] },

    { id: 'end-hoist', lines: [{ who: 'oda', text: 'I pressed the button and the whole harbour went down a bit. Marvellous.', mood: 'happy' }], go: (s) => (v(s).painted ? 'hoist-colour' : 'hoist-plain') },
    { id: 'hoist-colour', lines: [{ who: 'oda', text: 'In {colour}, no less. I feel like something being launched.' }], go: hoistRoom },
    { id: 'hoist-plain', lines: [{ who: 'oda', text: 'It has no airs about it. It goes up. It comes down. I’ve known worse husbands.' }], go: hoistRoom },
    { id: 'hoist-wide', to: 'hoist-last', lines: [{ who: 'oda', text: 'And room for two on it. I hadn’t planned on company, but I can be talked round.' }] },
    { id: 'hoist-last', to: 'bye', lines: [{ who: 'oda', text: 'Pip has asked for a go. Pip has, in fact, asked for eleven goes.' }] },

    { id: 'end-move', lines: [{ who: 'oda', text: 'I rolled straight in. I didn’t even stop talking.', mood: 'happy' }], go: (s) => (v(s).painted ? 'move-colour' : 'move-plain') },
    { id: 'move-colour', to: 'move-last', lines: [{ who: 'oda', text: 'Same rooms, same {colour} walls, but now the heron and I are eye to eye. He blinked first.' }] },
    { id: 'move-plain', to: 'move-last', lines: [{ who: 'oda', text: 'Same rooms, same owls, but now the heron and I are eye to eye. He blinked first.' }] },
    { id: 'move-last', to: 'bye', lines: [{ who: 'oda', text: 'With the door down here, anybody can come. I’ll tell a story at tea time. Bring a cushion.' }] },

    {
      id: 'bye', effects: [{ do: 'run', fn: keepInMind }, thank(ID, 'oda', 14)], lines: [
        { who: 'oda', text: 'I’m not good at thank you, so here’s a roof instead. I drew it in 1981 and never had the nerve.' },
        { who: 'oda', text: 'And if you ever have opinions about my walls, come in and have them. The door’s open. I can reach it now.' },
        { who: 'player', text: 'Welcome home, Oda.', mood: 'happy' },
      ],
    },
  ],
  rewards: [
    { do: 'shells', amount: 180 }, { do: 'unlock', key: 'roof:roof-barrel' }, { do: 'unlock', key: 'print:waves' }, { do: 'unlock', key: 'paint:lagoon' },
    { do: 'recipe', id: 'gift.oda', name: 'Oda’s front door', maker: 'Oda', look: look('lagoon', 'white', 'sun', 'waves') },
  ],
  rewardText: 'Oda’s round roof, her Low tide print and a tin of front-door blue. 180 shells.',
  after: { title: 'Somewhere to call home', task: 'Try a new colour, or move a room about. Oda’s door is open too.' },
});

function rampRail(s: Readonly<GameState>): string { return v(s).rail ? 'ramp-rail' : 'ramp-norail'; }
function rampColour(s: Readonly<GameState>): string { return v(s).painted ? 'ramp-colour' : 'ramp-plain'; }
function hoistRoom(s: Readonly<GameState>): string { return v(s).wide ? 'hoist-wide' : 'hoist-last'; }
/** The part that lasts. Street life reads these for years. */
function keepInMind(game: Game): void {
  const d = v(game.store.state);
  // A night in her own bed, taken as read.
  game.store.dispatch('sim.write', { apply: (s) => { const n = s.residents.oda?.needs; if (n) for (const k of ['rest', 'company', 'purpose'] as const) n[k] = Math.max(n[k], 72); } });
  setFacts(game, ID, { 'oda.fix': String(d.way ?? 'ramp'), 'oda.home': true, 'oda.colour': String(d.colour ?? '') });
}

/** Somewhere just inside the kitchen, or whichever room is there. */
const inside = (h: House) => {
  const nav = navOf(h), floors = nav.layout.floors.filter((f) => f.level === 0), f = floors.find((q) => h.rooms[q.room].def.startsWith('kitchen')) ?? floors[0], land = nav.landing(true);
  return f && land ? nav.nearest({ x: f.x + f.w * 0.62, z: f.z + f.d * 0.55, y: f.y }, true, 3, nav.areaOf(land, true), (x, z) => nav.roomAt(x, z) === f.room) : null;
};
const SAID: Record<Way, [string, string]> = {
  ramp: ['Right. Stand back. Or don’t, I’m very good at this.', 'And there’s my kettle. Hello, kettle.'],
  hoist: ['Going up. Ladies’ hats, haberdashery, home.', 'And there’s my kettle. Hello, kettle.'],
  move: ['No run-up needed, then.', 'Well, look at that. In I came.'],
};
scenes.add({
  id: 'oda-goes-in',
  async play({ game, wait, says }) {
    const sim = game.services.get('sim'), me = game.store.state.player.active, now = () => oda(game.store.state), way = (String(v(game.store.state).way ?? 'ramp')) as Way;
    for (const id of ['oda', me]) sim.hold(id, 'scene');
    showHouse(game);
    const land = navOf(now()).landing(true), goal = inside(now());
    if (!goal || !land) return;
    // She starts from the deck, wherever she was, so there is something to see.
    const a = game.actors.get('oda');
    // A new ramp can also fence her in.
    if (a?.house !== HOUSE || navOf(now()).roomAt(a.x, a.z) || !sim.path(now(), a, goal, WHEELS)) sim.place('oda', HOUSE, land, Math.PI);
    const by = navOf(now()).nearest({ x: land.x - 0.6, z: land.z - 1.8, y: 0 }, false, 1.6, 0, (x, z) => Math.hypot(x - land.x, z - land.z) > 1.4) ?? navOf(now()).nearest({ x: land.x - 1.2, z: land.z + 0.2, y: 0 }, false, 3, 0, (x, z) => Math.hypot(x - land.x, z - land.z) > 1);
    const act = game.actors.get(me);
    // The same ramp may stand between whoever drew it and the door.
    if (by && (act?.house !== HOUSE || !sim.path(now(), act, goal, { wheels: false }))) sim.place(me, HOUSE, by, -Math.PI / 2);
    says('oda', SAID[way]?.[0] ?? SAID.ramp[0]);
    await wait(2.2);
    follow(game, 'oda');
    const there = await sim.goTo('oda', HOUSE, goal);
    if (!there) return;
    says('oda', SAID[way]?.[1] ?? SAID.ramp[1], 'happy');
    const o = game.actors.get('oda');
    if (o) o.anim = 'cheer';
    if (act) act.anim = 'cheer';
    await wait(2.6);
    await sim.meet(me, 'oda');
  },
  settle(game) {
    const sim = game.services.find('sim'), h = oda(game.store.state), a = game.actors.get('oda'), goal = inside(h);
    if (!sim) return;
    if (goal && a && (a.house !== HOUSE || !navOf(h).roomAt(a.x, a.z))) sim.place('oda', HOUSE, goal);
    for (const [id, q] of game.actors) if (q.held === 'scene') sim.hold(id, null);
  },
});
/** Then go in with her, close enough to see her face. */
function follow(game: Game, who: string): void {
  const world = game.services.find('world');
  if (!world || game.store.state.settings.reduceMotion) return;
  world.rig.follow(() => { const a = game.actors.get(who); if (!a?.house) return null; const p = world.toWorld(a.house, a.x, a.y + 0.7, a.z); return [p.x, p.y, p.z]; }, [4.6, 2.2, 3.6], { pitch: 0.5, yaw: 0.3 });
}
/** Show the whole raft, opened up, so the way in and the room beyond are both in view. */
function showHouse(game: Game): void {
  const world = game.services.find('world'), { raft } = oda(game.store.state);
  if (!world) return;
  world.focus(HOUSE, 'open');
  const c = world.toWorld(HOUSE, raft.w / 2, 0.8, raft.d / 2);
  void world.rig.frame([c.x, c.y, c.z], [raft.w, 3, raft.d], { seconds: 1.2 });
}
