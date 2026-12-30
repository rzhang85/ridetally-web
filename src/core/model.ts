/**
 * 核心模型(移植自 iOS 版 AppModel)。
 * 所有逻辑函数接受显式的 `asOf: Now`(日期 key + 小时),
 * 与 Swift 版用 Date 表示的“当前时刻”一一对应,且可测试。
 */
import {
  Now,
  addDays,
  datesInMonth,
  diffDays,
  inclusiveDays,
  isWeekend,
  keyOf,
  parseKey,
} from './calendar';
import {
  CARD_VALID_DAYS,
  CardTier,
  TierRaw,
  bestCard,
  cardCost,
  cashCost,
  tier,
} from './card';
import { HolidayStore } from './holidays';

// MARK: - 状态数据(与 iOS 版 ridetally-state.json 完全同构)

export type AppearanceMode = 'system' | 'light' | 'dark';

export interface AppSettings {
  /** 单程通勤票价(元) */
  fare: number;
  /** 每天通勤乘次(去 + 回) */
  tripsPerDay: number;
  /** 预计每月周末个人出行乘次(用于购卡建议) */
  expectedWeekendRides: number;
  /** 日历每周起始日:true = 周一,false = 周日 */
  weekStartsOnMonday: boolean;
  /** 早通勤完成时间(点) */
  morningDoneHour: number;
  /** 晚通勤完成时间(点) */
  eveningDoneHour: number;
  appearanceMode: AppearanceMode;
}

export const defaultSettings = (): AppSettings => ({
  fare: 5,
  tripsPerDay: 2,
  expectedWeekendRides: 4,
  weekStartsOnMonday: true,
  morningDoneHour: 9,
  eveningDoneHour: 19,
  appearanceMode: 'system',
});

/** 某一天的用户标注 */
export interface DayRecord {
  /** 这天请假/休假(仅工作日有意义) */
  leave?: boolean;
  /** 通勤之外的额外出行次数 */
  weekendRides?: number;
}

export interface CardState {
  tier: TierRaw;
  /** 购卡日期(有效期从首次使用日起算) */
  startDateKey: string;
  /** 剩余次数手动校准值(正=加,负=减) */
  adjustment: number;
}

export interface AppState {
  settings: AppSettings;
  dayRecords: Record<string, DayRecord>;
  cardActive: boolean;
  card: CardState;
}

export function defaultState(todayKey: string): AppState {
  return {
    settings: defaultSettings(),
    dayRecords: {},
    cardActive: false,
    card: { tier: 'rides45', startDateKey: todayKey, adjustment: 0 },
  };
}

// MARK: - 派生数据

export type DayType =
  | { kind: 'workday' }
  | { kind: 'weekend' }
  | { kind: 'holidayOff'; name: string }
  | { kind: 'makeupWork'; name: string };

export interface DayInfo {
  key: string;
  type: DayType;
  isWorkday: boolean;
  leave: boolean;
  weekendRides: number;
  isToday: boolean;
}

export interface MonthStats {
  year: number;
  month: number;
  workdays: number;
  leaveDays: number;
  commuteDays: number;
  pastCommuteDays: number;
  remainingCommuteDays: number;
  remainingCommuteTrips: number;
}

export interface CardStats {
  tier: CardTier;
  purchaseDateKey: string;
  /** 首次使用日;null = 尚未使用 */
  firstUseKey: string | null;
  /** 有效期最后一天(首次使用日 + 30);null = 未开始使用 */
  expiryDateKey: string | null;
  daysRemaining: number | null;
  expired: boolean;
  ridesUsed: number;
  /** 剩余乘次;已过期时 = 作废次数 */
  remaining: number;
  windowCommuteTripsLeft: number;
  windowRestDaysLeft: number;
  remainingCommuteTripsThisMonth: number;
  /** 多余可乘次数 = 剩余 - 窗口内剩余通勤乘次(过期为 0) */
  weekendAvailable: number;
}

export interface PurchaseAdvice {
  windowStartKey: string;
  windowEndKey: string;
  commuteRides: number;
  weekendRides: number;
  expectedRides: number;
  cashCost: number;
  bestTier: CardTier;
  cardCost: number;
  shouldBuyCard: boolean;
  /** 两种方案差价(正数 = 省的钱) */
  savings: number;
}

export interface PurchaseTiming {
  advice: PurchaseAdvice;
  /** 建议购卡日 */
  startKey: string;
  /** 锚点日(今天或当前卡到期次日) */
  anchorKey: string;
  isDelayed: boolean;
  delaySavings: number;
}

