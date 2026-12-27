import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { createPortal } from 'preact/compat';
import { useEffect, useRef, useState } from 'preact/hooks';
import { canShareText, shareText } from '@/app/platform';
import type { Id, Look, Resident } from '@/core/types';
import { hexOf } from '@/data/palette';
import { JETTY_SIZE, type Friend } from '@/net/contracts';
import { Btn, MiniHouse, Modal, openCards, Portrait, Segments, Switch, Tabs } from '../bits';
import { act, game, mode, slowTick, state, tap, toast } from '../ctx';
import { Icon } from '../icons';
import { possessive } from '../lib/words';
import { frameHouse, viewing } from '../stage';
import { Toasts } from '../toasts';

type Page = 'friends' | 'invite' | 'join' | 'recipes';
const page = signal<Page | null>(null);
/** Bumped whenever the friends service has news. */
const news = signal(0);
/** Friends who asked to help. Knocks are kept by the jetty itself. */
const asks = signal<{ friend: Id; name: string }[]>([]);
/** Opens the friends card from any screen, at whatever is unfinished. */
export const openFriends = (at?: Page): void => { page.value = at ?? ((pals()?.friends().length ?? 0) > 1 ? 'friends' : joining.value.reply ? 'join' : invite.value.code ? 'invite' : 'friends'); };
/** Whose house is this, if it is a friend's? */
export const friendAt = (house: Id): string | undefined => { void news.value; return pals()?.friends().find((f) => !f.me && f.house === house)?.name; };
const pals = () => game.services.find('friends');
const words = (e: unknown): string => (e instanceof Error && e.message ? e.message : 'That did not work. Try again.');

/* ---------- Codes on their way. Kept here so closing the card loses nothing. ---------- */
interface Invite { far: boolean; code: string | null; error: string; tying: boolean; reply: string; accept?: (reply: string) => Promise<void>; cancel?: () => void }
interface Joining { code: string; reply: string | null; error: string; busy: boolean; cancel?: () => void }
const NO_INVITE: Invite = { far: false, code: null, error: '', tying: false, reply: '' }, NO_JOIN: Joining = { code: '', reply: null, error: '', busy: false };
const invite = signal<Invite>(NO_INVITE), joining = signal<Joining>(NO_JOIN), knocking = signal<{ id: string; error: string; cancel?: () => void } | null>(null);
/** Only the newest attempt of each kind may report back. */
const turn = { invite: 0, join: 0, visit: 0 };

async function newInvite(far: boolean): Promise<void> {
  // One or the other: a reply still out would move our house later on, when nobody expects it.
  dropJoin(); dropKnock();
  const mine = ++turn.invite;
  invite.value.cancel?.(); invite.value = { ...NO_INVITE, far };
  try {
    const i = await pals()!.invite({ far });
    if (mine !== turn.invite) return i.cancel();
    invite.value = { ...invite.value, code: i.code, accept: i.accept, cancel: i.cancel };
  } catch (e) { if (mine === turn.invite) invite.value = { ...invite.value, error: words(e) }; }
}
function dropInvite(): void { turn.invite++; invite.value.cancel?.(); invite.value = NO_INVITE; }
async function tieUp(reply: string): Promise<void> {
  const mine = turn.invite;
  invite.value = { ...invite.value, tying: true, error: '' };
  try { await invite.value.accept!(reply); if (mine === turn.invite) dropInvite(); page.value &&= 'friends'; }
  catch (e) { if (mine === turn.invite) invite.value = { ...invite.value, tying: false, error: words(e) }; }
}
async function answer(code: string): Promise<void> {
  dropKnock();
  const mine = ++turn.join;
  joining.value.cancel?.(); joining.value = { ...NO_JOIN, code, busy: true };
  try {
    const j = await pals()!.join(code);
    if (mine !== turn.join) return j.cancel();
    joining.value = { ...joining.value, busy: false, reply: j.reply, cancel: j.cancel };
    await j.moored;
    if (mine !== turn.join) return;
    joining.value = NO_JOIN; page.value &&= 'friends';
  } catch (e) { if (mine === turn.join) joining.value = { ...NO_JOIN, code, error: words(e) }; }
}
function dropJoin(): void { turn.join++; joining.value.cancel?.(); joining.value = NO_JOIN; }
async function knock(id: string): Promise<void> {
  if (knocking.value && !knocking.value.error) return;
  dropJoin();
  const m = pals()!.nearby.moor(id), mine = knocking.value = { id, error: '', cancel: m.cancel };
  try { await m.moored; if (knocking.value === mine) knocking.value = null; page.value &&= 'friends'; }
  catch (e) { if (knocking.value === mine) knocking.value = { id, error: words(e) }; }
}

