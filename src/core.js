// Pure logic: no network, no clock. Everything here is unit tested.

export const POS = { 1: 'GK', 2: 'DEF', 3: 'MID', 4: 'FWD' };
export const COMP = { 1: 'LP', 14: 'EL', 2019: 'KL' };

export function norm(s) {
  return String(s || '')
    .replace(/[øØ]/g, 'o').replace(/[đĐ]/g, 'd').replace(/[łŁ]/g, 'l')
    .replace(/ß/g, 'ss').replace(/[æÆ]/g, 'ae').replace(/ı/g, 'i')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9 ]+/g, ' ').toLowerCase().trim().replace(/\s+/g, ' ');
}

const CLUB_RULES = [
  [/arsenal/, 'ARS'], [/villa/, 'AVL'], [/bournemouth/, 'BOU'], [/brentford/, 'BRE'],
  [/brighton/, 'BHA'], [/burnley/, 'BUR'], [/chelsea/, 'CHE'], [/palace/, 'CRY'],
  [/everton/, 'EVE'], [/fulham/, 'FUL'], [/leeds/, 'LEE'], [/liverpool/, 'LIV'],
  [/man.*city/, 'MCI'], [/man.*(utd|united)/, 'MUN'], [/newcastle/, 'NEW'],
  [/forest/, 'NFO'], [/sunderland/, 'SUN'], [/tottenham|spurs/, 'TOT'],
  [/west ham/, 'WHU'], [/wolves|wolverhampton/, 'WOL'], [/leicester/, 'LEI'],
  [/southampton/, 'SOU'], [/ipswich/, 'IPS'], [/sheffield u/, 'SHU'], [/coventry/, 'COV'],
  [/middlesbrough/, 'MID'], [/hull/, 'HUL'], [/west brom/, 'WBA'], [/norwich/, 'NOR'],
  [/watford/, 'WAT'], [/luton/, 'LUT'], [/millwall/, 'MIL'], [/wrexham/, 'WRE']
];

// Which FPL club (by short_name) is this UEFA team, or null if it isn't a current PL club.
export function plClub(uefaTeam, fplTeams) {
  if (!uefaTeam) return null;
  if (uefaTeam.countryCode && uefaTeam.countryCode !== 'ENG') return null;
  const n = norm(uefaTeam.internationalName);
  const byShort = new Map(fplTeams.map((t) => [t.short_name, t]));
  for (const [re, code] of CLUB_RULES) if (re.test(n) && byShort.has(code)) return byShort.get(code);
  return fplTeams.find((t) => n === norm(t.name) || n.includes(norm(t.name))) || null;
}

// Match one UEFA player to an FPL element of the same club. Returns the element or null.
export function matchPlayer(uefaPlayer, clubElements, taken = new Set()) {
  const full = norm(uefaPlayer.internationalName);
  const shirt = norm(uefaPlayer.clubShirtName);
  const toks = full.split(' ').filter(Boolean);
  const last = toks[toks.length - 1];
  let best = null, bestScore = 0, tie = false;
  for (const el of clubElements) {
    if (taken.has(el.id)) continue;
    const web = norm(el.web_name);
    const fn = norm(el.first_name + ' ' + el.second_name);
    const ft = new Set((fn + ' ' + web).split(' '));
    let s = 0;
    if (fn === full) s += 8;
    if (web === full || (shirt && web === shirt)) s += 5;
    for (const t of toks) if (ft.has(t)) s += 1;
    if (last && ft.has(last)) s += 2;
    if (shirt && fn.includes(shirt)) s += 1;
    if (s > bestScore) { best = el; bestScore = s; tie = false; }
    else if (s === bestScore && s > 0) tie = true;
  }
  if (bestScore < 3 || tie) return null;
  return best;
}

const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

// UEFA matchstats `statistics` array -> the handful of numbers FPL scoring needs.
export function readStats(statistics) {
  const m = new Map((statistics || []).map((s) => [s.name, s.value]));
  const g = (k) => num(m.get(k));
  return {
    minutes: m.has('minutes_played_official') ? g('minutes_played_official') : Math.min(90, g('played_time')),
    goals: g('goals'), assists: g('assists'), saves: g('saves'),
    penSaves: g('saves_on_penalty'), penMiss: g('penalty_miss'),
    yellow: g('yellow_cards'), red: g('red_cards'),
    clearances: g('clearance_attempted'), blocks: g('blocked'),
    tackles: g('tackles'), recoveries: g('recovered_ball')
  };
}