export interface MonthlyReport {
  year: number;
  month: number;
  workdays: number;
  leaveDays: number;
  commuteDays: number;
  commuteTrips: number;
  extraRides: number;
  cashEstimate: number;
  /** 合计乘次 */
  totalRides: number;
}

// MARK: - 模型

export class AppModel {
  settings: AppSettings;
  dayRecords: Record<string, DayRecord>;
  cardActive: boolean;
  card: CardState;
  readonly holidays: HolidayStore;
  /** 任何 mutation 后调用(由外层接线到存档 + UI 刷新) */
  onChange: (() => void) | null = null;

  constructor(holidays: HolidayStore, state?: AppState) {
    this.holidays = holidays;
    const s = state ?? defaultState('2000-01-01');
    this.settings = s.settings;
    this.dayRecords = s.dayRecords;
    this.cardActive = s.cardActive;
    this.card = s.card;
  }

  state(): AppState {
    return {
      settings: this.settings,
      dayRecords: this.dayRecords,
      cardActive: this.cardActive,
      card: this.card,
    };
  }

  private save() {
    this.onChange?.();
  }

  /** 整体替换状态(用于导入 JSON) */
  replaceState(s: AppState) {
    this.settings = s.settings;
    this.dayRecords = s.dayRecords;
    this.cardActive = s.cardActive;
    this.card = s.card;
    this.save();
  }

  updateSettings(s: AppSettings) {
    this.settings = s;
    this.save();
  }

  updateCard(c: CardState) {
    this.card = c;
    this.save();
  }

  setCardActive(active: boolean) {
    this.cardActive = active;
    this.save();
  }

  /** 标记/取消请假(仅工作日有效) */
  setLeave(key: string, value: boolean) {
    if (!this.isWorkday(key)) return;
    this.dayRecords[key] = { ...this.dayRecords[key], leave: value };
    this.save();
  }

  /** 记录通勤之外的出行次数(任何日期) */
  setWeekendRides(key: string, value: number) {
    this.dayRecords[key] = { ...this.dayRecords[key], weekendRides: Math.max(0, value) };
    this.save();
  }

  // MARK: 日历判断

  /** 是否工作日:调休补班(isOffDay=false)算工作日,法定假日不算 */
  isWorkday(key: string): boolean {
    const h = this.holidays.holiday(key);
    if (h) return !h.isOffDay;
    const d = parseKey(key);
    if (!d) return false;
    return !isWeekend(d);
  }

  dayType(key: string): DayType {
    const h = this.holidays.holiday(key);
    if (h) {
      return h.isOffDay
        ? { kind: 'holidayOff', name: h.name }
        : { kind: 'makeupWork', name: h.name };
    }
    const d = parseKey(key);
    if (!d) return { kind: 'weekend' };
    return isWeekend(d) ? { kind: 'weekend' } : { kind: 'workday' };
  }

  dayInfo(key: string, today?: Now): DayInfo {
    const rec = this.dayRecords[key];
    return {
      key,
      type: this.dayType(key),
      isWorkday: this.isWorkday(key),
      leave: rec?.leave ?? false,
      weekendRides: rec?.weekendRides ?? 0,
      isToday: today ? today.key === key : false,
    };
  }

  /** asOf 当天已完成的通勤乘次(按设置的早/晚完成时间点推算) */
  completedTripsToday(asOf: Now): number {
    let done = 0;
    if (asOf.hour >= this.settings.morningDoneHour) done = 1;
    if (asOf.hour >= this.settings.eveningDoneHour) done = this.settings.tripsPerDay;
    return Math.min(done, this.settings.tripsPerDay);
  }

  // MARK: 月度统计

  monthStats(year: number, month: number, asOf: Now): MonthStats {
    const asOfKey = asOf.key;
    const keys = datesInMonth(year, month).map(keyOf);
    const workdayKeys = keys.filter((k) => this.isWorkday(k));
    const leaveKeys = workdayKeys.filter((k) => this.dayRecords[k]?.leave === true);
    const commuteKeys = workdayKeys.filter((k) => this.dayRecords[k]?.leave !== true);
    const pastKeys = commuteKeys.filter((k) => k < asOfKey);

    // 剩余 = 未来整天天数 + 今天未完成的部分(按时间递减)
    let remainingDays = commuteKeys.filter((k) => k > asOfKey).length;
    let remainingTrips = remainingDays * this.settings.tripsPerDay;
    if (commuteKeys.includes(asOfKey)) {
      const leftToday = this.settings.tripsPerDay - this.completedTripsToday(asOf);
      if (leftToday > 0) {
        remainingDays += 1;
        remainingTrips += leftToday;
      }
    }

    return {
      year,
      month,
      workdays: workdayKeys.length,
      leaveDays: leaveKeys.length,
      commuteDays: commuteKeys.length,
      pastCommuteDays: pastKeys.length,
      remainingCommuteDays: remainingDays,
      remainingCommuteTrips: remainingTrips,
    };
  }

