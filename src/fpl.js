import { getJson, pool } from './http.js';

const B = 'https://fantasy.premierleague.com/api';
export const LEAGUE = Number(process.env.SUZE_LEAGUE || 233786);
const MIN = 60e3, DAY = 864e5;

export const bootstrap = () => getJson(`${B}/bootstrap-static/`, { ttl: 10 * MIN });

export async function managers() {
  const all = [];
  for (let page = 1; page < 10; page++) {
    const j = await getJson(`${B}/leagues-classic/${LEAGUE}/standings/?page_standings=${page}`, { ttl: 30 * MIN });
    all.push(...j.standings.results);
    if (!j.standings.has_next) break;
  }
  return all.map((r) => ({ entry: r.entry, name: r.player_name, team: r.entry_name, fplRank: r.rank, fplTotal: r.total }));
}

// Picks for a past deadline never change, so they are cached for a long time.
export async function picks(entries, gw) {
  return pool(entries, 10, async (id) => {
    try { return await getJson(`${B}/entry/${id}/event/${gw}/picks/`, { ttl: 30 * DAY }); }
    catch { return null; }
  });
}
