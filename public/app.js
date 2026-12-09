import { buildCards, weekLabel } from './cards.js';
import { renderCard, loadFonts } from './render.js';

const $ = (id) => document.getElementById(id);
let current = null, canvases = [];

const toBlob = (cv) => new Promise((res) => cv.toBlob(res, 'image/png'));
const fileName = (card, r) => `suze-europa-${r.week.from}-${card.id}.png`;

function save(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// Minimal store-only zip, so the desktop download needs no library.
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (u8) => { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name), crc = crc32(f.data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true);
    local.setUint32(14, crc, true); local.setUint32(18, f.data.length, true); local.setUint32(22, f.data.length, true); local.setUint16(26, name.length, true);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true);
    cen.setUint32(16, crc, true); cen.setUint32(20, f.data.length, true); cen.setUint32(24, f.data.length, true); cen.setUint16(28, name.length, true); cen.setUint32(42, offset, true);
    parts.push(local, name, f.data); central.push(cen, name);
    offset += 30 + name.length + f.data.length;
  }
  const size = central.reduce((a, p) => a + p.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], { type: 'application/zip' });
}

async function downloadAll() {
  const r = current;
  const blobs = await Promise.all(canvases.map((c) => toBlob(c.cv)));
  const files = blobs.map((b, i) => new File([b], fileName(canvases[i].card, r), { type: 'image/png' }));
  const touch = matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare && navigator.canShare({ files })) {
    try { await navigator.share({ files }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const data = await Promise.all(blobs.map(async (b, i) => ({ name: files[i].name, data: new Uint8Array(await b.arrayBuffer()) })));
  save(zip(data), `suze-europa-${r.week.from}.zip`);
}

function fullTable(r) {
  const tb = $('rows'); tb.textContent = '';
  for (const m of r.table) {
    const tr = document.createElement('tr');
    const cell = (text, href) => { const td = document.createElement('td'); if (href) { const a = document.createElement('a'); a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = text; td.append(a); } else td.textContent = text; tr.append(td); };
    const link = `https://fantasy.premierleague.com/entry/${m.entry}/event/${r.gw}`;
    cell(m.rank); cell(m.name, link); cell(m.team, link);
    cell(m.armband ? `${m.armband.name} ${m.armband.points * 2}` : (m.captain ? `${m.captain} –` : '–'));
    cell(`${m.played}/${m.squad}`); cell(m.points);
    tb.append(tr);
  }
  $('full').hidden = !r.table.length || !r.started;
}

async function load(week) {
  $('status').textContent = 'Učitavam…'; $('all').disabled = true;
  try {
    const res = await fetch('/api/report' + (week ? `?week=${week}` : ''));
    const r = await res.json();
    if (!res.ok || r.error) throw new Error(r.error || res.status);
    current = r;
    await loadFonts();
    const host = $('cards'); host.textContent = ''; canvases = [];
    for (const card of buildCards(r)) {
      const cv = renderCard(card);
      cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', card.title);
      const fig = document.createElement('figure'), cap = document.createElement('figcaption'), b = document.createElement('button');
      b.type = 'button'; b.textContent = 'PNG'; b.setAttribute('aria-label', `Preuzmi sliku: ${card.title}`);
      b.onclick = async () => save(await toBlob(cv), fileName(card, r));
      cap.append(b); fig.append(cv, cap); host.append(fig);
      canvases.push({ card, cv });
    }
    fullTable(r);
    $('week').textContent = `EUROPSKI TJEDAN · ${weekLabel(r)}`;
    $('status').textContent = r.final ? `Konačno · momčadi iz ${r.gw}. kola` : r.started ? 'Privremeno, utakmice još traju ili nisu sve odigrane.' : 'Utakmice ovog tjedna još nisu počele.';
    $('all').disabled = false;
    history.replaceState(null, '', week ? `?week=${week}` : location.pathname);
  } catch (e) {
    $('status').textContent = 'Nešto je pošlo po zlu: ' + e.message;
  }
}

$('prev').onclick = () => current && load(current.week.prev);
$('next').onclick = () => current && load(current.week.next);
$('all').onclick = downloadAll;
load(new URLSearchParams(location.search).get('week'));
