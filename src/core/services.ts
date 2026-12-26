/**
 * How areas talk to each other without importing each other's insides. Each area owns one or more
 * services, declares the interface in its own `contracts.ts`, and adds it here by declaration merging:
 *
 *   declare module '@/core/services' { interface ServiceMap { sim: SimService } }
 *   game.services.provide('sim', impl);
 *   game.services.get('sim').goTo(...)
 */
export interface ServiceMap { }

export class Services {
  private map = new Map<string, unknown>();
  provide<K extends keyof ServiceMap>(id: K, impl: ServiceMap[K]): void { this.map.set(id as string, impl); }
  get<K extends keyof ServiceMap>(id: K): ServiceMap[K] {
    const s = this.map.get(id as string);
    if (!s) throw new Error(`Service "${String(id)}" is not running`);
    return s as ServiceMap[K];
  }
  find<K extends keyof ServiceMap>(id: K): ServiceMap[K] | undefined { return this.map.get(id as string) as ServiceMap[K] | undefined; }
}