  // MARK: 次卡统计

  /** 某天是否产生了次卡使用(通勤未请假,或有额外出行记录) */
  private isUsageDay(key: string): boolean {
    const rec = this.dayRecords[key];
    if ((rec?.weekendRides ?? 0) > 0) return true;
    return this.isWorkday(key) && rec?.leave !== true;
  }

  /** 从 startKey 起往后找第一个可用日(未使用卡的有效期预估起点) */
  private projectedFirstUseKey(fromKey: string): string | null {
    let current = parseKey(fromKey);
    if (!current) return null;
    for (let i = 0; i < CARD_VALID_DAYS; i++) {
      const key = keyOf(current);
      if (this.isUsageDay(key)) return key;
      current = addDays(current, 1);
    }
    return null;
  }

  /**
   * 次卡使用情况。
   * 有效期 = 首次使用日(含)起 31 个自然日;已用乘次只累计有效期内;
   * 超过有效期后卡过期,剩余乘次视为作废。
   */
  cardStats(asOf: Now): CardStats | null {
    if (!this.cardActive) return null;
    const asOfKey = asOf.key;
    const purchaseKey = this.card.startDateKey;
    const t = tier(this.card.tier);

    // 找首次使用日(购卡日当天起,含周末出行)
    let firstUseKey: string | null = null;
    if (purchaseKey <= asOfKey) {
      let current = parseKey(purchaseKey);
      if (current) {
        while (true) {
          const key = keyOf(current);
          if (this.isUsageDay(key)) {
            firstUseKey = key;
            break;
          }
          if (!(key < asOfKey)) break;
          current = addDays(current, 1);
        }
      }
    }

    // 未使用:有效期还没开始,按“假设从下一个可用日开始用”预估窗口
    if (!firstUseKey) {
      const remaining = Math.max(0, t.rides + this.card.adjustment);
      let projectedCommute = 0;
      let projectedRestDays = 0;
      const start = purchaseKey > asOfKey ? purchaseKey : asOfKey;
      const psKey = this.projectedFirstUseKey(start);
      const psDate = psKey ? parseKey(psKey) : null;
      if (psKey && psDate) {
        const pEndKey = keyOf(addDays(psDate, CARD_VALID_DAYS - 1));
        // asOf 用预估起点当天 0 点,与 Swift 版一致(当天不减已完成乘次)
        projectedCommute = this.commuteTrips(psKey, pEndKey, { key: psKey, hour: 0, date: psDate });
        projectedRestDays = this.restDays(psKey, pEndKey);
      }
      return {
        tier: t,
        purchaseDateKey: purchaseKey,
        firstUseKey: null,
        expiryDateKey: null,
        daysRemaining: null,
        expired: false,
        ridesUsed: 0,
        remaining,
        windowCommuteTripsLeft: projectedCommute,
        windowRestDaysLeft: projectedRestDays,
        remainingCommuteTripsThisMonth: 0,
        weekendAvailable: Math.max(0, remaining - projectedCommute),
      };
    }

    // 有效期最后一天 = 首次使用日 + 30
    const useDate = parseKey(firstUseKey)!;
    const expiryDate = addDays(useDate, CARD_VALID_DAYS - 1);
    const expiryKey = keyOf(expiryDate);
    const expired = asOfKey > expiryKey;
    const windowEndKey = asOfKey < expiryKey ? asOfKey : expiryKey;

    // 累计有效期内已用乘次(当天按时间只算已完成部分)
    let used = 0;
    let current = useDate;
    while (true) {
      const key = keyOf(current);
      const rec = this.dayRecords[key];
      if (this.isWorkday(key) && rec?.leave !== true) {
        used += key === asOfKey ? this.completedTripsToday(asOf) : this.settings.tripsPerDay;
      }
      if (rec) used += rec.weekendRides ?? 0;
      if (!(key < windowEndKey)) break;
      current = addDays(current, 1);
    }

    const windowCommute = expired ? 0 : this.commuteTrips(asOfKey, expiryKey, asOf);
    const windowRestDays = expired ? 0 : this.restDays(asOfKey, expiryKey);

    // 本月剩余通勤乘次,但不计入有效期之后的部分
    const monthDays = datesInMonth(asOf.date.y, asOf.date.m);
    const monthEndKey = keyOf(monthDays[monthDays.length - 1]);
    const windowEndMonth = expiryKey < monthEndKey ? expiryKey : monthEndKey;
    const commuteInWindow = expired ? 0 : this.commuteTrips(asOfKey, windowEndMonth, asOf);

    const remaining = Math.max(0, t.rides - used + this.card.adjustment);
    const daysRemaining = expired ? 0 : diffDays(asOf.date, expiryDate);

    return {
      tier: t,
      purchaseDateKey: purchaseKey,
      firstUseKey,
      expiryDateKey: expiryKey,
      daysRemaining,
      expired,
      ridesUsed: used,
      remaining,
      windowCommuteTripsLeft: windowCommute,
      windowRestDaysLeft: windowRestDays,
      remainingCommuteTripsThisMonth: commuteInWindow,
      weekendAvailable: expired ? 0 : Math.max(0, remaining - windowCommute),
    };
  }

