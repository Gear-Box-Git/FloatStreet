import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { quests } from '@/quests/contracts';
import { answerOf, checklist, colourWord, homeOf, openTool, outfitOf, setFacts, setVars, thank, varsOf } from '@/quests/goals';
import type { Game } from '@/core/game';
import type { GameState, Id, WornPiece } from '@/core/types';

const ID = 'finn-scarf';
const SCARF = look('lilac', 'orange', 'lemon', 'zigzag');
const scarfDef = () => clothing.all().find((c) => c.layer === 'scarf');
/** Oda ran out of purple half way, which is why it looks like that. */
const wearScarf = (who: Id | null) => (game: Game): void => {
  const def = scarfDef(), id = who ?? game.store.state.player.active;
  if (!def) return;
  game.store.dispatch('sim.write', {
    apply: (s) => {
      const r = s.residents[id]; if (!r) return;
      // In what they usually wear as well, so it is not left behind when they next change.
      const day = r.wearing === 'sleep' ? 'everyday' : r.wearing;
      for (const o of new Set([day, 'everyday'] as const)) (r.outfits[o] ??= JSON.parse(JSON.stringify(r.outfits.everyday ?? {}))).scarf ??= { def: def.id, look: structuredClone(SCARF) };
    },
  });
};
/** Coral is near enough to that orange to count, on anyone’s eyes but Oda’s. */
const near = (c: string) => (c === 'coral' ? 'orange' : c);
const matching = (a?: WornPiece, b?: WornPiece): string | null => (a && b ? a.look.c.map(near).find((c) => b.look.c.map(near).includes(c)) ?? null : null);
const wearer = (s: Readonly<GameState>): Id | undefined => Object.values(s.residents).find((r) => r.home === homeOf(s).id && outfitOf(s, r.id).scarf)?.id;

