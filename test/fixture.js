// Hand-built from the real Arsenal 1-1 Dortmund match (24 Nov 2026), in the shapes UEFA and FPL return.
const P = (id, name, shirt, pos) => ({ player: { id: String(id), internationalName: name, clubShirtName: shirt, fieldPosition: pos } });
const actor = (id, team) => ({ person: { id: String(id) }, team: { id: String(team) } });
const stat = (playerId, o) => ({ playerId: String(playerId), teamId: '52280', statistics: Object.entries(o).map(([name, value]) => ({ name, value: String(value) })) });

export const match = {
  id: '2049627', status: 'FINISHED', competition: { id: '1' },
  kickOffTime: { dateTime: '2026-11-24T20:00:00Z' },
  homeTeam: { id: '52280', internationalName: 'Arsenal', teamCode: 'ARS', countryCode: 'ENG' },
  awayTeam: { id: '52758', internationalName: 'B. Dortmund', teamCode: 'BVB', countryCode: 'GER' },
  score: { total: { home: 1, away: 1 } },
  playerEvents: { scorers: [
    { goalType: 'SCORED', teamId: '52280', player: { id: '14', clubShirtName: 'Gyökeres' }, time: { minute: 10, second: 2 } },
    { goalType: 'SCORED', teamId: '52758', player: { id: '901', clubShirtName: 'Beier' }, time: { minute: 55, second: 31 } }
  ] }
};
export const lineups = {
  homeTeam: {
    field: [P(1, 'Kepa Arrizabalaga', 'Arrizabalaga', 'GOALKEEPER'), P(4, 'Ben White', 'White', 'DEFENDER'), P(6, 'Gabriel', 'Gabriel', 'DEFENDER'),
      P(7, 'Martin Ødegaard', 'Ødegaard', 'MIDFIELDER'), P(8, 'Noni Madueke', 'Madueke', 'MIDFIELDER'), P(14, 'Viktor Gyökeres', 'Gyökeres', 'FORWARD'),
      P(41, 'Declan Rice', 'Rice', 'MIDFIELDER'), P(49, 'Myles Lewis-Skelly', 'Lewis-Skelly', 'MIDFIELDER'), P(5, 'Piero Hincapié', 'Hincapié', 'DEFENDER'),
      P(3, 'Ezri Konsa', 'Konsa', 'DEFENDER'), P(19, 'Christos Tzolis', 'Tzolis', 'FORWARD')],
    bench: [P(12, 'Jurriën Timber', 'J. Timber', 'DEFENDER'), P(2, 'William Saliba', 'Saliba', 'DEFENDER'), P(10, 'Eberechi Eze', 'Eze', 'MIDFIELDER')]
  },
  awayTeam: { field: [P(900, 'Gregor Kobel', 'Kobel', 'GOALKEEPER'), P(901, 'Maximilian Beier', 'Beier', 'FORWARD')], bench: [P(902, 'Serhou Guirassy', 'Guirassy', 'FORWARD')] }
};
export const events = [
  { type: 'SUBSTITUTION', phase: 'SECOND_HALF', time: '64:25', timestamp: '2026-11-24T21:19:00Z', primaryActor: actor(4, 52280), secondaryActor: actor(12, 52280) },
  { type: 'GOAL', phase: 'SECOND_HALF', time: '55:31', timestamp: '2026-11-24T21:10:23Z', primaryActor: actor(901, 52758), secondaryActor: actor(1, 52280) },
  { type: 'GOAL', phase: 'FIRST_HALF', time: '09:40', timestamp: '2026-11-24T20:09:40Z', primaryActor: actor(14, 52280), secondaryActor: actor(900, 52758) },
  { type: 'SUBSTITUTION', phase: 'SECOND_HALF', time: '64:30', timestamp: '2026-11-24T21:19:05Z', primaryActor: actor(19, 52280), secondaryActor: actor(10, 52280) }
];
const base = { minutes_played_official: 90, goals: 0, assists: 0, yellow_cards: 0, red_cards: 0, saves: 0 };
export const stats = [
  stat(1, { ...base, saves: 4 }), stat(4, { ...base, minutes_played_official: 65 }), stat(6, { ...base, clearance_attempted: 7, tackles: 2, blocked: 1 }),
  stat(7, base), stat(8, { ...base, assists: 1 }), stat(14, { ...base, minutes_played_official: 87, goals: 1 }), stat(41, { ...base, yellow_cards: 1 }),
  stat(49, { ...base, minutes_played_official: 65 }), stat(5, base), stat(3, base), stat(19, { ...base, minutes_played_official: 65 }),
  stat(12, { ...base, minutes_played_official: 25 }), stat(10, { ...base, minutes_played_official: 25 })
];
const el = (id, first, second, web, type, extra = {}) => ({ id, first_name: first, second_name: second, web_name: web, team: 1, element_type: type, status: 'a', news: '', ...extra });
export const bootstrap = {
  teams: [{ id: 1, name: 'Arsenal', short_name: 'ARS' }, { id: 2, name: 'Man City', short_name: 'MCI' }],
  events: [{ id: 11, deadline_time: '2026-11-07T11:00:00Z' }, { id: 12, deadline_time: '2026-11-21T11:00:00Z' }, { id: 13, deadline_time: '2026-11-28T11:00:00Z' }],
  elements: [
    el(101, 'Kepa', 'Arrizabalaga Revuelta', 'Kepa', 1), el(104, 'Benjamin', 'White', 'White', 2), el(106, 'Gabriel', 'dos Santos Magalhães', 'Gabriel', 2),
    el(107, 'Martin', 'Ødegaard', 'Ødegaard', 3), el(108, 'Chukwunonso', 'Madueke', 'Madueke', 3), el(114, 'Viktor', 'Gyökeres', 'Gyökeres', 4),
    el(141, 'Declan', 'Rice', 'Rice', 3), el(149, 'Myles', 'Lewis-Skelly', 'Lewis-Skelly', 2), el(105, 'Piero', 'Hincapié', 'Hincapié', 2),
    el(103, 'Ezri', 'Konsa Ngoyo', 'Konsa', 2), el(119, 'Christos', 'Tzolis', 'Tzolis', 3), el(112, 'Jurriën', 'Timber', 'J.Timber', 2),
    el(102, 'William', 'Saliba', 'Saliba', 2), el(110, 'Eberechi', 'Eze', 'Eze', 3), el(120, 'Gabriel', 'Fernando de Jesus', 'G.Jesus', 4),
    el(121, 'Gabriel', 'Martinelli Silva', 'Martinelli', 3), el(122, 'Bukayo', 'Saka', 'Saka', 3, { status: 'd', news: 'Hamstring injury - 50% chance of playing', chance_of_playing_next_round: 50 }),
    { ...el(201, 'Erling', 'Haaland', 'Haaland', 4), team: 2 }
  ]
};
const pk = (element, position, c = false, v = false) => ({ element, position, multiplier: position > 11 ? 0 : c ? 2 : 1, is_captain: c, is_vice_captain: v });
export const managers = [{ entry: 1, name: 'Ana', team: 'A' }, { entry: 2, name: 'Bruno', team: 'B' }, { entry: 3, name: 'Cvita', team: 'C' }];
export const picks = [
  { active_chip: null, picks: [pk(114, 1, true), pk(108, 2, false, true), pk(102, 3), pk(122, 4), pk(110, 12)] },
  { active_chip: null, picks: [pk(201, 1, true), pk(114, 2, false, true), pk(101, 3), pk(106, 12)] },
  null
];