function dropKnock(): void { const k = knocking.value; knocking.value = null; k?.cancel?.(); }
const giveUp = (): void => { dropKnock(); dropJoin(); if (pals()!.state !== 'alone') pals()!.leave(); };

/** Our screens may be on a house that has just sailed, or one we may no longer touch. */
function stepBack(): void {
  const s = state.value, at = mode.value.args.house, them = at?.includes('~') ? pals()?.friends().find((p) => p.house === at) : undefined;
  if (at?.includes('~') && !them?.weMayHelp && ['build', 'decorate'].includes(mode.value.id)) {
    game.services.find('build')?.select(null); game.setMode('live'); frameHouse(s.houses[at] ? at : s.player.house);
    if (them) toast(`${them.name} would rather carry on alone for now.`);
  } else if (viewing.value && !s.houses[viewing.value]) frameHouse(s.player.house);
}

/** Say so when a friend drops out of reach, and when they are back. */
const away = new Set<Id>();
function missing(): void {
  const f = pals()!, all = f.friends().filter((p) => !p.me);
  if (f.state === 'moored') for (const p of all) if ((p.state === 'away') !== away.has(p.id)) toast(p.state === 'away' ? `${p.name} is out of reach for now.` : `${p.name} is back.`, 'friends');
  away.clear();
  if (f.state === 'moored') for (const p of all) if (p.state === 'away') away.add(p.id);
}

/* ---------- Over the picture ---------- */
/** Always there: the button, anybody knocking, and the card itself. */
export function FriendsLayer({ quiet }: { /** Somebody is in the middle of a conversation. */ quiet: boolean }) {
  void news.value;
  useEffect(() => {
    const f = pals(), { bus } = game;
    const off = [
      f?.onChange(() => { news.value++; stepBack(); missing(); }),
      bus.on('friends.ask', ({ friend, name }) => { if (!f?.friends().find((p) => p.id === friend)?.theyMayHelp && !asks.value.some((a) => a.friend === friend)) { asks.value = [...asks.value, { friend, name }]; tap(); } }),
      bus.on('friends.knock', () => tap()),
      bus.on('friends.arrived', ({ name }) => toast(`${name} has tied up beside you.`, 'home')),
      bus.on('friends.left', ({ friend, name, untied }) => { asks.value = asks.value.filter((a) => a.friend !== friend); toast(untied ? `You untied ${possessive(name)} house.` : `${name} has cast off.`, 'home'); stepBack(); }),
      bus.on('friends.recipe', ({ from, name }) => toast(`${from} sent you “${name}”. It is with your friends.`, 'recipe')),
      // Our house has just gone to another berth, so go along with it.
      bus.on('friends.changed', ({ state: s }) => { if ((s === 'moored' || s === 'alone') && mode.value.id === 'live') frameHouse(state.value.player.house); if (s === 'lost') toast('The line has slipped. Your berth is kept for three minutes.', 'friends'); if (s === 'moored') { dropJoin(); knocking.value = null; if (page.value === 'join') page.value = 'friends'; } if (s === 'alone') { asks.value = []; if (invite.value.code) dropInvite(); } }),
    ];
    return () => off.forEach((o) => o?.());
  }, []);
  // An open dialog keeps touches to itself, so anyone at the gangway has to be shown inside it.
  const card = openCards.value.at(-1)?.querySelector('.modal-body');
  const f = pals(), m = mode.value.id;
  if (!f || quiet || m === 'title') return null;
  return <>
    {m === 'live' && <Pill />}
    {!page.value && (card ? createPortal(<Callers />, card) : <Callers floating />)}
    {page.value && <FriendsCard />}
  </>;
}

