import { test } from 'node:test';
import assert from 'node:assert/strict';
import { norm, plClub, matchPlayer, scorePlayer, timeline, scoreManager, weekOf, gwFor, rank, describe } from '../src/core.js';
import { buildReport } from '../src/report.js';
import * as F from './fixture.js';

test('norm strips accents and odd letters', () => {
  assert.equal(norm('Viktor Gyökeres'), 'viktor gyokeres');
  assert.equal(norm('Martin Ødegaard'), 'martin odegaard');
  assert.equal(norm('Ferdi Kadıoğlu'), 'ferdi kadioglu');
  assert.equal(norm("N'Golo  Kanté"), 'n golo kante');
});

test('plClub maps UEFA team names to FPL clubs and ignores foreign or non-PL clubs', () => {
  const teams = [{ id: 1, name: 'Man City', short_name: 'MCI' }, { id: 2, name: 'Man Utd', short_name: 'MUN' }, { id: 3, name: "Nott'm Forest", short_name: 'NFO' }, { id: 4, name: 'Spurs', short_name: 'TOT' }];
  assert.equal(plClub({ internationalName: 'Man City', countryCode: 'ENG' }, teams).short_name, 'MCI');
  assert.equal(plClub({ internationalName: 'Manchester United', countryCode: 'ENG' }, teams).short_name, 'MUN');
  assert.equal(plClub({ internationalName: 'Tottenham', countryCode: 'ENG' }, teams).short_name, 'TOT');
  assert.equal(plClub({ internationalName: 'Nottingham Forest', countryCode: 'ENG' }, teams).short_name, 'NFO');
  assert.equal(plClub({ internationalName: 'Sporting CP', countryCode: 'POR' }, teams), null);
  assert.equal(plClub({ internationalName: 'Leicester', countryCode: 'ENG' }, teams), null);
});

test('matchPlayer picks the right Gabriel and refuses weak matches', () => {
  const els = F.bootstrap.elements.filter((e) => e.team === 1);
  assert.equal(matchPlayer({ internationalName: 'Gabriel', clubShirtName: 'Gabriel' }, els).id, 106);
  assert.equal(matchPlayer({ internationalName: 'Gabriel Jesus', clubShirtName: 'G. Jesus' }, els).id, 120);
  assert.equal(matchPlayer({ internationalName: 'Kepa Arrizabalaga', clubShirtName: 'Arrizabalaga' }, els).id, 101);
  assert.equal(matchPlayer({ internationalName: 'Jurriën Timber', clubShirtName: 'J. Timber' }, els).id, 112);
  assert.equal(matchPlayer({ internationalName: 'Max Dowman', clubShirtName: 'Dowman' }, els), null);
});

test('scorePlayer follows FPL rules', () => {
  assert.equal(scorePlayer({ minutes: 90, goals: 2 }, 3).points, 2 + 10 + 1);
  assert.equal(scorePlayer({ minutes: 90, goals: 2, conceded: 2 }, 3).points, 12);
  assert.equal(scorePlayer({ minutes: 86, goals: 2, conceded: 0 }, 4).points, 10);
  assert.equal(scorePlayer({ minutes: 90, conceded: 0 }, 2).points, 6);
  assert.equal(scorePlayer({ minutes: 59, conceded: 0 }, 2).points, 1);
  assert.equal(scorePlayer({ minutes: 90, conceded: 2, penSaves: 1, saves: 5 }, 1).points, 2 + 5 - 1 + 1);
  assert.equal(scorePlayer({ minutes: 90, conceded: 2, red: 1, yellow: 2 }, 3).points, -1);
  assert.equal(scorePlayer({ minutes: 22, red: 1, conceded: 0 }, 2).points, -2);
  assert.equal(scorePlayer({ minutes: 90, conceded: 1, clearances: 7, tackles: 2, blocks: 1 }, 2).points, 4);
  assert.equal(scorePlayer({ minutes: 90, conceded: 1, clearances: 2, tackles: 3, recoveries: 7 }, 3).points, 4);
  assert.equal(scorePlayer({ minutes: 0, goals: 1 }, 4).points, 0);
  assert.equal(scorePlayer({ minutes: 90, ownGoals: 1, penMiss: 1, yellow: 1, conceded: 3 }, 2).points, 2 - 1 - 2 - 2 - 1);
});

test('timeline: goals conceded only count while on the pitch', () => {
  const tl = timeline(F.events, { 52280: ['1', '4', '19', '14'], 52758: ['900', '901'] }, F.match.playerEvents.scorers, { 52280: ['1', '4', '19', '14', '12', '10'], 52758: ['900', '901', '902'] });
  assert.equal(tl['1'].conceded, 1);
  assert.equal(tl['4'].conceded, 1);
  assert.equal(tl['4'].off, 65);
  assert.equal(tl['12'].on, 65);
  assert.equal(tl['12'].conceded, 0);
  assert.equal(tl['900'].conceded, 1);
});

test('timeline: event time can be an object', () => {
  const ev = [{ type: 'SUBSTITUTION', timestamp: 't1', time: { minute: 73, second: 12 }, primaryActor: { person: { id: '1' } }, secondaryActor: { person: { id: '2' } } }];
  const tl = timeline(ev, { A: ['1'], B: ['9'] }, [], { A: ['1', '2'], B: ['9'] });
  assert.equal(tl['1'].off, 73);
  assert.equal(tl['2'].on, 73);
});