// FPL points for one player. `st` also carries conceded (while on the pitch) and ownGoals.
export function scorePlayer(st, pos) {
  const out = [];
  const add = (k, pts) => { if (pts) out.push({ k, pts }); };
  const min = st.minutes || 0;
  if (min <= 0) return { points: 0, breakdown: [] };
  add('min', min >= 60 ? 2 : 1);
  add('goals', (st.goals || 0) * ({ 1: 10, 2: 6, 3: 5, 4: 4 }[pos] || 4));
  add('assists', (st.assists || 0) * 3);
  const conceded = st.conceded || 0;
  if (min >= 60 && conceded === 0) add('cs', pos <= 2 ? 4 : pos === 3 ? 1 : 0);
  if (pos === 1) add('saves', Math.floor((st.saves || 0) / 3));
  add('penSaves', (st.penSaves || 0) * 5);
  add('penMiss', (st.penMiss || 0) * -2);
  if (pos <= 2) add('conceded', -Math.floor(conceded / 2));
  if (st.red) add('red', -3); else add('yellow', -(st.yellow ? 1 : 0));
  add('ownGoals', (st.ownGoals || 0) * -2);
  const cbit = (st.clearances || 0) + (st.blocks || 0) + (st.tackles || 0);
  if (pos === 2 && cbit >= 10) add('dc', 2);
  if (pos >= 3 && cbit + (st.recoveries || 0) >= 12) add('dc', 2);
  return { points: out.reduce((a, b) => a + b.pts, 0), breakdown: out };
}

const plural = (n, one, few, many) => (n === 1 ? one : n >= 2 && n <= 4 ? `${n} ${few}` : `${n} ${many}`);

// Short Croatian line saying why a player scored what he did.
export function describe(st, pos) {
  const p = [];
  if (st.goals) p.push(plural(st.goals, 'gol', 'gola', 'golova'));
  if (st.assists) p.push(plural(st.assists, 'asistencija', 'asistencije', 'asistencija'));
  if (st.penSaves) p.push('obranjen penal');
  if (st.minutes >= 60 && !st.conceded && pos <= 3) p.push('bez primljenog');
  if (pos === 1 && st.saves >= 3) p.push(`${st.saves} obrana`);
  if (pos <= 2 && st.conceded >= 2) p.push(`primljeno ${st.conceded}`);
  if (st.penMiss) p.push('promašen penal');
  if (st.ownGoals) p.push('autogol');
  if (st.red) p.push('crveni karton'); else if (st.yellow) p.push('žuti karton');
  const cbit = (st.clearances || 0) + (st.blocks || 0) + (st.tackles || 0);
  if ((pos === 2 && cbit >= 10) || (pos >= 3 && cbit + (st.recoveries || 0) >= 12)) p.push('obrambeni doprinos');
  if (!p.length) p.push(st.minutes >= 60 ? 'bez učinka' : st.minutes > 0 ? 'kratko na terenu' : 'nije igrao');
  return p.join(' · ');
}

const clock = (t) => {
  if (t && typeof t === 'object') return ((t.minute || 0) + (t.injuryMinute || 0)) * 60 + (t.second || 0);
  const [m, s] = String(t || '0:0').split(':').map(Number); return (m || 0) * 60 + (s || 0);
};
const phaseRank = { FIRST_HALF: 1, SECOND_HALF: 2, EXTRA_TIME_FIRST_HALF: 3, EXTRA_TIME_SECOND_HALF: 4, PENALTY: 5 };
const evOrder = (a, b) => (a.timestamp && b.timestamp ? a.timestamp.localeCompare(b.timestamp)
  : (phaseRank[a.phase] || 0) - (phaseRank[b.phase] || 0) || clock(a.time) - clock(b.time));

