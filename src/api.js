// GET /api/report?week=YYYY-MM-DD  (any date in the week; omit for the latest week with matches)
import { weekOf, gwFor, plClub } from './core.js';
import { buildReport } from './report.js';
import * as uefa from './uefa.js';
import * as fpl from './fpl.js';

const MIN = 60e3, DAY = 864e5;
const isoDay = (d) => new Date(d).toISOString().slice(0, 10);

async function plMatches(week, boot, nowMs) {
  const live = new Date(week.to + 'T23:59:59Z').getTime() + DAY > nowMs;
  const all = await uefa.matchesBetween(week.from, week.to, live ? MIN : DAY);
  return all.filter((m) => plClub(m.homeTeam, boot.teams) || plClub(m.awayTeam, boot.teams));
}

export async function report(query = {}, nowMs = Date.now()) {
  const now = new Date(nowMs).toISOString();
  const boot = await fpl.bootstrap();
  let week = weekOf(/^\d{4}-\d{2}-\d{2}$/.test(query.week || '') ? query.week : isoDay(nowMs));
  let matches = await plMatches(week, boot, nowMs);
  if (!query.week) {
    for (let i = 0; i < 8 && !matches.some((m) => m.kickOffTime?.dateTime <= now); i++) {
      week = weekOf(week.prev);
      matches = await plMatches(week, boot, nowMs);
    }
  }
  const started = matches.filter((m) => m.kickOffTime?.dateTime <= now);
  const first = matches.map((m) => m.kickOffTime?.dateTime).filter(Boolean).sort()[0] || week.from + 'T00:00:00Z';
  const gw = gwFor(boot.events, first);
  const [details, managers] = await Promise.all([
    uefa.details(started, (m) => (m.status === 'FINISHED' && nowMs - new Date(m.kickOffTime.dateTime).getTime() > 6 * 3600e3 ? 30 * DAY : MIN)),
    fpl.managers()
  ]);
  const upcoming = matches.filter((m) => !started.includes(m)).map((m) => ({ match: m, lineups: null, stats: null, events: [] }));
  const picks = await fpl.picks(managers.map((m) => m.entry), gw);
  return buildReport({ week, gw, details: [...details, ...upcoming], bootstrap: boot, managers, picks, now });
}

export async function handler(req, res) {
  try {
    const url = new URL(req.url, 'http://x');
    const r = await report(Object.fromEntries(url.searchParams));
    if (url.searchParams.get('debug') !== '1') delete r.unmatched;
    res.statusCode = 200;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.setHeader('cache-control', `public, s-maxage=${r.final ? 3600 : 60}, stale-while-revalidate=${r.final ? 86400 : 60}`);
    res.end(JSON.stringify(r));
  } catch (e) {
    res.statusCode = 502;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: String(e && e.message || e) }));
  }
}
