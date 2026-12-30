/**
 * RideTally 逻辑冒烟测试 —— iOS 版 smoketest/main.swift 的逐条移植。
 * 期望值与原冒烟测试完全一致,用于证明 web 移植的计算结果与 Swift 版相同。
 */
import { describe, expect, it } from 'vitest';
import { AppModel } from '../src/core/model';
import { HolidayStore } from '../src/core/holidays';
import { bestCard, cardCost, cashCost, cashCostFormula, tier } from '../src/core/card';
import { Now, parseKey } from '../src/core/calendar';

const holidays = HolidayStore.bundled();

/** 构造某天 hour 点的“现在” */
const d = (key: string, hour = 0): Now => ({ key, hour, date: parseKey(key)! });

describe('1. 工作日计算(假期 + 调休)', () => {
  const model = new AppModel(holidays);

  it('各月工作日数', () => {
    expect(model.monthStats(2026, 1, d('2026-01-15')).workdays).toBe(21);
    expect(model.monthStats(2026, 2, d('2026-02-15')).workdays).toBe(16);
    expect(model.monthStats(2027, 1, d('2027-01-15')).workdays).toBe(21);
    expect(model.monthStats(2027, 2, d('2027-02-15')).workdays).toBe(15);
    expect(model.monthStats(2027, 10, d('2027-10-15')).workdays).toBe(17);
  });

  it('单日工作日判断', () => {
    expect(model.isWorkday('2026-01-04')).toBe(true); // 周日补班
    expect(model.isWorkday('2026-02-16')).toBe(false); // 春节假期
    expect(model.isWorkday('2026-10-10')).toBe(true); // 周六补班
    expect(model.isWorkday('2027-02-14')).toBe(true); // 周日补班
    expect(model.isWorkday('2027-10-09')).toBe(true); // 周六补班
    expect(model.isWorkday('2026-11-14')).toBe(false); // 普通周六
  });
});

describe('2. 定价', () => {
  it('现金(储值卡)', () => {
    expect(cashCost(10, 5)).toBeCloseTo(50, 2);
    expect(cashCost(40, 5)).toBeCloseTo(189, 2);
    expect(cashCost(42, 5)).toBeCloseTo(198, 2);
  });

  it('次卡', () => {
    expect(cardCost(tier('rides45'), 42, 5)).toBeCloseTo(210, 2);
    expect(cardCost(tier('rides35'), 42, 5)).toBeCloseTo(225, 2);
    expect(bestCard(42, 5).raw).toBe('rides45');
    expect(bestCard(46, 5).raw).toBe('rides45');
    expect(bestCard(90, 5).raw).toBe('rides90');
  });

  it('算式描述', () => {
    expect(cashCostFormula(46, 5)).toBe('18次×¥5 + 28次×¥5×9折');
    expect(cashCostFormula(10, 5)).toBe('10次 × ¥5');
  });
});

describe('3. 月度统计 + 请假', () => {
  const model = new AppModel(holidays);
  model.setLeave('2026-01-21', true);
  model.setLeave('2026-01-22', true);

  it('0 点视角', () => {
    const ms = model.monthStats(2026, 1, d('2026-01-20'));
    expect(ms.workdays).toBe(21);
    expect(ms.leaveDays).toBe(2);
    expect(ms.commuteDays).toBe(19);
    expect(ms.pastCommuteDays).toBe(12);
    expect(ms.remainingCommuteDays).toBe(7);
    expect(ms.remainingCommuteTrips).toBe(14);
  });

  it('10 点视角(早通勤已完成,今天只剩 1 次)', () => {
    const ms = model.monthStats(2026, 1, d('2026-01-20', 10));
    expect(ms.remainingCommuteDays).toBe(7);
    expect(ms.remainingCommuteTrips).toBe(13);
    expect(model.completedTripsToday(d('2026-01-20', 10))).toBe(1);
  });

  it('20 点视角(今天清零)', () => {
    const ms = model.monthStats(2026, 1, d('2026-01-20', 20));
    expect(ms.remainingCommuteDays).toBe(6);
    expect(ms.remainingCommuteTrips).toBe(12);
    expect(model.completedTripsToday(d('2026-01-20', 20))).toBe(2);
  });
});

