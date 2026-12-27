/**
 * How jobs, hobbies, cats and parties get a say in what people do, without the brain knowing about
 * any of them. Register a habit from your own folder; every field is optional.
 */
import { Registry } from '@/core/registry';
import type { Ctx, Mind, Script } from './mind';

export interface Option { score: number; go: () => Script | null }
export interface Habit {
  id: string;
  /** Lower goes first. */
  order?: number;
  /** Something that cannot wait, asked whenever they are free, before bed, meals or going home. Null to carry on. */
  must?(c: Ctx, m: Mind): Script | null;
  /** More things to weigh against sofas and chats when there is nothing pressing. A usual score is 5 to 25. */
  may?(c: Ctx, m: Mind): Option[];
  /** Once a game minute. */
  minute?(c: Ctx): void;
}
export const habits = new Registry<Habit>('habits');
export const inOrder = (): Habit[] => habits.all().sort((a, b) => (a.order ?? 50) - (b.order ?? 50));
