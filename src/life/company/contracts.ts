import type { Id } from '@/core/types';
import type { CompanyService, Gathering, Occasion } from '../contracts';

/** A gathering as it is kept in the save, as text in the fact `gather.<id>`. */
export interface Plan extends Gathering {
  /** Who has been through the door. */
  came: Id[];
  /** Who cannot come, and what they said. */
  no: Record<Id, string>;
  /** What was cooked, and by whom. */
  dish?: string; cook?: Id;
  /** Held outside, because that is where everybody could get to. */
  out?: boolean;
  /** Small things worth remembering, for the note afterwards. */
  tales: string[];
}
/** How it went, in the fact `gather.note`. */
export interface Note { id: Id; kind: Occasion; day: number; title: string; text: string; seen: boolean }

/** More than other areas need, for the cards. */
export interface Company extends CompanyService {
  plans(): Plan[];
  note(): Note | null;
  read(): void;
  /** Would they come? What they say, and whether that is a yes. */
  answer(guest: Id, kind: Occasion, when: { day: number; from: number }): { ok: boolean; says: string };
  /** Two people who are not speaking, if this person is one of them. */
  row(resident: Id): { with: Id; why: string } | null;
  /** Send someone round to make it up, for themselves or on somebody else's behalf. */
  mend(from: Id, to: Id): Promise<boolean>;
  /** What the house is like for it: where it would be, and what might be short. */
  hint(kind: Occasion, guests: Id[]): string;
}

declare module '@/core/store' {
  interface CommandMap {
    'gathering.set': { plan: Plan };
    'gathering.drop': { id: Id };
    'gathering.note': { note: Note | null };
    /** Everybody who was there likes each other a little better for it. */
    'gathering.warm': { people: Id[]; like: number };
    /** Fill in what old saves lack: who has known whom for years, and who is family. */
    'company.settle': object;
  }
}
