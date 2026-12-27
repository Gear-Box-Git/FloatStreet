import type { Weather } from '@/sim/weather';

export interface WeatherService {
  /** The sky as it should look and sound just now. Always dry on Lantern Night. */
  now(): Weather;
}
declare module '@/core/services' { interface ServiceMap { weather: WeatherService } }
declare module '@/core/events' {
  interface EventMap {
    /** A flash. `far` is metres away: the thunder follows after the time sound takes. */
    'weather.lightning': { far: number };
  }
}
