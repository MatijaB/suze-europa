// Draws one card model onto a 1080px-wide canvas in a 2000s European-night broadcast style.
export const W = 1080;
const M = 32, FONT = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif';
const C = { ink: '#06103f', white: '#ffffff', cyan: '#9fd8ff', soft: '#c5cde0', silver: '#dfe5f2', LP: '#9fd8ff', EL: '#ffa64d', KL: '#6fe39a' };
const H = { header: 176, bar: 86, cols: 56, row: 100, gap: 6, sub: 66, subTop: 22, match: 122, tiles: 168, tilesTop: 24, empty: 140, footer: 92 };
const font = (px, w = 700, it = false) => `${it ? 'italic ' : ''}${w} ${px}px ${FONT}`;

export async function loadFonts() {
  if (!document.fonts) return;
  await Promise.all(['500 20px', '700 20px', 'italic 700 20px', 'italic 800 20px', '800 20px'].map((f) => document.fonts.load(`${f} "Barlow Condensed"`).catch(() => {})));
}

const blockH = (b) => ({ cols: H.cols, row: H.row + H.gap, sub: H.sub + H.subTop + H.gap, match: H.match + H.gap, tiles: H.tiles + H.tilesTop, empty: H.empty }[b.t] || 0);

function fit(ctx, text, max) {
  text = String(text ?? '');
  if (ctx.measureText(text).width <= max) return text;
  while (text.length > 1 && ctx.measureText(text + '…').width > max) text = text.slice(0, -1);
  return text.trimEnd() + '…';
}
function silver(ctx, x, y, w, h) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#f6f8fc'); g.addColorStop(0.55, '#b9c1d2'); g.addColorStop(1, '#8a93aa');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}
function chip(ctx, tag, x, y) {
  ctx.fillStyle = C[tag] || C.silver; ctx.fillRect(x, y, 52, 34);
  ctx.fillStyle = C.ink; ctx.font = font(26, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(tag, x + 26, y + 18); ctx.textAlign = 'left';
  return 52 + 12;
}
function logo(ctx, x, y, size) {
  const s = size / 26;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = C.silver; ctx.strokeStyle = '#8792ad'; ctx.lineWidth = 0.6;
  const star = new Path2D('M12 1.5l2.9 6.6 7.1.7-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 8.8l7.1-.7z');
  ctx.fill(star); ctx.stroke(star);
  const tear = new Path2D('M20.5 14c-1.7 2.7-3.1 4.8-3.1 6.8a3.1 3.1 0 0 0 6.2 0c0-2-1.4-4.1-3.1-6.8z');
  ctx.fillStyle = '#5fd0ff'; ctx.strokeStyle = C.ink; ctx.lineWidth = 0.9; ctx.fill(tear); ctx.stroke(tear);
  ctx.restore();
}
function rowBg(ctx, y, h) {
  ctx.fillStyle = 'rgba(255,255,255,0.09)'; ctx.fillRect(M, y, W - 2 * M, h);
  ctx.fillStyle = 'rgba(159,216,255,0.4)'; ctx.fillRect(M, y + h - 2, W - 2 * M, 2);
}
function ptsBox(ctx, text, x, y, w, h, dark) {
  if (dark) { ctx.fillStyle = C.ink; ctx.fillRect(x, y, w, h); ctx.strokeStyle = C.silver; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2); }
  else silver(ctx, x, y, w, h);
  ctx.fillStyle = dark ? C.white : C.ink; ctx.font = font(52, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(text), x + w / 2, y + h / 2 + 3); ctx.textAlign = 'left';
}

