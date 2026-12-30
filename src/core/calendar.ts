/**
 * 民用日期工具(移植自 iOS 版 AppCalendar)。
 * Swift 版固定 Asia/Shanghai 时区的公历;web 版直接用无时区的民用日期,
 * 彻底规避浏览器时区干扰。日期统一用 "yyyy-MM-dd" 字符串,字符串比较即日期比较。
 */
export interface CivilDate {
  y: number;
  m: number;
  d: number;
}

/** “现在”:上海日历下的日期 key + 小时 */
export interface Now {
  key: string;
  hour: number;
  date: CivilDate;
}

const DAY_MS = 86_400_000;
const pad2 = (n: number) => String(n).padStart(2, '0');

export function keyOf(cd: CivilDate): string {
  return `${String(cd.y).padStart(4, '0')}-${pad2(cd.m)}-${pad2(cd.d)}`;
}

export function parseKey(key: string): CivilDate | null {
  const parts = key.split('-').map(Number);
  if (parts.length !== 3 || parts.some((p) => !Number.isInteger(p) || p <= 0)) return null;
  const [y, m, d] = parts;
  if (m < 1 || m > 12) return null;
  if (d < 1 || d > lastDayOfMonth(y, m)) return null;
  return { y, m, d };
}

export function lastDayOfMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** 某月所有天(1 号到最后一天) */
export function datesInMonth(y: number, m: number): CivilDate[] {
  const out: CivilDate[] = [];
  for (let d = 1; d <= lastDayOfMonth(y, m); d++) out.push({ y, m, d });
  return out;
}

const toMs = (cd: CivilDate) => Date.UTC(cd.y, cd.m - 1, cd.d);
const fromMs = (t: number): CivilDate => {
  const dt = new Date(t);
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
};

export function addDays(cd: CivilDate, n: number): CivilDate {
  return fromMs(toMs(cd) + n * DAY_MS);
}

/** b - a 的自然日差 */
export function diffDays(a: CivilDate, b: CivilDate): number {
  return Math.round((toMs(b) - toMs(a)) / DAY_MS);
}

/** [a, b] 含首尾的天数 */
export function inclusiveDays(a: CivilDate, b: CivilDate): number {
  return diffDays(a, b) + 1;
}

/** weekday:1=周日 … 7=周六(与 Swift Calendar 一致) */
export function weekday(cd: CivilDate): number {
  return new Date(toMs(cd)).getUTCDay() + 1;
}

export function isWeekend(cd: CivilDate): boolean {
  const w = weekday(cd);
  return w === 1 || w === 7;
}

/** 上海时区的“现在” */
export function nowShanghai(): Now {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const date: CivilDate = { y: get('year'), m: get('month'), d: get('day') };
  return { key: keyOf(date), hour: get('hour'), date };
}