  /** [fromKey, toKey] 范围内的休息日数(非工作日) */
  private restDays(fromKey: string, toKey: string): number {
    if (fromKey > toKey) return 0;
    let current = parseKey(fromKey);
    if (!current) return 0;
    let days = 0;
    while (true) {
      const key = keyOf(current);
      if (!this.isWorkday(key)) days += 1;
      if (!(key < toKey)) break;
      current = addDays(current, 1);
    }
    return days;
  }

  /**
   * [fromKey, toKey] 范围内的通勤乘次(工作日且未请假)。
   * asOf 用于当起点就是 asOf 当天时,扣除当天已完成的乘次。
   */
  private commuteTrips(fromKey: string, toKey: string, asOf: Now): number {
    if (fromKey > toKey) return 0;
    let current = parseKey(fromKey);
    if (!current) return 0;
    let trips = 0;
    while (true) {
      const key = keyOf(current);
      if (this.isWorkday(key) && this.dayRecords[key]?.leave !== true) {
        trips += this.settings.tripsPerDay;
      }
      if (!(key < toKey)) break;
      current = addDays(current, 1);
    }
    if (
      fromKey === asOf.key &&
      this.isWorkday(asOf.key) &&
      this.dayRecords[asOf.key]?.leave !== true
    ) {
      trips = Math.max(0, trips - this.completedTripsToday(asOf));
    }
    return trips;
  }

  // MARK: 购卡建议

  /**
   * 滚动 31 天窗口购卡建议(窗口 = 次卡有效期,可跨月)。
   * 通勤乘次按窗口内工作日精确计算;周末按“每月预计次数”按天数比例折算;
   * 现金(储值卡满90打9折)按自然月拆段,每段独立结算。
   */
  purchaseAdvice(startKey: string, asOf: Now): PurchaseAdvice | null {
    const start = parseKey(startKey);
    if (!start) return null;
    const endKey = keyOf(addDays(start, CARD_VALID_DAYS - 1));

    const commuteRides = this.commuteTrips(startKey, endKey, asOf);

    // 按自然月拆段
    let cash = 0;
    let weekendTotal = 0;
    let segStartKey = startKey;
    while (segStartKey <= endKey) {
      const segStart = parseKey(segStartKey)!;
      const monthDays = datesInMonth(segStart.y, segStart.m);
      const monthEndKey = keyOf(monthDays[monthDays.length - 1]);
      const segEndKey = monthEndKey < endKey ? monthEndKey : endKey;
      const segDayCount = inclusiveDays(segStart, parseKey(segEndKey)!);

      const segCommute = this.commuteTrips(segStartKey, segEndKey, asOf);
      const segWeekend = Math.round(
        (this.settings.expectedWeekendRides * segDayCount) / monthDays.length
      );
      weekendTotal += segWeekend;
      cash += cashCost(segCommute + segWeekend, this.settings.fare);

      segStartKey = keyOf(addDays(parseKey(segEndKey)!, 1));
    }

    const total = commuteRides + weekendTotal;
    const t = bestCard(total, this.settings.fare);
    const cc = cardCost(t, total, this.settings.fare);
    return {
      windowStartKey: startKey,
      windowEndKey: endKey,
      commuteRides,
      weekendRides: weekendTotal,
      expectedRides: total,
      cashCost: cash,
      bestTier: t,
      cardCost: cc,
      shouldBuyCard: cc < cash,
      savings: Math.abs(cash - cc),
    };
  }