const draw = {
  cols(ctx, b, y) {
    ctx.font = font(26, 700); ctx.fillStyle = C.cyan; ctx.textBaseline = 'middle';
    let right = W - M - 28;
    for (const c of [...b.cols].reverse()) {
      if (c.grow) { ctx.textAlign = 'left'; ctx.fillText(c.label, M + 28 + (c.indent || 0), y + 30); }
      else { ctx.textAlign = 'center'; ctx.fillText(c.label, right - c.w / 2, y + 30); right -= c.w; }
    }
    ctx.textAlign = 'left';
  },
  row(ctx, b, y) {
    rowBg(ctx, y, H.row);
    let x = M + 28, right = W - M - 28;
    if (b.pts !== undefined) { ptsBox(ctx, b.pts, right - 112, y + 14, 112, H.row - 28, b.dark); right -= 112 + 8; }
    ctx.textBaseline = 'middle';
    for (const c of [...(b.cells || [])].reverse()) {
      ctx.font = font(36, 500); ctx.fillStyle = C.silver; ctx.textAlign = 'center';
      ctx.fillText(String(c.text), right - c.w / 2, y + H.row / 2 + 2); right -= c.w;
    }
    ctx.textAlign = 'left';
    if (b.rank !== undefined) { ctx.font = font(46, 800, true); ctx.fillStyle = C.cyan; ctx.fillText(String(b.rank), x, y + H.row / 2 + 2); x += 74; }
    const maxW = right - x - 12, y1 = b.note ? y + 34 : y + H.row / 2 + 2;
    let nx = x;
    if (b.tag) nx += chip(ctx, b.tag, x, y1 - 19);
    ctx.font = font(43, 700); ctx.fillStyle = C.white;
    const clubW = b.club ? 78 : 0;
    const name = fit(ctx, b.main, maxW - (nx - x) - clubW);
    ctx.fillText(name, nx, y1 + 1);
    if (b.club) { const nw = ctx.measureText(name).width; ctx.font = font(28, 500); ctx.fillStyle = C.cyan; ctx.fillText(b.club, nx + nw + 14, y1 + 6); }
    if (b.note) { ctx.font = font(28, 500); ctx.fillStyle = C.soft; ctx.fillText(fit(ctx, b.note, maxW), x, y + 74); }
  },
  sub(ctx, b, y) {
    y += H.subTop;
    ctx.fillStyle = C.ink; ctx.fillRect(M, y, W - 2 * M, H.sub);
    ctx.fillStyle = C.cyan; ctx.fillRect(M, y, W - 2 * M, 4);
    ctx.font = font(36, 800, true); ctx.textBaseline = 'middle'; ctx.fillText(b.text, M + 28, y + H.sub / 2 + 4);
    if (b.right) { ctx.font = font(26, 500); ctx.textAlign = 'right'; ctx.fillStyle = C.soft; ctx.fillText(b.right, W - M - 28, y + H.sub / 2 + 4); ctx.textAlign = 'left'; }
  },
  match(ctx, b, y) {
    rowBg(ctx, y, H.match);
    chip(ctx, b.tag, M + 20, y + 22);
    const mid = W / 2, sw = 150, ty = y + 40;
    silver(ctx, mid - sw / 2, y + 12, sw, 58);
    ctx.fillStyle = C.ink; ctx.font = font(b.score.length > 5 ? 40 : 50, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(b.score, mid, ty + 3);
    const side = mid - sw / 2 - 20 - (M + 20 + 64);
    ctx.fillStyle = C.white;
    const team = (text, bold, max) => { let px = 44; do { ctx.font = font(px, bold ? 800 : 500); px -= 2; } while (px > 26 && ctx.measureText(text).width > max); return fit(ctx, text, max); };
    ctx.textAlign = 'right'; ctx.fillText(team(b.home, b.homePl, side), mid - sw / 2 - 20, ty + 2);
    ctx.textAlign = 'left'; ctx.fillText(team(b.away, b.awayPl, side + 30), mid + sw / 2 + 20, ty + 2);
    ctx.font = font(28, 500); ctx.fillStyle = C.silver; ctx.textAlign = 'center';
    ctx.fillText(fit(ctx, b.line, W - 2 * M - 40), mid, y + 96); ctx.textAlign = 'left';
  },
  tiles(ctx, b, y) {
    y += H.tilesTop;
    const n = b.tiles.length, gap = 16, tw = (W - 2 * M - gap * (n - 1)) / n;
    b.tiles.forEach((t, i) => {
      const x = M + i * (tw + gap);
      ctx.fillStyle = 'rgba(4,10,44,0.7)'; ctx.fillRect(x, y, tw, H.tiles - 24);
      ctx.strokeStyle = C.cyan; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, tw - 2, H.tiles - 26);
      ctx.textBaseline = 'middle';
      ctx.font = font(26, 700); ctx.fillStyle = C.cyan; ctx.fillText(t.label, x + 22, y + 30);
      ctx.font = font(42, 700); ctx.fillStyle = C.white; ctx.fillText(fit(ctx, t.value, tw - 44), x + 22, y + 74);
      ctx.font = font(28, 500); ctx.fillStyle = C.soft; ctx.fillText(fit(ctx, t.note || '', tw - 44), x + 22, y + 114);
    });
  },
  empty(ctx, b, y) {
    ctx.font = font(36, 500); ctx.fillStyle = C.soft; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(b.text, W / 2, y + H.empty / 2); ctx.textAlign = 'left';
  }
};

export function renderCard(card) {
  const h = H.header + H.bar + card.blocks.reduce((a, b) => a + blockH(b), 0) + H.footer + 10;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = h;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(W / 2, -120, 0, W / 2, -120, 1700);
  g.addColorStop(0, '#2b4fd6'); g.addColorStop(0.38, '#0b1a6b'); g.addColorStop(0.8, '#040a2c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, h);
  // header
  logo(ctx, M + 12, 36, 100);
  ctx.textBaseline = 'middle'; ctx.fillStyle = C.white; ctx.font = font(72, 800, true);
  ctx.fillText('SUZE U EUROPI', M + 132, 72);
  ctx.font = font(32, 500); ctx.fillStyle = C.cyan; ctx.fillText(fit(ctx, card.sub, W - M - 132 - M), M + 134, 124);
  // title bar
  let y = H.header;
  silver(ctx, M, y, W - 2 * M, H.bar - 12);
  ctx.fillStyle = C.ink; ctx.font = font(48, 800, true); ctx.fillText(card.title, M + 28, y + (H.bar - 12) / 2 + 4);
  if (card.titleRight) { ctx.font = font(30, 700); ctx.textAlign = 'right'; ctx.fillText(card.titleRight, W - M - 28, y + (H.bar - 12) / 2 + 4); ctx.textAlign = 'left'; }
  y += H.bar;
  for (const b of card.blocks) { draw[b.t](ctx, b, y); y += blockH(b); }
  // footer: league legend + note
  const fy = h - H.footer + 44;
  let x = M + 16;
  const names = { LP: 'Liga prvaka', EL: 'Europska liga', KL: 'Konferencijska' };
  for (const tag of card.comps || []) {
    chip(ctx, tag, x, fy - 17); x += 62;
    ctx.font = font(26, 500); ctx.fillStyle = C.soft; ctx.textBaseline = 'middle';
    ctx.fillText(names[tag], x, fy + 1); x += ctx.measureText(names[tag]).width + 22;
  }
  if (card.foot) { ctx.font = font(26, 500); ctx.fillStyle = C.soft; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(fit(ctx, card.foot, W - M - 16 - x), W - M - 16, fy + 1); ctx.textAlign = 'left'; }
  return cv;
}