function Pill() {
  void news.value;
  const lost = pals()!.state === 'lost', all = pals()!.friends().filter((f) => !f.me);
  const here = all.filter((f) => f.state === 'here').length, gone = all.length - here;
  if (!all.length) return <Btn class="hud-friends round card" icon="friends" label="Moor with friends" size={26} onClick={() => openFriends()} />;
  return <button type="button" class="hud-friends visiting" aria-label={`${all.map((f) => f.name).join(', ')} moored with you. Friends`} onClick={() => { tap(); openFriends(); }}>
    <span class="faces">{all.map((f) => <Face key={f.id} f={f} />)}</span><span class={`pill card ${lost ? 'lost' : ''}`}>{lost ? 'Line slipped' : `${here} visiting${gone ? `, ${gone} away` : ''}`}</span>
  </button>;
}
const faceOf = (f: Friend): Resident | undefined => Object.values(state.value.residents).find((r) => r.home === f.house);
function Face({ f }: { f: Friend }) {
  const r = f.house ? faceOf(f) : undefined;
  return <span class={`face ${f.state}`}>{r ? <Portrait r={r} /> : <span class="portrait nobody"><Icon name="person" size={28} /></span>}</span>;
}

/** Anyone waiting for a yes or a no. */
function Callers({ floating }: { floating?: boolean }) {
  void news.value;
  const f = pals()!, list = [
    ...f.knocks().map((k) => ({ key: k.id, text: <><b>{k.name}</b> would like to moor beside you.</>, yes: 'Let them in', run: (ok: boolean) => f.letIn(k.id, ok) })),
    ...asks.value.map((a) => ({ key: `ask${a.friend}`, text: <><b>{a.name}</b> would like to help with your house. What they add is paid for with your shells.</>, yes: 'Let them help', run: (ok: boolean) => { asks.value = asks.value.filter((q) => q !== a); if (ok) f.allowHelp(a.friend, true); else f.declineHelp(a.friend); } })),
  ];
  if (!list.length) return null;
  return <div class={`callers ${floating ? 'floating' : ''}`} role="status">{list.map((c) => <section key={c.key} class="caller card"><p>{c.text}</p>
    <div class="line"><Btn class="chip" sound="back" onClick={() => c.run(false)}>Not now</Btn><Btn class="chip coral" sound="confirm" onClick={() => c.run(true)}>{c.yes}</Btn></div></section>)}</div>;
}

/* ---------- The card ---------- */
function FriendsCard() {
  void news.value;
  const f = pals()!, st = f.state, moored = st === 'moored', all = f.friends(), host = all.some((p) => p.me && p.host), full = all.length >= JETTY_SIZE && !all.some((p) => p.state === 'away'), others = all.filter((p) => !p.me);
  const at: Page = moored ? (page.value === 'join' || (page.value === 'invite' && (!host || full)) ? 'friends' : page.value!) : page.value === 'recipes' ? 'friends' : page.value!;
  const tabs: { id: Page; name: string }[] = [{ id: 'friends', name: 'Moored here' }, ...(host && !full ? [{ id: 'invite' as const, name: 'Invite' }] : []), { id: 'recipes', name: `Recipes${f.offered().length ? ` (${f.offered().length})` : ''}` }];
  return <Modal title={moored && others.length ? 'Moored together' : 'Moor with friends'} class="friends" onClose={() => { page.value = null; }}>
    <Callers /><div class="card-news"><Toasts /></div>
    {moored && others.length > 0 && <div class="line"><Tabs label="Friends" tabs={tabs} value={at} onPick={(id) => { page.value = id; }} /></div>}
    {st === 'lost' ? <Lost /> : st === 'waiting' ? <Waiting /> : at === 'invite' ? <InvitePage /> : at === 'join' ? <JoinPage /> : at === 'recipes' ? <Recipes others={others} /> : moored && others.length ? <Moored all={all} host={host} full={full} /> : <Start hosting={moored} />}
  </Modal>;
}

