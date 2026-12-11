// Turns raw UEFA + FPL payloads into the report the cards are drawn from. Pure.
import { COMP, plClub, matchPlayer, readStats, scorePlayer, describe, timeline, scoreManager, rank } from './core.js';

const UEFA_POS = { GOALKEEPER: 1, DEFENDER: 2, MIDFIELDER: 3, FORWARD: 4 };
const tidy = (n) => (n && n === n.toUpperCase() && n.length > 3 ? n.toLowerCase().replace(/(^|[\s.\-'])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : n);
const shortName = (p) => tidy(p?.clubShirtName || String(p?.internationalName || '').split(' ').slice(-1)[0]);
const minuteLabel = (t) => (t ? `${t.minute}${t.injuryMinute ? '+' + t.injuryMinute : ''}′` : '');

function matchSummary(m, homePl, awayPl) {
  const side = (teamId, own) => ((String(teamId) === String(m.homeTeam.id)) !== !!own ? 'home' : 'away');
  const ev = m.playerEvents || {};
  const scorers = (ev.scorers || []).map((s) => {
    const own = s.goalType === 'OWN';
    return { name: shortName(s.player), minute: minuteLabel(s.time), pen: /PEN/.test(s.goalType || ''), own, side: side(s.teamId, own) };
  });
  const reds = (ev.redCards || []).map((s) => ({ name: shortName(s.player), minute: minuteLabel(s.time), side: side(s.teamId, false) }));
  const team = (t, pl) => ({ name: pl ? pl.name : t.internationalName, code: pl ? pl.short_name : t.teamCode, pl: !!pl });
  return {
    id: String(m.id), comp: COMP[m.competition?.id] || '?', kickoff: m.kickOffTime?.dateTime || null,
    status: m.status, finished: m.status === 'FINISHED',
    home: team(m.homeTeam, homePl), away: team(m.awayTeam, awayPl),
    score: m.score?.total ? [m.score.total.home, m.score.total.away] : null,
    scorers, reds
  };
}

export function buildReport({ week, gw, details, bootstrap, managers, picks, now }) {
  const teams = bootstrap.teams, elements = bootstrap.elements;
  const byTeam = new Map();
  for (const el of elements) { if (!byTeam.has(el.team)) byTeam.set(el.team, []); byTeam.get(el.team).push(el); }
  const matches = [], players = new Map(), unmatched = [], clubsPlayed = new Set();
  let partial = false;

  for (const d of details) {
    const m = d.match;
    const homePl = plClub(m.homeTeam, teams), awayPl = plClub(m.awayTeam, teams);
    if (!homePl && !awayPl) continue;
    const sum = matchSummary(m, homePl, awayPl);
    matches.push(sum);
    for (const pl of [homePl, awayPl]) if (pl) clubsPlayed.add(pl.id);
    const started = sum.kickoff && sum.kickoff <= now;
    if (!started || !d.lineups) continue;
    const L = { home: d.lineups.homeTeam, away: d.lineups.awayTeam };
    if (!L.home?.field?.length || !L.away?.field?.length) continue;
    const ids = (arr) => (arr || []).map((x) => String(x.player.id));
    const starters = { [m.homeTeam.id]: ids(L.home.field), [m.awayTeam.id]: ids(L.away.field) };
    const rosters = { [m.homeTeam.id]: [...ids(L.home.field), ...ids(L.home.bench)], [m.awayTeam.id]: [...ids(L.away.field), ...ids(L.away.bench)] };
    const tl = timeline(d.events, starters, m.playerEvents?.scorers || [], rosters);
    const statBy = new Map((Array.isArray(d.stats) ? d.stats : []).map((s) => [String(s.playerId), s.statistics]));
    if (!statBy.size) partial = true;
    const goalsBy = {};
    for (const s of m.playerEvents?.scorers || []) if (s.goalType !== 'OWN') goalsBy[s.player?.id] = (goalsBy[s.player?.id] || 0) + 1;
    const redIds = new Set((m.playerEvents?.redCards || []).map((s) => String(s.player?.id)));
    const fullTime = 90;

    for (const [sideKey, pl, oppTeam] of [['home', homePl, m.awayTeam], ['away', awayPl, m.homeTeam]]) {
      if (!pl) continue;
      clubsPlayed.add(pl.id);
      const taken = new Set();
      const clubEls = byTeam.get(pl.id) || [];
      const roster = [...(L[sideKey].field || []).map((x) => ({ ...x, started: true })), ...(L[sideKey].bench || []).map((x) => ({ ...x, started: false }))];
      for (const r of roster) {
        const up = r.player, id = String(up.id);
        const el = matchPlayer(up, clubEls, taken);
        if (el) taken.add(el.id);
        const t = tl[id] || { on: null, off: null, conceded: 0, ownGoals: 0 };
        let st;
        if (statBy.has(id)) st = readStats(statBy.get(id));
        else {
          const mins = t.on == null ? 0 : Math.max(1, (t.off ?? fullTime) - t.on + (t.on === 0 ? 0 : 1));
          st = { minutes: Math.min(mins, fullTime), goals: goalsBy[up.id] || 0, assists: 0, saves: 0, penSaves: 0, penMiss: 0, yellow: 0, red: redIds.has(id) ? 1 : 0, clearances: 0, blocks: 0, tackles: 0, recoveries: 0 };
        }
        if (t.on == null && !statBy.has(id)) st.minutes = 0;
        st.conceded = t.conceded; st.ownGoals = t.ownGoals;
        const pos = el ? el.element_type : UEFA_POS[up.fieldPosition] || 3;
        const sc = scorePlayer(st, pos);
        const rec = {
          key: el ? 'e' + el.id : 'u' + id, element: el ? el.id : null,
          name: el ? el.web_name : shortName(up), club: pl.short_name, pos, comp: sum.comp, matchId: sum.id,
          opp: oppTeam.internationalName, started: r.started, onMin: r.started ? 0 : t.on, offMin: t.off, sentOff: !!t.sentOff || !!st.red,
          minutes: st.minutes, st, points: sc.points, breakdown: sc.breakdown, why: describe(st, pos),
          owners: 0, inXI: 0, captains: 0
        };
        if (!el && st.minutes > 0) unmatched.push(`${up.internationalName} (${pl.short_name})`);
        players.set(rec.key, rec);
      }
    }
  }

  // Suze ownership and manager scores
  const pts = new Map();
  for (const p of players.values()) if (p.element) pts.set(p.element, p);
  const elName = new Map(elements.map((e) => [e.id, e.web_name]));
  const rows = [];
  managers.forEach((mg, i) => {
    const pk = picks[i];
    if (!pk?.picks) return;
    const bb = pk.active_chip === 'bboost';
    for (const p of pk.picks) {
      const rec = pts.get(p.element); if (!rec) continue;
      rec.owners += 1;
      if (bb || p.position <= 11) rec.inXI += 1;
      if (p.is_captain) rec.captains += 1;
    }
    const s = scoreManager(pk, pts);
    rows.push({
      entry: mg.entry, name: mg.name, team: mg.team, points: s.points, played: s.played, squad: s.squad,
      captain: s.captain ? elName.get(s.captain) : null,
      armband: s.armband ? { name: elName.get(s.armband), points: (pts.get(s.armband)?.points || 0) } : null,
      top: s.contrib.slice(0, 3).map((c) => ({ name: elName.get(c.element), points: c.points, captain: c.captain }))
    });
  });
  const table = rank(rows);
  const scores = table.map((r) => r.points);
  const armbands = new Map();
  for (const r of table) if (r.armband) { const a = armbands.get(r.armband.name) || { name: r.armband.name, points: r.armband.points, count: 0 }; a.count += 1; armbands.set(r.armband.name, a); }
  const bestCaptain = [...armbands.values()].sort((a, b) => b.points - a.points || b.count - a.count)[0] || null;

  const list = [...players.values()];
  const playedList = list.filter((p) => p.minutes > 0);
  const lite = (p) => ({ name: p.name, club: p.club, comp: p.comp, pos: p.pos, minutes: p.minutes, points: p.points, why: p.why, owners: p.owners, inXI: p.inXI, captains: p.captains, onMin: p.onMin, offMin: p.offMin, opp: p.opp, started: p.started });
  const by = (...fns) => (a, b) => { for (const f of fns) { const d = f(a, b); if (d) return d; } return 0; };
  const top = [...playedList].sort(by((a, b) => b.points - a.points, (a, b) => b.owners - a.owners)).slice(0, 10).map(lite);
  const owned = playedList.filter((p) => p.owners > 0 && p.started);
  const flops = [...(owned.length >= 3 ? owned : playedList)].sort(by((a, b) => a.points - b.points, (a, b) => b.owners - a.owners)).slice(0, 3).map(lite);
  const ownSort = by((a, b) => b.owners - a.owners, (a, b) => a.name.localeCompare(b.name));
  const early = list.filter((p) => p.started && p.offMin && p.offMin < 60 && !p.sentOff).sort(ownSort).slice(0, 4).map(lite);
  const bench = list.filter((p) => p.minutes === 0 && p.owners > 0).sort(ownSort).slice(0, 4).map(lite);
  const short = list.filter((p) => !p.started && p.minutes > 0 && p.minutes <= 30 && p.owners > 0).sort(ownSort).slice(0, 4).map(lite);
  const ownersOf = new Map();
  picks.forEach((pk) => (pk?.picks || []).forEach((p) => ownersOf.set(p.element, (ownersOf.get(p.element) || 0) + 1)));
  const teamShort = new Map(teams.map((t) => [t.id, t.short_name]));
  const flags = elements.filter((e) => clubsPlayed.has(e.team) && e.status && e.status !== 'a' && e.news && ownersOf.get(e.id))
    .map((e) => ({ name: e.web_name, club: teamShort.get(e.team), news: e.news, chance: e.chance_of_playing_next_round, owners: ownersOf.get(e.id), minutes: pts.get(e.id)?.minutes ?? null, comp: pts.get(e.id)?.comp || null }))
    .sort(ownSort).slice(0, 5);

  matches.sort((a, b) => String(a.kickoff).localeCompare(String(b.kickoff)) || a.comp.localeCompare(b.comp));
  return {
    week, gw, generatedAt: now, partial,
    final: matches.length > 0 && matches.every((m) => m.finished),
    started: matches.some((m) => m.kickoff && m.kickoff <= now),
    comps: [...new Set(matches.map((m) => m.comp))],
    matches, table,
    summary: {
      managers: table.length,
      avg: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
      max: scores.length ? Math.max(...scores) : 0, min: scores.length ? Math.min(...scores) : 0,
      bestCaptain
    },
    top, flops, minutes: { early, bench, short, flags },
    unmatched
  };
}