test('timeline: own goals count against the scorer and for the other side', () => {
  const ev = [{ type: 'GOAL', time: '91:56', timestamp: 't1', primaryActor: { person: { id: '5' }, team: { id: 'B' } } }];
  const tl = timeline(ev, { A: ['1'], B: ['5'] }, [{ goalType: 'OWN', player: { id: '5' } }]);
  assert.equal(tl['5'].ownGoals, 1);
  assert.equal(tl['5'].conceded, 1);
  assert.equal(tl['1'].conceded, 0);
});

test('scoreManager: captain doubles, vice is ignored, bench does not count', () => {
  const pts = new Map([[1, { points: 6, minutes: 90 }], [2, { points: 5, minutes: 90 }], [3, { points: 9, minutes: 90 }]]);
  const p = (element, position, c, v) => ({ element, position, is_captain: !!c, is_vice_captain: !!v });
  assert.equal(scoreManager({ picks: [p(1, 1, true), p(2, 2, false, true), p(3, 12)] }, pts).points, 17);
  assert.equal(scoreManager({ picks: [p(99, 1, true), p(2, 2, false, true), p(1, 3)] }, pts).points, 11);
  assert.equal(scoreManager({ active_chip: 'bboost', picks: [p(1, 1, true), p(3, 12)] }, pts).points, 21);
  assert.equal(scoreManager({ active_chip: '3xc', picks: [p(1, 1, true)] }, pts).points, 18);
  assert.equal(scoreManager({ picks: [p(1, 1, true), p(2, 2), p(3, 12)] }, pts).played, 3);
});

test('weekOf, gwFor, rank, describe', () => {
  assert.deepEqual(weekOf('2026-11-25'), { from: '2026-11-23', to: '2026-11-29', prev: '2026-11-16', next: '2026-11-30' });
  assert.equal(weekOf('2026-11-29').from, '2026-11-23');
  assert.equal(gwFor(F.bootstrap.events, '2026-11-24T17:45:00Z'), 12);
  assert.deepEqual(rank([{ points: 5 }, { points: 9 }, { points: 5 }, { points: 1 }]).map((r) => r.rank), [1, 2, 2, 4]);
  assert.equal(describe({ minutes: 90, goals: 2, assists: 1, conceded: 1, yellow: 1 }, 3), '2 gola · asistencija · žuti karton');
  assert.equal(describe({ minutes: 90, conceded: 0 }, 2), 'bez primljenog');
});

test('buildReport end to end on the Arsenal v Dortmund fixture', () => {
  const r = buildReport({
    week: weekOf('2026-11-24'), gw: 12, now: '2026-11-27T10:00:00Z', bootstrap: F.bootstrap, managers: F.managers, picks: F.picks,
    details: [{ match: F.match, lineups: F.lineups, stats: F.stats, events: F.events }]
  });
  assert.equal(r.matches.length, 1);
  assert.equal(r.matches[0].comp, 'LP');
  assert.deepEqual(r.matches[0].score, [1, 1]);
  assert.equal(r.final, true);
  const by = Object.fromEntries(r.top.map((p) => [p.name, p]));
  assert.equal(by['Gyökeres'].points, 6);
  assert.equal(by['Madueke'].points, 5);
  assert.equal(by['Gabriel'].points, 4);
  assert.equal(by['Kepa'].points, 3);
  assert.equal(by['Gyökeres'].owners, 2);
  assert.equal(by['Gyökeres'].captains, 1);
  // Ana: Gyökeres (C) 12 + Madueke 5. Bruno: Haaland (C) did not play, no vice takeover: Gyökeres 6 + Kepa 3. Cvita has no picks.
  assert.deepEqual(r.table.map((m) => [m.name, m.points, m.rank]), [['Ana', 17, 1], ['Bruno', 9, 2]]);
  assert.equal(r.table[1].armband, null);
  assert.equal(r.summary.bestCaptain.count, 1);
  assert.deepEqual(r.minutes.bench.map((p) => p.name), ['Saliba']);
  assert.deepEqual(r.minutes.short.map((p) => p.name), ['Eze']);
  assert.equal(r.minutes.flags[0].name, 'Saka');
  assert.equal(r.unmatched.length, 0);
});

test('shouty UEFA shirt names are title-cased word by word', () => {
  const m = { ...F.match, playerEvents: { scorers: [
    { goalType: 'SCORED', teamId: '52758', player: { id: '1', clubShirtName: 'YAN DIOMANDE' }, time: { minute: 4 } },
    { goalType: 'SCORED', teamId: '52758', player: { id: '2', clubShirtName: 'G.RAMOS' }, time: { minute: 9 } },
    { goalType: 'SCORED', teamId: '52758', player: { id: '3', clubShirtName: 'Ødegaard' }, time: { minute: 13 } }
  ] } };
  const r = buildReport({ week: weekOf('2026-11-24'), gw: 12, now: '2026-11-27T10:00:00Z', bootstrap: F.bootstrap, managers: [], picks: [], details: [{ match: m, lineups: null, stats: null, events: [] }] });
  assert.deepEqual(r.matches[0].scorers.map((s) => s.name), ['Yan Diomande', 'G.Ramos', 'Ødegaard']);
});

test('buildReport copes with a match that has no stats feed', () => {
  const r = buildReport({
    week: weekOf('2026-11-24'), gw: 12, now: '2026-11-27T10:00:00Z', bootstrap: F.bootstrap, managers: F.managers, picks: F.picks,
    details: [{ match: F.match, lineups: F.lineups, stats: null, events: F.events }]
  });
  assert.equal(r.partial, true);
  const g = r.top.find((p) => p.name === 'Gyökeres');
  assert.equal(g.points, 6);
  assert.equal(r.top.find((p) => p.name === 'White').minutes, 65);
});
