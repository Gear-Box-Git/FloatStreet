/** Harbour time. A day is 1440 game minutes; day 0 is a Monday. */
export const DAY = 1440;
const TIDES: [number, string][] = [
  [0, 'deep night'], [300, 'first light'], [420, 'early tide'], [600, 'mid tide'], [780, 'high tide'], [960, 'late tide'], [1140, 'dusk'], [1260, 'lamplight'],
];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** What people here call this time of day. */
export const tideName = (minute: number): string => {
  const m = ((minute % DAY) + DAY) % DAY;
  return TIDES.filter(([from]) => from <= m).at(-1)![1];
};
export const dayName = (day: number): string => DAYS[((day % 7) + 7) % 7];
/** For example "Saturday, late tide". */
export const timeText = (clock: { day: number; minute: number }): string => `${dayName(clock.day)}, ${tideName(clock.minute)}`;
/** Minutes since the harbour began, for comparing moments on different days. */
export const stamp = (clock: { day: number; minute: number }): number => clock.day * DAY + clock.minute;
/** Is `m` inside a span that may run past midnight? */
export const within = (m: number, from: number, to: number): boolean => (from <= to ? m >= from && m < to : m >= from || m < to);