function Start({ hosting }: { hosting: boolean }) {
  void news.value;
  const s = state.value;
  return <>
    <p class="note">Up to four floating homes can share one jetty. Walk through each other’s rooms, help with a build and swap recipes. Everyone keeps their own house.</p>
    <NameField name={s.player.name} />
    <div class="ways">
      <Btn class="way" icon="home" size={34} onClick={() => openFriends('invite')}><span><b>Invite a friend</b><small>{joining.value.reply ? 'This gives up the reply you made' : invite.value.code ? 'Your code is still waiting' : 'They tie up beside you'}</small></span></Btn>
      <Btn class="way" icon="walk" size={34} disabled={hosting} onClick={() => openFriends('join')}><span><b>Join a friend</b><small>{hosting ? 'Cast off first, then you can join one' : joining.value.reply ? 'Your reply is still waiting' : 'Your house goes to their jetty'}</small></span></Btn>
    </div>
    {hosting && <div class="line wrap foot"><span class="note grow">Your jetty is open. Nobody else is here yet.</span><Btn class="chip" onClick={castOff}>Cast off</Btn></div>}
  </>;
}
function NameField({ name }: { name: string }) {
  const [v, set] = useState(name);
  return <label class="field"><span>Friends will see you as</span><input value={v} maxLength={18} autocomplete="off" placeholder="Neighbour" disabled={pals()!.state !== 'alone'} onInput={(e) => set(e.currentTarget.value)} onBlur={() => { if (v.trim() !== name) act('player.name', { name: v }); }} /></label>;
}
const castOff = () => { dropInvite(); pals()!.leave(); };
const Back = ({ onClick }: { onClick: () => void }) => <Btn class="link" sound="back" onClick={onClick}>Back</Btn>;

/** A code to send, with the ways to send it. */
function Code({ code, message, primary }: { code: string; message: string; primary: boolean }) {
  const [done, setDone] = useState(''), box = useRef<HTMLTextAreaElement>(null), text = `${message}\n${code}`;
  const copy = async () => {
    let ok = await navigator.clipboard?.writeText(text).then(() => true, () => false) ?? false;
    if (!ok && box.current) { box.current.value = text; box.current.select(); ok = document.execCommand('copy'); box.current.value = code; }
    setDone(ok ? 'Copied' : 'Hold the code to copy it');
  };
  return <div class="code"><textarea ref={box} readOnly rows={4} aria-label="Code" value={code} onFocus={(e) => e.currentTarget.select()} />
    <div class="line wrap">{canShareText() && <Btn class={`chip ${primary ? 'coral' : ''}`} icon="arrow" size={20} onClick={() => void shareText(text)}>Send it</Btn>}<Btn class={`chip ${primary && !canShareText() ? 'coral' : ''}`} icon="copy" size={20} onClick={() => void copy()}>{done || 'Copy it'}</Btn></div></div>;
}
function Paste({ label, value, onInput, busy }: { label: string; value: string; onInput: (v: string) => void; busy?: boolean }) {
  return <label class="field"><span>{label}</span><textarea rows={3} value={value} disabled={busy} spellcheck={false} autocapitalize="off" autocomplete="off" placeholder="Paste the whole message here" onInput={(e) => onInput(e.currentTarget.value)} /></label>;
}
const Trouble = ({ text }: { text: string }) => (text ? <p class="trouble" role="alert"><Icon name="flag" size={20} />{text}</p> : null);
const Step = ({ n, title, children }: { n: number; title: string; children: ComponentChildren }) => <section class="step"><h3><i>{n}</i>{title}</h3>{children}</section>;

