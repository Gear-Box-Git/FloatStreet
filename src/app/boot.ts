/** First script on the page. Small on purpose: it can explain itself even when the game cannot load. */
import '@fontsource-variable/outfit';
import '@fontsource-variable/nunito-sans';
import { showRescue } from './rescue';

declare global { interface Window { floatStreetBooted?: boolean } }
window.floatStreetBooted = true;
try { await (await import('./main')).start(); } catch (e) { await showRescue(e); }
