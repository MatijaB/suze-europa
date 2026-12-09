# Suze u Europi

Companion to the Suze FPL gameweek app. After a European week it scores every Premier League player's
Champions League, Europa League and Conference League match with FPL rules, adds up each Suze manager's
squad, and draws phone-sized cards for WhatsApp. Croatian copy, 2000s European-night broadcast look.

## Run
- `npm start` then open http://localhost:3000 (Node 20+, no dependencies)
- `npm test` runs the unit tests for the scoring engine
- Vercel: import the repo, no settings needed (`vercel.json` serves `public/` and the `api/report.js` function). Every push deploys.

## How it works
- `GET /api/report?week=YYYY-MM-DD` (any date in the week, omit for the latest week with matches). Add `&debug=1` to see players that could not be matched to FPL.
- UEFA (public JSON feeds, no key): match list per competition, lineups, substitution and goal events, per-player match statistics.
- FPL: bootstrap (players, clubs, deadlines, injury flags), Suze classic league 233786 standings, each manager's picks for the last gameweek whose deadline was before the week's first kickoff.
- `src/core.js` scoring and matching (pure, tested), `src/report.js` report assembly (pure, tested), `src/uefa.js` and `src/fpl.js` fetching, `src/api.js` the route.
- `public/cards.js` wording and card contents, `public/render.js` the canvas look, `public/app.js` page logic and export (share sheet on phones, zip on desktop).

## Scoring decisions
- FPL rules: minutes, goals by position, assists, clean sheets, saves, penalty saves and misses, goals conceded, cards, own goals.
- No bonus points, UEFA has nothing like BPS.
- Defensive contribution is an estimate from UEFA's clearances, blocks, tackles and recoveries (no interceptions stat).
- Goals conceded and clean sheets only count while the player was on the pitch, worked out from the event feed.
- Manager score: starting XI from the FPL picks, captain doubled (tripled on triple captain), vice-captain takes over if the captain did not play in Europe, bench counts only on bench boost. No auto-subs.
- Positions come from FPL, not UEFA.