describe('4. 次卡统计(含 31 天有效期)', () => {
  const model = new AppModel(holidays);
  model.setLeave('2026-01-21', true);
  model.setLeave('2026-01-22', true);
  model.setCardActive(true);
  model.updateCard({ ...model.card, tier: 'rides45', startDateKey: '2026-01-01' });
  model.setWeekendRides('2026-01-10', 2);

  it('0 点视角:首次使用 1/4(周日补班),有效期至 2/3', () => {
    const cs = model.cardStats(d('2026-01-20'))!;
    expect(cs.firstUseKey).toBe('2026-01-04');
    expect(cs.expiryDateKey).toBe('2026-02-03');
    expect(cs.expired).toBe(false);
    expect(cs.daysRemaining).toBe(14);
    expect(cs.ridesUsed).toBe(26);
    expect(cs.remaining).toBe(19);
    expect(cs.remainingCommuteTripsThisMonth).toBe(14);
    expect(cs.windowCommuteTripsLeft).toBe(18);
    expect(cs.windowRestDaysLeft).toBe(4);
    expect(cs.weekendAvailable).toBe(1);
  });

  it('10 点视角:当天只算 1 次已用', () => {
    const cs = model.cardStats(d('2026-01-20', 10))!;
    expect(cs.ridesUsed).toBe(27);
    expect(cs.remaining).toBe(18);
    expect(cs.windowCommuteTripsLeft).toBe(17);
    expect(cs.weekendAvailable).toBe(1);
  });

  it('未使用(购卡日是周末且无出行记录)', () => {
    const model2 = new AppModel(holidays);
    model2.setCardActive(true);
    model2.updateCard({ ...model2.card, tier: 'rides35', startDateKey: '2026-12-05' });
    const cs = model2.cardStats(d('2026-12-05'))!;
    expect(cs.firstUseKey).toBeNull();
    expect(cs.remaining).toBe(35);
    expect(cs.ridesUsed).toBe(0);
    expect(cs.windowCommuteTripsLeft).toBe(44);
    expect(cs.weekendAvailable).toBe(0);
  });

  it('已过期作废(60 次卡,2/3 过期,2/10 查看)', () => {
    const model3 = new AppModel(holidays);
    model3.setCardActive(true);
    model3.updateCard({ ...model3.card, tier: 'rides60', startDateKey: '2026-01-01' });
    const cs = model3.cardStats(d('2026-02-10'))!;
    expect(cs.ridesUsed).toBe(46);
    expect(cs.expired).toBe(true);
    expect(cs.remaining).toBe(14);
    expect(cs.daysRemaining).toBe(0);
    expect(cs.weekendAvailable).toBe(0);
    expect(cs.remainingCommuteTripsThisMonth).toBe(0);
  });

  it('工作日额外出行计入;剩余校准', () => {
    model.setWeekendRides('2026-01-20', 2); // 1/20 是工作日
    const csExtra = model.cardStats(d('2026-01-20'))!;
    expect(csExtra.ridesUsed).toBe(28);
    expect(csExtra.remaining).toBe(17);

    model.updateCard({ ...model.card, adjustment: -3 });
    expect(model.cardStats(d('2026-01-20'))!.remaining).toBe(14);
    model.updateCard({ ...model.card, adjustment: 0 });
    model.setWeekendRides('2026-01-20', 0); // 还原,不影响后续用例
  });

  it('续购窗口起点', () => {
    expect(model.adviceStartKey(d('2026-01-20'))).toBe('2026-02-04');
  });
});

describe('5. 购卡建议(滚动 31 天窗口)', () => {
  const model = new AppModel(holidays);
  const now = d('2026-01-20');

  it('跨月窗口 2026-11-01 ~ 2026-12-01', () => {
    const a = model.purchaseAdvice('2026-11-01', now)!;
    expect(a.windowEndKey).toBe('2026-12-01');
    expect(a.commuteRides).toBe(44);
    expect(a.weekendRides).toBe(4);
    expect(a.expectedRides).toBe(48);
    expect(a.cashCost).toBeCloseTo(226, 2);
    expect(a.bestTier.raw).toBe('rides45');
    expect(a.cardCost).toBeCloseTo(225, 2);
    expect(a.shouldBuyCard).toBe(true);
  });

  it('单月窗口 2026-12-01 ~ 2026-12-31(现金划算)', () => {
    const a = model.purchaseAdvice('2026-12-01', now)!;
    expect(a.expectedRides).toBe(50);
    expect(a.cashCost).toBeCloseTo(234, 2);
    expect(a.cardCost).toBeCloseTo(235, 2);
    expect(a.shouldBuyCard).toBe(false);
  });

  it('无卡场景:窗口起点 = 今天', () => {
    const model2 = new AppModel(holidays);
    model2.setCardActive(true);
    model2.updateCard({ ...model2.card, tier: 'rides35', startDateKey: '2026-12-05' });
    expect(model2.adviceStartKey(d('2026-12-05'))).toBe('2026-12-05');
  });
});

describe('6. 历史统计', () => {
  const model = new AppModel(holidays);
  model.setLeave('2026-01-21', true);
  model.setLeave('2026-01-22', true);
  model.setWeekendRides('2026-01-10', 2);

  it('2026 年 1 月', () => {
    const r = model.monthlyReport(2026, 1, d('2026-01-15'));
    expect(r.workdays).toBe(21);
    expect(r.leaveDays).toBe(2);
    expect(r.commuteDays).toBe(19);
    expect(r.commuteTrips).toBe(38);
    expect(r.extraRides).toBe(2);
    expect(r.totalRides).toBe(40);
    expect(r.cashEstimate).toBeCloseTo(189, 2);
  });
});

describe('7. 购卡时机优化', () => {
  it('场景A:卡已过期,窗口内买卡划算,不推迟', () => {
    const model3 = new AppModel(holidays);
    model3.setCardActive(true);
    model3.updateCard({ ...model3.card, tier: 'rides60', startDateKey: '2026-01-01' });
    const timing = model3.purchaseTiming(d('2026-02-11'))!;
    expect(timing.startKey).toBe('2026-02-11');
    expect(timing.advice.shouldBuyCard).toBe(true);
    expect(timing.isDelayed).toBe(false);
  });

  it('场景B:卡未使用,现金划算时不做推迟优化', () => {
    const model2 = new AppModel(holidays);
    model2.setCardActive(true);
    model2.updateCard({ ...model2.card, tier: 'rides35', startDateKey: '2026-12-05' });
    const timing = model2.purchaseTiming(d('2026-12-05'))!;
    expect(timing.advice.shouldBuyCard).toBe(false);
    expect(timing.isDelayed).toBe(false);
  });
});
