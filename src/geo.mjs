const rad = (d) => (d * Math.PI) / 180;

/** 두 곳 사이 직선거리(km) */
export function distance(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export const inKorea = (p) => p.lat > 33 && p.lat < 38.7 && p.lon > 124.5 && p.lon < 132;

// 자료를 0.25도 칸으로 나눠 내 둘레의 칸만 내려받는다.
const SIZE = 0.25;
export const cellOf = (p) => `${Math.floor(p.lat / SIZE)}_${Math.floor(p.lon / SIZE)}`;
export function cellsAround(p, ring = 1) {
  const [y, x] = [Math.floor(p.lat / SIZE), Math.floor(p.lon / SIZE)];
  const out = [];
  for (let dy = -ring; dy <= ring; dy += 1) for (let dx = -ring; dx <= ring; dx += 1) out.push(`${y + dy}_${x + dx}`);
  return out;
}

export const kmText = (km) => (km < 0.95 ? `${Math.max(Math.round(km * 10) * 100, 100)}m` : `${km < 10 ? km.toFixed(1) : Math.round(km)}km`);