function InvitePage() {
  void news.value;
  const i = invite.value, near = pals()!.nearby, name = state.value.player.name;
  const opening = !i.code && !i.error && !near.blocked;
  useEffect(() => { if (near.supported) near.welcome(true); }, []);
  // Again once Android has been told yes, which may happen in its settings.
  useEffect(() => { if (!i.code && (!i.error || !near.blocked)) void newInvite(i.far); }, [near.blocked]);
  return <>
    {near.supported && <div class={`beacon ${near.welcoming ? '' : 'off'}`}><Icon name="lantern" size={28} /><span class="grow"><b>{near.welcoming ? 'Friends on this Wi-Fi can see you' : opening ? 'Opening your jetty…' : 'Friends on this Wi-Fi cannot see you'}</b><small>{near.welcoming ? `They choose “Join a friend” and tap ${name || 'your name'}. You decide who comes in.` : near.blocked ? 'Android has to let Float Street find nearby devices first. If it no longer asks, allow it in the app’s settings, under permissions.' : 'You can still send a code.'}</small></span>{!near.welcoming && !opening && <Btn class="chip" onClick={() => void near.ask().then((ok) => { if (!ok) return; near.welcome(true); if (!invite.value.code) void newInvite(invite.value.far); })}>Try again</Btn>}</div>}
    <Segments label="Where is your friend?" options={[{ id: 'near', name: 'On this Wi-Fi' }, { id: 'far', name: 'Somewhere else' }]} value={i.far ? 'far' : 'near'} onPick={(v) => { if ((v === 'far') !== i.far) void newInvite(v === 'far'); }} />
    <Step n={1} title="Send this code to one friend">{i.code ? <Code code={i.code} primary={!i.reply} message={`Come and moor beside me in Float Street. Open Friends, choose Join a friend, and paste this whole message.`} /> : !i.error && <p class="note" role="status">Making a code…</p>}</Step>
    {i.code && <Step n={2} title="Paste the reply they send back">
      <Paste label="Their reply" value={i.reply} busy={i.tying} onInput={(reply) => { invite.value = { ...invite.value, reply }; }} />
      <Btn class={`chip wide ${i.reply ? 'coral' : ''}`} sound="confirm" disabled={!i.reply.trim() || i.tying} onClick={() => void tieUp(i.reply)}>{i.tying ? 'Tying up…' : 'Tie up'}</Btn></Step>}
    <Trouble text={i.error} />
    <div class="line wrap">{(i.error || i.code) && <Btn class="link" onClick={() => void newInvite(i.far)}>Make a new code</Btn>}<span class="grow" /><Back onClick={() => openFriends('friends')} /></div>
    <p class="note">{i.far ? 'To find a way to your friend, this asks Google and Cloudflare for your internet address. Some networks still will not connect.' : 'Each code is for one friend, and stops working if you close the game.'}</p>
  </>;
}

