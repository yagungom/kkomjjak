// 우리 기기 기록 + 랭킹 데이터 형식 통일 (온라인 응답과 같은 모양)
//  기록 1개 = 1단계부터 한 판: { team, mode(normal/kid), input(camera/touch), players, stages(깬 단계), time(초), log(단계별 초) }
//  순위: 깬 단계가 많을수록 위, 같으면 걸린 시간이 짧을수록 위
import { store, periodStart, uid } from './util.js';

const KEY = 'km.records.v1';
const MAX = 1500;

export function loadLocal() {
  const arr = store.get(KEY, []);
  return Array.isArray(arr) ? arr.filter((r) => r && typeof r.stages === 'number' && typeof r.time === 'number') : [];
}

export function addLocal(rec) {
  const arr = loadLocal();
  const row = { id: uid(), ts: Date.now(), ...rec };
  arr.push(row);
  if (arr.length > MAX) arr.splice(0, arr.length - MAX);
  store.set(KEY, arr);
  return row;
}

export function clearLocal() { store.remove(KEY); }

const better = (a, b) => b.stages - a.stages || a.time - b.time;   // 정렬용: 앞이 더 잘한 기록
const ahead = (r, st, t) => r.stages > st || (r.stages === st && r.time < t);

export function buildBoard(rows, my = null) {
  const sorted = [...rows].sort((a, b) => better(a, b) || a.ts - b.ts);
  const binMap = new Map();
  for (const r of rows) binMap.set(r.stages, (binMap.get(r.stages) || 0) + 1);
  const bins = [...binMap.entries()].sort((a, b) => a[0] - b[0]).map(([b, c]) => ({ b, c }));
  // 순위 = 나보다 잘한 기록 수 + 1 (단계·시간이 같으면 공동 순위)
  const top = sorted.slice(0, 10).map((r) => ({ rank: sorted.filter((x) => ahead(x, r.stages, r.time)).length + 1, team: r.team, stages: r.stages, time: r.time, players: r.players, at: r.ts }));
  const myRank = my ? sorted.filter((r) => ahead(r, my.stages, my.time)).length + 1 : null;
  return { total: rows.length, max: sorted[0]?.stages || 0, top, bins, my_rank: myRank };
}

export function localBoard({ mode, input, period, my = null }) {
  const from = periodStart(period);
  return buildBoard(loadLocal().filter((r) => r.mode === mode && r.input === input && r.ts >= from), my);
}

// 온라인 응답 정규화 (시간: 0.1초 단위 → 초, 날짜 문자열 → ms)
export function normalizeOnline(data) {
  if (!data || typeof data !== 'object') return null;
  return {
    total: Number(data.total) || 0,
    max: Number(data.max) || 0,
    top: Array.isArray(data.top) ? data.top.map((t) => ({ ...t, stages: Number(t.stages), time: Number(t.time) / 10, at: Date.parse(t.at) || Date.now() })) : [],
    bins: Array.isArray(data.bins) ? data.bins.map((x) => ({ b: Number(x.b), c: Number(x.c) })) : [],
    my_rank: data.my_rank == null ? null : Number(data.my_rank),
  };
}
