// Lager kalenderfilene iPhone bruker til påminnelsen. Kjør fra rota: node verktoy/lag-kalender.js
import { mkdirSync, writeFileSync } from 'node:fs';
import { UKEDAGER, TIMER, kalenderfil, ics } from '../js/paaminnelse.js';
mkdirSync('kalender', { recursive: true });
UKEDAGER.forEach((_, dag) => TIMER.forEach(time => writeFileSync(kalenderfil({ dag, time }), ics({ dag, time }))));
