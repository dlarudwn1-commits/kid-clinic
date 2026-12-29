// 공공자료를 새로 받을 때마다, 진료 시간이나 전화번호가 바뀐 곳을 적어 둔다.
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** @returns {{date, id, name, addr, hours:[요일 번호, 전, 뒤][], tel:[전, 뒤]|null}[]} */
export function diffRows(before, after, date) {
  const old = new Map(before.map((r) => [r[0], r]));
  return after.flatMap((r) => {
    const o = old.get(r[0]);
    if (!o) return [];
    const hours = r[6].flatMap((h, i) => (same(h, o[6][i]) ? [] : [[i, o[6][i], h]]));
    const tel = o[2] && r[2] && o[2] !== r[2] ? [o[2], r[2]] : null;
    return hours.length || tel ? [{ date, id: r[0], name: r[1], addr: r[5], hours, tel }] : [];
  });
}

/** 60일치만 남긴다. */
export function keepRecent(log, date) {
  const from = new Date(Date.parse(date) - 60 * 864e5).toISOString().slice(0, 10);
  return log.filter((c) => c.date >= from);
}
