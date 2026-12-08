// 랭킹 화면: 상위 N% + 깬 단계 분포(막대 10개) + TOP 10 표 (다른 게임과 같은 모양)
import { el, formatNum, kstDateLabel } from './util.js';

const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); return n; };

export function renderBoard(root, board, { my = null, myTeam = null, scopeLabel = '' } = {}) {
  root.replaceChildren();
  if (!board || board.total === 0) {
    root.append(el('div', { class: 'board-empty' },
      el('div', { class: 'big', text: '🏁' }),
      el('div', { text: '아직 기록이 없어요' }),
      el('div', { class: 'sub', text: '1단계부터 해서 첫 기록의 주인공이 되어 보세요!' })));
    return;
  }
  const head = el('div', { class: 'board-head' });
  if (my && board.my_rank) {
    const pct = Math.max(1, Math.ceil(board.my_rank / board.total * 100));
    head.append(
      board.total === 1
        ? el('div', { class: 'pct first' }, el('b', { text: '🎉 첫 기록!' }))
        : el('div', { class: 'pct' }, el('span', { class: 'pct-label', text: board.my_rank === 1 ? '🏆 상위' : '상위' }), el('b', { text: `${pct}%` })),
      el('div', { class: 'rank-line', text: `${scopeLabel} 기록 ${formatNum(board.total)}개 중 ${formatNum(board.my_rank)}등` }),
    );
  } else {
    head.append(el('div', { class: 'rank-line', text: `${scopeLabel} 기록 ${formatNum(board.total)}개 · 최고 ${board.max}단계` }));
  }
  root.append(head);
  const body = el('div', { class: 'board-body' });
  body.append(histogram(board, my), table(board, myTeam, my));
  root.append(body);
}

// 깬 단계 1~10: 막대 하나가 단계 하나
function histogram(board, my) {
  const wrap = el('div', { class: 'hist card-inner' });
  wrap.append(el('div', { class: 'card-title', text: '몇 단계까지 깼나 · 막대 = 기록 수' }));
  const W = 640, H = 230, L = 16, R = 624, T = 34, B = 188, n = 10;
  const counts = new Map(board.bins.map((x) => [x.b, x.c]));
  const maxC = Math.max(1, ...board.bins.map((x) => x.c));
  const bw = (R - L) / n;
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'hist-svg', role: 'img', 'aria-label': '깬 단계 분포 막대그래프' });
  for (const f of [0.5, 1]) svg.append(svgEl('line', { x1: L, x2: R, y1: B - (B - T) * f, y2: B - (B - T) * f, class: 'grid' }));
  const tip = el('div', { class: 'tip', hidden: true });
  for (let k = 1; k <= n; k++) {
    const c = counts.get(k) || 0, b = k - 1;
    const x = L + b * bw + 3, w = bw - 6;
    const h = c ? Math.max(4, (c / maxC) * (B - T)) : 0;
    if (h) {
      const r = Math.min(5, w / 2), y = B - h;
      const d = `M${x},${B} L${x},${y + r} Q${x},${y} ${x + r},${y} L${x + w - r},${y} Q${x + w},${y} ${x + w},${y + r} L${x + w},${B} Z`;
      svg.append(svgEl('path', { d, class: my && my.stages === k ? 'bar mine' : 'bar' }));
    }
    const hit = svgEl('rect', { x: L + b * bw, y: T - 10, width: bw, height: B - T + 10, class: 'hit' });
    const show = () => { tip.textContent = `${k}단계 · ${c}개`; tip.hidden = false; tip.style.left = `${((L + b * bw + bw / 2) / W) * 100}%`; };
    hit.addEventListener('pointerenter', show); hit.addEventListener('pointerdown', show);
    hit.addEventListener('pointerleave', () => { tip.hidden = true; });
    svg.append(hit);
    const t = svgEl('text', { x: L + b * bw + bw / 2, y: B + 24, class: 'tick', 'text-anchor': 'middle' }); t.textContent = String(k);
    svg.append(t);
  }
  svg.append(svgEl('line', { x1: L, x2: R, y1: B, y2: B, class: 'axis' }));
  const lo = svgEl('text', { x: R, y: H - 4, class: 'tick dim', 'text-anchor': 'end' }); lo.textContent = '단계 →';
  svg.append(lo);
  wrap.append(el('div', { class: 'hist-box' }, svg, tip));
  return wrap;
}

function table(board, myTeam, my) {
  const wrap = el('div', { class: 'top card-inner' });
  wrap.append(el('div', { class: 'card-title', text: 'TOP 10' }));
  const tb = el('table', { class: 'top-table' });
  tb.append(el('thead', {}, el('tr', {}, el('th', { text: '순위' }), el('th', { text: '팀' }), el('th', { text: '단계' }), el('th', { text: '시간' }), el('th', { text: '날짜' }))));
  const body = el('tbody');
  const medal = ['🥇', '🥈', '🥉'];
  let markedMine = false;
  for (const r of board.top) {
    const mine = !markedMine && my && myTeam && r.team === myTeam && r.stages === my.stages && Math.abs(r.time - my.time) < 0.06;
    if (mine) markedMine = true;
    body.append(el('tr', { class: mine ? 'mine' : '' },
      el('td', { class: 'rk', text: medal[r.rank - 1] || String(r.rank) }),
      el('td', { class: 'tm', text: r.team }),
      el('td', { class: 'sc', text: `${r.stages}단계${r.stages >= 10 ? ' 👑' : ''}` }),
      el('td', { class: 'stg', text: `${r.time.toFixed(1)}초` }),
      el('td', { class: 'dt', text: kstDateLabel(r.at) }),
    ));
  }
  tb.append(body);
  wrap.append(tb);
  return wrap;
}
