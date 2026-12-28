// 진료 시간 계산. hours는 [월,화,수,목,금,토,일,공휴일] 순서의 [시작분, 끝분] 또는 null.
// 끝이 시작보다 이르거나 24시를 넘으면 다음 날까지 이어지는 진료로 본다.

// 관공서 공휴일. 해마다 새로 적는다(2027년 1분기까지).
export const HOLIDAYS = new Set(['2026-12-25', '2027-01-01', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09', '2027-03-01']);

export function parseTime(s) {
  const m = String(s ?? '').trim().padStart(4, '0').match(/^(\d{2})(\d{2})$/);
  if (!m || +m[2] > 59 || +m[1] > 30) return null;
  return +m[1] * 60 + +m[2];
}

export function parseRange(start, end) {
  if (start == null || start === '' || end == null || end === '') return null;
  const a = parseTime(start);
  let b = parseTime(end);
  if (a == null || b == null || a === b) return null; // 0000~0000처럼 뜻을 알 수 없는 값은 쓰지 않는다
  if (b < a) b += 1440;
  return [a, b];
}

/** 어느 기기에서 열어도 한국 시각으로 계산한다. */
export function kst(date) {
  const d = new Date(date.getTime() + 9 * 3600e3);
  return { ymd: d.toISOString().slice(0, 10), minute: d.getUTCHours() * 60 + d.getUTCMinutes(), weekday: (d.getUTCDay() + 6) % 7 };
}

/** 오늘 뒤로 처음 오는 공휴일 (YYYY-MM-DD) */
export const nextHoliday = (date) => [...HOLIDAYS].sort().find((d) => d > kst(date).ymd) ?? null;

export const dayIndex = ({ ymd, weekday }) => (HOLIDAYS.has(ymd) ? 7 : weekday);

/** @returns {{open:boolean, closesIn?:number, closesAt?:number, today:[number,number]|null}} */
export function status(hours, date) {
  const now = kst(date);
  const today = hours[dayIndex(now)] ?? null;
  if (today && now.minute >= today[0] && now.minute < today[1]) return { open: true, closesIn: today[1] - now.minute, closesAt: today[1], today };
  // 어젯밤에 시작해 자정을 넘긴 진료
  const before = hours[dayIndex(kst(new Date(date.getTime() - 864e5)))] ?? null;
  if (before && before[1] > 1440 && now.minute < before[1] - 1440) return { open: true, closesIn: before[1] - 1440 - now.minute, closesAt: before[1] - 1440, today };
  return { open: false, today };
}

export function clock(minute) {
  const m = minute % 1440;
  return `${minute >= 1440 && m > 0 ? '다음 날 ' : ''}${minute === 1440 ? '24' : String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
