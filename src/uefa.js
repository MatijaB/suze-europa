import { getJson, pool } from './http.js';

const M = 'https://match.uefa.com/v5/matches';
const S = 'https://matchstats.uefa.com/v2/player-statistics';
export const COMPETITIONS = [1, 14, 2019]; // Champions League, Europa League, Conference League

export async function matchesBetween(from, to, ttl) {
  const lists = await Promise.all(COMPETITIONS.map((c) =>
    getJson(`${M}?competitionId=${c}&fromDate=${from}&toDate=${to}&offset=0&limit=100&order=ASC`, { ttl }).catch(() => [])));
  return lists.flat().filter((m) => m && m.id);
}

export const lineups = (id, ttl) => getJson(`${M}/${id}/lineups`, { ttl }).catch(() => null);
export const stats = (id, ttl) => getJson(`${S}/${id}`, { ttl, timeout: 30000 }).catch(() => null);

export async function events(id, ttl) {
  const all = [];
  for (let offset = 0; offset < 500; offset += 100) {
    const page = await getJson(`${M}/${id}/events?filter=LINEUP&offset=${offset}&limit=100`, { ttl }).catch(() => []);
    if (!Array.isArray(page) || !page.length) break;
    all.push(...page);
    if (page.length < 100) break;
  }
  return all;
}

export async function details(matches, ttlFor) {
  return pool(matches, 4, async (m) => {
    const ttl = ttlFor(m);
    const [l, s, e] = await Promise.all([lineups(m.id, ttl), stats(m.id, ttl), events(m.id, ttl)]);
    return { match: m, lineups: l, stats: s, events: e };
  });
}
