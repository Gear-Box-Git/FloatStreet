/**
 * Content lives in registries, and every content file registers itself. Files under
 * `src/content/**` are loaded automatically (see content/index.ts), so adding a sofa, a hat or a
 * quest never means editing a file that another thread is also editing.
 */
export class Registry<T extends { id: string }> {
  private entries = new Map<string, T>();
  constructor(readonly name: string) {}
  add(...defs: T[]): void {
    for (const def of defs) {
      if (this.entries.has(def.id) && !import.meta.hot) throw new Error(`${this.name}: "${def.id}" is registered twice`);
      this.entries.set(def.id, def);
    }
  }
  get(id: string): T {
    const def = this.entries.get(id);
    if (!def) throw new Error(`${this.name}: no "${id}"`);
    return def;
  }
  find(id: string): T | undefined { return this.entries.get(id); }
  has(id: string): boolean { return this.entries.has(id); }
  all(): T[] { return [...this.entries.values()]; }
}
