// Report -> card models (all wording lives here).
const dm = (iso) => { const d = new Date(iso); return `${d.getUTCDate()}.${d.getUTCMonth() + 1}.`; };
const hm = (iso) => new Intl.DateTimeFormat('hr-HR', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zagreb' }).format(new Date(iso));
const owners = (n) => (n === 1 ? '1 vlasnik' : n >= 2 && n <= 4 ? `${n} vlasnika` : `${n} vlasnika`);

export function weekLabel(r) {
  const ks = r.matches.map((m) => m.kickoff).filter(Boolean).sort();
  if (!ks.length) return `${dm(r.week.from + 'T00:00:00Z')}–${dm(r.week.to + 'T00:00:00Z')}${r.week.to.slice(0, 4)}.`;
  const a = ks[0], b = ks[ks.length - 1], y = b.slice(0, 4);
  return a.slice(0, 10) === b.slice(0, 10) ? `${dm(a)}${y}.` : `${dm(a)}–${dm(b)}${y}.`;
}

export function buildCards(r) {
  const sub = `EUROPSKI TJEDAN · ${weekLabel(r)}`;
  const state = r.final ? '' : r.started ? 'PRIVREMENO · ' : '';
  const base = { sub, comps: r.comps };
  const cards = [];

  // 1. manager table
  {
    const blocks = [];
    if (!r.table.length || !r.started) blocks.push({ t: 'empty', text: r.started ? 'Nema podataka o momčadima.' : 'Utakmice još nisu počele.' });
    else {
      blocks.push({ t: 'cols', cols: [{ label: '#   MENADŽER', grow: true }, { label: 'IGRALO', w: 120 }, { label: 'BOD', w: 120 }] });
      const row = (m) => ({ t: 'row', rank: m.rank, main: m.name, note: m.top.length ? m.top.map((c) => `${c.name}${c.captain ? ' (C)' : ''} ${c.points}`).join(' · ') : 'nitko nije igrao', cells: [{ text: `${m.played}/${m.squad}`, w: 120 }], pts: m.points });
      const topN = r.table.slice(0, 15);
      topN.forEach((m) => blocks.push(row(m)));
      const rest = r.table.slice(15);
      if (rest.length >= 3) { blocks.push({ t: 'sub', text: 'DNO TABLICE', right: `od ${r.table.length} menadžera` }); rest.slice(-3).forEach((m) => blocks.push({ ...row(m), dark: true })); }
      const bc = r.summary.bestCaptain;
      blocks.push({ t: 'tiles', tiles: [
        { label: 'KAPETAN TJEDNA', value: bc ? `${bc.name} ${bc.points} ×2` : 'nema', note: bc ? `traka kod ${bc.count} ${bc.count === 1 ? 'menadžera' : 'menadžera'}` : 'nijedan kapetan nije igrao' },
        { label: 'PROSJEK SUZA', value: `${r.summary.avg} bodova`, note: `najviše ${r.summary.max} · najmanje ${r.summary.min}` }
      ] });
    }
    cards.push({ ...base, id: 'tablica', title: 'EUROPSKA TABLICA', titleRight: 'FPL BODOVI U EUROPI', blocks, foot: `${state}GW${r.gw} · bez bonusa` });
  }

  // 2. players
  {
    const blocks = [];
    const row = (p, dark) => ({ t: 'row', tag: p.comp, main: p.name, club: p.club, note: p.why, cells: [{ text: p.minutes + '′', w: 96 }, { text: p.owners, w: 96 }], pts: p.points, dark });
    if (!r.top.length) blocks.push({ t: 'empty', text: 'Još nema odigranih minuta.' });
    else {
      blocks.push({ t: 'cols', cols: [{ label: 'IGRAČ', grow: true }, { label: 'MIN', w: 96 }, { label: 'SUZE', w: 96 }, { label: 'BOD', w: 120 }] });
      r.top.forEach((p) => blocks.push(row(p)));
      if (r.flops.length) { blocks.push({ t: 'sub', text: 'PODBACILI', right: 'najmanje bodova među našima' }); r.flops.forEach((p) => blocks.push(row(p, true))); }
    }
    cards.push({ ...base, id: 'igraci', title: 'IGRAČI TJEDNA', titleRight: 'PL IGRAČI, FPL BODOVI', blocks, foot: `${state}SUZE = broj vlasnika` });
  }

  // 3. results
  {
    const blocks = r.matches.map((m) => {
      const g = (side) => m.scorers.filter((s) => s.side === side).map((s) => `${s.name} ${s.minute}${s.pen ? ' (pen)' : ''}${s.own ? ' (ag)' : ''}`).join(', ');
      const parts = [g('home'), g('away')].filter(Boolean);
      if (m.reds.length) parts.push('crveni: ' + m.reds.map((x) => `${x.name} ${x.minute}`).join(', '));
      const played = m.score && m.kickoff <= r.generatedAt;
      return { t: 'match', tag: m.comp, home: m.home.name.toUpperCase(), away: m.away.name.toUpperCase(), homePl: m.home.pl, awayPl: m.away.pl,
        score: played ? `${m.score[0]} : ${m.score[1]}` : '–', line: played ? (parts.join(' · ') || 'bez golova') + (m.finished ? '' : ' · u tijeku') : hm(m.kickoff) };
    });
    if (!blocks.length) blocks.push({ t: 'empty', text: 'Ovaj tjedan nema PL klubova u Europi.' });
    cards.push({ ...base, id: 'rezultati', title: 'REZULTATI', titleRight: 'PL KLUBOVI U EUROPI', blocks, foot: `${state}izvor: UEFA` });
  }

  // 4. minutes and rotation
  {
    const blocks = [], mn = r.minutes;
    const grp = (title, right, rows) => { if (rows.length) { blocks.push({ t: 'sub', text: title, right }); rows.forEach((x) => blocks.push(x)); } };
    grp('RANO IZAŠLI', 'starteri zamijenjeni prije 60′', mn.early.map((p) => ({ t: 'row', tag: p.comp, main: p.name, club: p.club, note: `izašao protiv ${p.opp} · ${owners(p.owners)}`, pts: p.offMin + '′' })));
    grp('NA KLUPI CIJELU UTAKMICU', 'najviše vlasnika u Suzama', mn.bench.map((p) => ({ t: 'row', tag: p.comp, main: p.name, club: p.club, note: `u zapisniku, nije ulazio · ${owners(p.owners)}`, pts: '0′' })));
    grp('KRATKE MINUTE', 'ušli s klupe', mn.short.map((p) => ({ t: 'row', tag: p.comp, main: p.name, club: p.club, note: `ušao u ${p.onMin}′ · ${owners(p.owners)}`, pts: p.minutes + '′' })));
    grp('FPL ZASTAVICE', 'ozljede i upitnici', mn.flags.map((p) => ({ t: 'row', tag: p.comp || undefined, main: p.name, club: p.club, note: `${p.news} · ${owners(p.owners)}`, pts: p.chance == null ? '?' : p.chance + '%', dark: true })));
    if (!blocks.length) blocks.push({ t: 'empty', text: 'Ništa za prijaviti.' });
    cards.push({ ...base, id: 'minute', title: 'MINUTE I ROTACIJA', titleRight: 'PRED VIKEND', blocks, foot: `${state}razlog izlaska nije poznat` });
  }
  return cards;
}
