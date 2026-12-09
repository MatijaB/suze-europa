// Builds a sample report from the unit-test fixture (bulked up) so the page can be eyeballed offline.
import { buildReport } from '../src/report.js';
import { weekOf } from '../src/core.js';
import * as F from '../test/fixture.js';
const names = ['Filip Kasparek', 'Matija Bagić', 'Tin B', 'Ana Pintaric', 'Igor Miskovic', 'Borna Dolezil', 'Viktor Prosinečki', 'Tibor Obradović', 'Jura Skrlec', 'Ermin Zvizdic', 'Jan Žižanović', 'Ivan Forjan', 'vjeran horvat', 'Luka Markovinovic', 'Karlo Dulic', 'Patrik Horvat', 'Jurica Krivic', 'Mateo Benic', 'Đesi Pošo', 'Filip Kers'];
const ids = F.bootstrap.elements.map((e) => e.id);
const managers = names.map((name, i) => ({ entry: 1000 + i, name, team: 'Momčad ' + (i + 1) }));
const picks = names.map((_, i) => ({ active_chip: null, picks: Array.from({ length: 15 }, (_, k) => { const element = ids[(i * 5 + k * 7) % ids.length]; return { element, position: k + 1, is_captain: k === i % 6, is_vice_captain: k === (i + 1) % 6 }; }).filter((p, k, a) => a.findIndex((q) => q.element === p.element) === k) }));
const upcoming = { match: { ...F.match, id: '9', status: 'UPCOMING', competition: { id: '14' }, kickOffTime: { dateTime: '2026-11-26T20:00:00Z' }, homeTeam: { id: '7', internationalName: 'Crystal Palace', countryCode: 'ENG', teamCode: 'CRY' }, awayTeam: { id: '8', internationalName: 'Real Sociedad', countryCode: 'ESP', teamCode: 'RSO' }, score: null, playerEvents: {} }, lineups: null, stats: null, events: [] };
const boot = { ...F.bootstrap, teams: [...F.bootstrap.teams, { id: 3, name: 'Crystal Palace', short_name: 'CRY' }] };
const r = buildReport({ week: weekOf('2026-11-24'), gw: 12, now: '2026-11-25T10:00:00Z', bootstrap: boot, managers, picks, details: [{ match: F.match, lineups: F.lineups, stats: F.stats, events: F.events }, upcoming] });
process.stdout.write(JSON.stringify(r));