function JoinPage({ back = true }: { back?: boolean }) {
  void news.value;
  const j = joining.value, near = pals()!.nearby, list = near.list(), k = knocking.value;
  useEffect(() => { near.look(true); return () => near.look(false); }, []);
  return <>
    {near.supported && !j.reply && <section class="step"><h3>On this Wi-Fi</h3>
      {list.map((n) => <button type="button" class="save-row" key={n.id} disabled={!!k && !k.error} onClick={() => { tap('confirm'); void knock(n.id); }}><Icon name="home" size={26} /><span class="grow"><b>{n.name}</b><small>{k?.id === n.id && !k.error ? 'Knocking…' : 'Tap to knock'}</small></span></button>)}
      {!list.length && <p class="note" role="status">{near.blocked ? 'Android has to let Float Street find nearby devices first. You can allow it in the app’s settings, under permissions.' : near.stuck ? 'Android has stopped looking for jetties.' : 'Looking for jetties… Ask your friend to open Friends and choose Invite a friend.'}</p>}
      {(near.blocked || near.stuck) && <div class="line"><Btn class="chip" onClick={() => void near.ask().then((ok) => { if (ok) near.look(true); })}>Try again</Btn></div>}
      {k && !k.error && <div class="line"><span class="note grow" role="status">Your friend decides who comes in.</span><Btn class="chip" sound="back" onClick={dropKnock}>Never mind</Btn></div>}
      <Trouble text={k?.error ?? ''} /></section>}
    <Step n={1} title={near.supported ? 'Or paste a code your friend sent' : 'Paste the code your friend sent'}>
      <Paste label="Their invitation" value={j.code} busy={j.busy || !!j.reply} onInput={(code) => { joining.value = { ...NO_JOIN, code }; }} />
      {!j.reply && <Btn class={`chip wide ${j.code ? 'coral' : ''}`} sound="confirm" disabled={!j.code.trim() || j.busy} onClick={() => void answer(j.code)}>{j.busy ? 'One moment…' : 'Make my reply'}</Btn>}</Step>
    {j.reply && <Step n={2} title="Send this reply back to them"><Code code={j.reply} primary message="Here is my reply for Float Street. Paste this whole message under your invitation." /><p class="note" role="status">You will be moored as soon as they paste it. Keep the game open until then.</p></Step>}
    <Trouble text={j.error} />
    <div class="line">{j.reply && <Btn class="link" onClick={dropJoin}>Start again</Btn>}<span class="grow" />{back && <Back onClick={() => openFriends('friends')} />}</div>
  </>;
}
const Waiting = () => <><p class="lead" role="status">Waiting for your friend to wave you in.</p><div class="line"><Btn class="chip" onClick={giveUp}>Never mind</Btn></div></>;
const Lost = () => <><p class="lead" role="status">The line has slipped. Your berth is kept for three minutes.</p><p class="note">Ask for a new invitation, and you go straight back to where you were.</p><JoinPage back={false} /><div class="line foot"><Btn class="chip" onClick={giveUp}>Go home</Btn></div></>;

/* ---------- Who is here ---------- */
function Moored({ all, host, full }: { all: Friend[]; host: boolean; full: boolean }) {
  void slowTick.value;
  const f = pals()!, me = all[0], s = state.value, [sure, setSure] = useState<Id | null>(null);
  const visit = (p: Friend) => {
    const h = p.house && s.houses[p.house], who = s.residents[s.player.active];
    if (!h) return;
    const mine = ++turn.visit;
    page.value = null; game.setMode('live'); frameHouse(h.id);
    if (!f.canVisit(h.id)) return toast(`${possessive(p.name)} door is closed just now. You can still look from the water.`);
    void game.services.find('sim')?.goTo(who.id, h.id, { x: h.raft.w / 2, y: 0, z: h.raft.d - 1 }).then((ok) => { if (!ok && mine === turn.visit && f.canVisit(h.id) && f.friends().some((q) => q.id === p.id)) toast(`${who.name} can’t get there from here.`); });
  };
  const help = (p: Friend, to: 'build' | 'decorate') => { page.value = null; game.setMode(to, { house: p.house! }); };
  const guests = f.visitors();
  return <>
    <ul class="moored">{all.slice(1).map((p) => { const h = p.house ? s.houses[p.house] : undefined; return <li key={p.id} class={p.state}>
      <div class="line"><Face f={p} /><span class="grow"><b class="name">{p.name}</b><small>{p.state === 'away' ? 'Away for a moment' : !h ? 'Tying up…' : `${h.name}${p.doorOpen ? '' : ', door closed'}`}{p.host ? '. The host' : ''}</small></span>{h && <span class="mini"><MiniHouse h={h} /></span>}</div>
      {h && <div class="line wrap">
        <Btn class="chip coral" icon="walk" size={20} sound="confirm" onClick={() => visit(p)}>Visit</Btn>
        {p.weMayHelp ? <><Btn class="chip" icon="hammer" size={20} onClick={() => help(p, 'build')}>Build</Btn><Btn class="chip" icon="armchair" size={20} onClick={() => help(p, 'decorate')}>Decorate</Btn></>
          : <AskButton key={`ask${p.id}`} p={p} />}
        {f.hasHelped(p.id) && <Btn class="chip" icon="undo" size={20} onClick={() => { toast(f.undoHelp(p.id) ? `Took back the last thing ${p.name} did.` : 'Things have changed too much for that.'); news.value++; }}>Take back their last change</Btn>}
        {host && (sure === p.id ? <Btn class="chip" onClick={() => { setSure(null); f.untie(p.id); }}>Really untie</Btn> : <Btn class="link" onClick={() => setSure(p.id)}>Untie</Btn>)}
      </div>}
      <Switch name={`${p.name} may change my house`} note="They use your shells, cannot throw anything out, and you can take changes back" on={p.theyMayHelp} onChange={(on) => { asks.value = asks.value.filter((a) => a.friend !== p.id); f.allowHelp(p.id, on); }} />
    </li>; })}</ul>
    <div class="foot">
      <Switch name="My door is open" note="Friends’ people may come in" on={me.doorOpen} onChange={(on) => f.setDoor(on)} />
      {guests.length > 0 && <div class="line wrap"><span class="note">In your house:</span>{guests.map((id) => s.residents[id]).filter(Boolean).map((r) => <Btn key={r.id} class="chip" label={`Send ${r.name} home`} icon="back" size={18} onClick={() => f.sendHome(r.id)}>Send {r.name} home</Btn>)}</div>}
      <div class="line wrap">{host && !full && <Btn class="chip" icon="plus" size={20} onClick={() => openFriends('invite')}>Invite another</Btn>}<span class="grow" />
        {sure === 'me' ? <Btn class="chip coral" onClick={castOff}>{host ? 'Really close the jetty' : 'Really cast off'}</Btn> : <Btn class="chip" onClick={() => setSure('me')}>Cast off</Btn>}</div>
    </div>
  </>;
}
function AskButton({ p }: { p: Friend }) {
  const [asked, set] = useState(false);
  return <Btn class="chip" icon="hammer" size={20} disabled={asked || p.state === 'away'} onClick={() => { set(true); pals()!.askToHelp(p.id); setTimeout(() => set(false), 20_000); }}>{asked ? 'Asked' : 'Ask to help'}</Btn>;
}