quests.add({
  id: ID, title: 'The hideous scarf', kind: 'favour', giver: 'finn', order: 1, visitors: ['finn'],
  summary: 'Finn is on your deck, hiding something under his coat',
  when: (s) => s.facts['oda.home'] === true && !!scarfDef(),
  answers: [
    { id: 'hat', label: 'Make a hat to match', designed: true, legacy: 'Finn wears the hat everywhere.' },
    { id: 'swap', label: 'Wear it yourself', designed: true, legacy: 'You own a hideous scarf.' },
    { id: 'truth', label: 'Tell Oda the truth', designed: false, legacy: 'Oda knits Finn socks instead.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'See what Finn is hiding', talk: { with: 'finn', start: 'hello' }, marker: () => ({ resident: 'finn' }) },
    {
      id: 'hat', phase: 1, task: 'Find Finn a hat that goes with the scarf', talk: { with: 'finn', start: 'again' },
      tool: () => ({ mode: 'dress', args: { resident: 'finn', tab: 'hat' } }),
      goal: (game) => {
        const o = outfitOf(game.store.state, 'finn');
        return checklist([[!!o.scarf, 'He has to wear the scarf. That’s the whole point.'], [!!o.hat, 'Pick Finn a hat.'], [!!matching(o.hat, o.scarf), 'Now give the hat some of the scarf’s lilac, orange or lemon.']]);
      },
      then: [{ do: 'run', fn: (game) => { const o = outfitOf(game.store.state, 'finn'); setVars(game, ID, { colour: colourWord(matching(o.hat, o.scarf) ?? 'orange'), printed: !!o.hat?.look.print }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ resident: 'finn' }),
    },
    {
      id: 'swap', phase: 1, task: 'Wear the scarf as if you meant it', talk: { with: 'finn', start: 'again' },
      tool: (s) => ({ mode: 'dress', args: { resident: wearer(s) ?? s.player.active } }),
      goal: (game) => {
        const s = game.store.state, id = wearer(s), o = id ? outfitOf(s, id) : {}, others = Object.entries(o).filter(([k]) => k !== 'scarf').map(([, p]) => p);
        return checklist([[!!id, 'Put the scarf on somebody at home.'], [others.some((p) => matching(p, o.scarf)), 'Now something else in lilac, orange or lemon, so it looks deliberate.']]);
      },
      then: [{ do: 'run', fn: (game) => { const id = wearer(game.store.state); if (id) setVars(game, ID, { wearer: game.store.state.residents[id].name }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'truth', phase: 1, task: 'Have a word with Oda about knitting', talk: { with: 'oda', start: 'oda' }, marker: () => ({ house: 'oda-house', resident: 'oda' }) },
    { id: 'end', phase: 2, task: 'Tell Finn how it went', talk: { with: 'finn', start: 'end' }, marker: () => ({ resident: 'finn' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [{ do: 'run', fn: wearScarf('finn') }], lines: [
        { who: 'finn', text: 'Don’t laugh.' },
        { who: 'player', text: 'I’m not laughing. What is it?', mood: 'surprised' },
        { who: 'finn', text: 'It’s a scarf. Oda knitted it. It took her all winter, and it’s taken me two days to find a polite word for it.' },
        { who: 'finn', text: 'The word is “warm”. What do I do?' },
      ],
      choices: [
        { id: 'hat', text: 'Make a hat to match, so it’s a look', icon: 'hat', tone: 'primary', answer: 'hat', to: 'hat' },
        { id: 'swap', text: 'Give it here. I’ll wear it', icon: 'scarf', tone: 'warm', answer: 'swap', to: 'swap' },
        { id: 'truth', text: 'Tell Oda the truth, kindly', icon: 'chat', tone: 'plain', answer: 'truth', to: 'truth' },
      ],
    },
    { id: 'hat', effects: [{ do: 'step', step: 'hat' }, openTool], lines: [{ who: 'finn', text: 'So people think I meant it. That’s devious. I’m in.', mood: 'happy' }] },
    {
      id: 'swap', effects: [{ do: 'run', fn: wearScarf(null) }, { do: 'run', fn: (g) => g.store.dispatch('sim.write', { apply: (s) => { const f = s.residents.finn; if (f) for (const o of Object.values(f.outfits)) if (o) delete o.scarf; } }) }, { do: 'step', step: 'swap' }, openTool],
      lines: [{ who: 'finn', text: 'You’d do that? You’ve a whole life ahead of you.', mood: 'surprised' }, { who: 'finn', text: 'Wear something with it, at least. Don’t leave it to fend for itself.' }],
    },
    { id: 'truth', effects: [{ do: 'step', step: 'truth' }], lines: [{ who: 'finn', text: 'You tell her. I’ll wait here and be sorry.' }, { who: 'finn', text: 'Say I liked the tassels. There are eleven. I counted, to be fair to it.' }] },
    { id: 'again', lines: [{ who: 'finn', text: 'I’ve been told it can be seen from the lighthouse. How are we getting on?' }], choices: [
      { id: 'on', text: 'Let’s find something that goes', icon: 'tee', tone: 'primary', effects: [openTool] },
      { id: 'truth', text: 'Actually, I’ll just tell Oda', icon: 'chat', tone: 'plain', answer: 'truth', to: 'truth' },
    ] },
    {
      id: 'oda', effects: [{ do: 'step', step: 'end' }], lines: [
        { who: 'oda', text: 'Is this about the scarf?' },
        { who: 'player', text: 'It’s… very warm.' },
        { who: 'oda', text: 'It’s hideous. I ran out of purple in November and finished it out of spite.', mood: 'happy' },
        { who: 'oda', text: 'I’ve been waiting since Sunday to see how long he’d keep it on. Three days. He’s a good man. Tell him socks.' },
      ],
    },
    { id: 'end', lines: [], go: (s) => `end-${answerOf(s, ID) ?? 'hat'}` },
    { id: 'end-hat', lines: [{ who: 'finn', text: 'I walked past the ferry queue. Somebody asked me where I shop.', mood: 'happy' }], go: (s) => (varsOf(s, ID).printed ? 'hat-print' : 'hat-plain') },
    { id: 'hat-print', to: 'hat-last', lines: [{ who: 'finn', text: 'It’s the pattern that does it. They look at the hat and forget to look down.' }] },
    { id: 'hat-plain', to: 'hat-last', lines: [{ who: 'finn', text: 'It’s the {colour} that does it. Top and bottom. Like bookends.' }] },
    { id: 'hat-last', effects: finish('hat'), lines: [{ who: 'finn', text: 'Oda says she’s never seen me so well turned out. She’s started on mittens. Here. Before the mittens come.' }] },
    { id: 'end-swap', effects: finish('swap'), lines: [
      { who: 'finn', text: 'How does that suit {wearer}? It didn’t suit the hook I hung it on.', mood: 'surprised' },
      { who: 'finn', text: 'Mind the left end. It’s longer. They’re both longer. You keep it, with my thanks.' },
    ] },
    { id: 'end-truth', effects: finish('truth'), lines: [
      { who: 'finn', text: 'She knew? She knew the whole time? I wore it in the bath, {me}.', mood: 'surprised' },
      { who: 'finn', text: 'Socks, though. Socks are good. Nobody sees socks. Take this, and say nothing about the bath.' },
    ] },
  ],
  rewards: [
    { do: 'shells', amount: 70 }, { do: 'unlock', key: 'print:knots' },
    { do: 'recipe', id: 'gift.finn', name: 'Last of the purple', maker: 'Oda', look: SCARF },
  ],
  rewardText: 'Finn’s Fisherman’s knit print, and the scarf’s colours to use on anything. 70 shells.',
});
function finish(end: string) { return [{ do: 'run' as const, fn: (g: Game) => setFacts(g, ID, { 'scarf.end': end }) }, thank(ID, 'finn', 12)]; }