// Walk the event feed once. For every player: on/off minute and goals conceded while on the pitch.
// starters: {teamId: [playerId]}, scorers: match.playerEvents.scorers (tells us own goals).
export function timeline(events, starters, scorers = [], rosters = starters) {
  const teams = Object.keys(starters);
  const teamOf = {};
  for (const t of Object.keys(rosters)) for (const id of rosters[t]) teamOf[String(id)] = t;
  const pid = (x) => String(x?.person?.id ?? x?.player?.id ?? x?.id ?? '');
  const on = Object.fromEntries(teams.map((t) => [t, new Set(starters[t].map(String))]));
  const info = {};
  const get = (id) => (info[id] ||= { on: null, off: null, conceded: 0, ownGoals: 0, sentOff: false });
  for (const t of teams) for (const id of on[t]) get(id).on = 0;
  const ownIds = new Set(scorers.filter((s) => s.goalType === 'OWN').map((s) => String(s.player?.id)));
  const minuteOf = (e) => (e.time && typeof e.time === 'object' ? (e.time.minute || 0) + (e.time.injuryMinute || 0) : Math.floor(clock(e.time) / 60) + 1);
  for (const e of [...(events || [])].sort(evOrder)) {
    const a = e.primaryActor, b = e.secondaryActor;
    const aId = pid(a), bId = pid(b);
    const aTeam = teamOf[aId] || String(a?.team?.id ?? a?.teamId ?? '');
    if (e.type === 'SUBSTITUTION') {
      const team = on[aTeam] ? aTeam : teams.find((t) => on[t].has(aId) || on[t].has(bId));
      if (!team) continue;
      const [off, inn] = on[team].has(aId) ? [aId, bId] : [bId, aId];
      on[team].delete(off); on[team].add(inn);
      get(off).off = minuteOf(e); get(inn).on = minuteOf(e);
    } else if (/GOAL/.test(e.type) && !/DISALLOWED|PENALTY_MISSED|SHOOTOUT/.test(e.type)) {
      const own = ownIds.has(aId) || /OWN/.test(e.type);
      if (own) get(aId).ownGoals += 1;
      const scoringTeam = own ? teams.find((t) => t !== aTeam) : aTeam;
      for (const t of teams) if (t !== scoringTeam) for (const id of on[t]) get(id).conceded += 1;
    } else if (/RED|SECOND_YELLOW/.test(e.type || '')) {
      for (const t of teams) if (on[t].delete(aId)) { get(aId).off = minuteOf(e); get(aId).sentOff = true; }
    }
  }
  return info;
}

// Europe score for one FPL manager. picks: FPL picks payload. pts: Map(elementId -> {points, minutes}).
export function scoreManager(picks, pts) {
  const list = picks?.picks || [];
  const bb = picks?.active_chip === 'bboost';
  const starters = list.filter((p) => bb || p.position <= 11);
  const cap = list.find((p) => p.is_captain), vice = list.find((p) => p.is_vice_captain);
  const mult = picks?.active_chip === '3xc' ? 3 : 2;
  const played = (p) => p && (pts.get(p.element)?.minutes || 0) > 0;
  const armband = played(cap) ? cap : played(vice) ? vice : null;
  let total = 0;
  const contrib = [];
  for (const p of starters) {
    const e = pts.get(p.element);
    if (!e || !e.minutes) continue;
    const isC = armband && armband.element === p.element;
    const v = e.points * (isC ? mult : 1);
    total += v;
    contrib.push({ element: p.element, points: v, captain: !!isC });
  }
  contrib.sort((a, b) => b.points - a.points);
  return {
    points: total, contrib,
    played: list.filter((p) => played(p)).length,
    squad: list.length,
    captain: cap ? cap.element : null,
    armband: armband ? armband.element : null
  };
}

export function rank(rows, key = 'points') {
  const sorted = [...rows].sort((a, b) => b[key] - a[key]);
  let r = 0, prev = null;
  sorted.forEach((x, i) => { if (x[key] !== prev) { r = i + 1; prev = x[key]; } x.rank = r; });
  return sorted;
}

// Monday..Sunday (UTC) around a YYYY-MM-DD date.
export function weekOf(dateStr) {
  const d = new Date(dateStr + 'T12:00:00Z');
  const dow = (d.getUTCDay() + 6) % 7;
  const mon = new Date(d.getTime() - dow * 864e5), sun = new Date(mon.getTime() + 6 * 864e5);
  const iso = (x) => x.toISOString().slice(0, 10);
  return { from: iso(mon), to: iso(sun), prev: iso(new Date(mon.getTime() - 7 * 864e5)), next: iso(new Date(mon.getTime() + 7 * 864e5)) };
}

// The gameweek whose squads were "live" going into this European week.
export function gwFor(events, firstKickoffIso) {
  const before = events.filter((e) => e.deadline_time && e.deadline_time < firstKickoffIso);
  return before.length ? before[before.length - 1].id : (events[0]?.id || 1);
}