/* ---------- Recipes ---------- */
const Trio = ({ look }: { look: Look }) => <span class="trio">{look.c.map((c, i) => <i key={i} style={{ background: hexOf(c) }} />)}</span>;
function Recipes({ others }: { others: Friend[] }) {
  const f = pals()!, mine = Object.values(state.value.recipes), offers = f.offered(), [to, setTo] = useState<string>('all'), [sent, setSent] = useState<string[]>([]);
  const who = others.some((p) => p.id === to) ? to : 'all';
  return <>
    {offers.length > 0 && <section class="step"><h3>For you</h3><ul>{offers.map((o) => <li key={o.id} class="offer"><Trio look={o.recipe.look} /><span class="grow"><b>{o.recipe.name}</b><small>From {o.name}{o.recipe.maker && o.recipe.maker !== o.name ? `, made by ${o.recipe.maker}` : ''}</small></span><Btn class="chip" sound="back" onClick={() => f.takeRecipe(o.id, false)}>No thanks</Btn><Btn class="chip coral" sound="confirm" onClick={() => f.takeRecipe(o.id, true)}>Keep</Btn></li>)}</ul></section>}
    <section class="step"><h3>Send one of yours</h3>
      {!mine.length ? <p class="note">You have no recipes yet. Colour something in Decorate and choose “Save these colours”.</p> : <>
        {others.length > 1 && <Segments label="Send to" options={[{ id: 'all', name: 'Everyone' }, ...others.map((p) => ({ id: p.id, name: p.name }))]} value={who} onPick={setTo} />}
        <ul>{mine.map((r) => { const key = `${r.id}:${who}`; return <li key={r.id} class="offer"><Trio look={r.look} /><span class="grow"><b>{r.name}</b>{r.maker && <small>By {r.maker}</small>}</span><Btn class="chip" disabled={sent.includes(key)} onClick={() => { if (f.offerRecipe(r.id, who === 'all' ? undefined : who)) setSent([...sent, key]); }}>{sent.includes(key) ? 'Sent' : 'Send'}</Btn></li>; })}</ul></>}
    </section>
  </>;
}