  /** 首页建议的窗口起点:当前卡有效 → 到期次日(续购);否则 → 今天 */
  adviceStartKey(asOf: Now): string {
    const todayKey = asOf.key;
    const cs = this.cardStats(asOf);
    if (cs && !cs.expired && cs.remaining > 0 && cs.expiryDateKey && cs.expiryDateKey >= todayKey) {
      return keyOf(addDays(parseKey(cs.expiryDateKey)!, 1));
    }
    return todayKey;
  }

  /**
   * 购卡时机优化:锚点日起窗口若建议买卡,往后扫 7 天找更省的购卡日。
   * 推迟期间未购卡的乘次按现金折算(通勤精确 + 周末按天数比例粗估)。
   */
  purchaseTiming(asOf: Now): PurchaseTiming | null {
    const anchor = this.adviceStartKey(asOf);
    const a0 = this.purchaseAdvice(anchor, asOf);
    if (!a0) return null;
    if (!a0.shouldBuyCard) {
      return { advice: a0, startKey: anchor, anchorKey: anchor, isDelayed: false, delaySavings: 0 };
    }
    let bestKey = anchor;
    let bestCost = a0.cardCost;
    let k = anchor;
    for (let i = 1; i <= 7; i++) {
      const next = keyOf(addDays(parseKey(k)!, 1));
      const wait = this.waitCashCost(anchor, k, asOf); // [anchor, next-1]
      const a = this.purchaseAdvice(next, asOf);
      if (a) {
        const total = wait + a.cardCost;
        if (total < bestCost - 0.001) {
          bestCost = total;
          bestKey = next;
        }
      }
      k = next;
    }
    const delayed = bestKey !== anchor;
    return {
      advice: this.purchaseAdvice(bestKey, asOf)!,
      startKey: bestKey,
      anchorKey: anchor,
      isDelayed: delayed,
      delaySavings: delayed ? a0.cardCost - bestCost : 0,
    };
  }

  /** 等待期(未购卡)的现金花费估算:通勤精确,周末按 每月估值 × 天数/30 折算 */
  private waitCashCost(fromKey: string, toKey: string, asOf: Now): number {
    const from = parseKey(fromKey);
    const to = parseKey(toKey);
    if (!from || !to) return 0;
    const days = inclusiveDays(from, to);
    if (days <= 0) return 0;
    const commute = this.commuteTrips(fromKey, toKey, asOf);
    const weekend = (this.settings.expectedWeekendRides * days) / 30;
    return (commute + weekend) * this.settings.fare;
  }

  // MARK: 历史统计

  /** 某月的使用报告(通勤/请假/额外出行/现金估算) */
  monthlyReport(year: number, month: number, asOf: Now): MonthlyReport {
    const ms = this.monthStats(year, month, asOf);
    const keys = datesInMonth(year, month).map(keyOf);
    const extra = keys.reduce((acc, k) => acc + (this.dayRecords[k]?.weekendRides ?? 0), 0);
    const trips = ms.commuteDays * this.settings.tripsPerDay;
    return {
      year,
      month,
      workdays: ms.workdays,
      leaveDays: ms.leaveDays,
      commuteDays: ms.commuteDays,
      commuteTrips: trips,
      extraRides: extra,
      cashEstimate: cashCost(trips + extra, this.settings.fare),
      totalRides: trips + extra,
    };
  }

  /** 有数据的月份范围(从购卡月或最早记录月到当前月,新→旧) */
  reportMonths(asOf: Now): Array<{ year: number; month: number }> {
    const cy = asOf.date.y;
    const cm = asOf.date.m;

    let startKey: string | null = this.cardActive ? this.card.startDateKey : null;
    const recordKeys = Object.keys(this.dayRecords);
    if (recordKeys.length > 0) {
      const minRecord = recordKeys.reduce((a, b) => (b < a ? b : a));
      startKey = startKey ? (startKey < minRecord ? startKey : minRecord) : minRecord;
    }
    const start = startKey ? parseKey(startKey) : null;
    if (!start) return [{ year: cy, month: cm }];

    let y = start.y;
    let m = start.m;
    const months: Array<{ year: number; month: number }> = [];
    while (y < cy || (y === cy && m <= cm)) {
      months.push({ year: y, month: m });
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
    return months.reverse();
  }
}
