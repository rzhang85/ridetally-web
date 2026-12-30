import { moneyText } from '../core/card';
import { Now } from '../core/calendar';
import { AppModel } from '../core/model';
import { Divider, LabeledRow, SectionCard, StatTile } from './components';

/** 历史统计页:按月份回顾通勤、出行和现金估算 */
export function StatsView(props: { model: AppModel; now: Now }) {
  const { model, now } = props;
  const reports = model
    .reportMonths(now)
    .map(({ year, month }) => model.monthlyReport(year, month, now));

  const totals = reports.reduce(
    (acc, r) => ({
      trips: acc.trips + r.commuteTrips,
      extra: acc.extra + r.extraRides,
      cash: acc.cash + r.cashEstimate,
    }),
    { trips: 0, extra: 0, cash: 0 }
  );

  return (
    <div class="page">
      <header class="nav-title">统计</header>

      <SectionCard title="累计">
        <div class="tile-row">
          <StatTile value={String(totals.trips + totals.extra)} unit="次" caption="总乘次" />
          <StatTile value={`¥${moneyText(totals.cash)}`} unit="" caption="现金估算" />
        </div>
        <p class="footnote">
          通勤 {totals.trips} 次 + 额外出行 {totals.extra} 次
        </p>
      </SectionCard>

      {reports.map((r) => (
        <SectionCard key={`${r.year}-${r.month}`} title={`${r.year}年${r.month}月`}>
          <LabeledRow label="通勤" value={`${r.commuteDays} 天 · ${r.commuteTrips} 次`} />
          <LabeledRow label="请假" value={`${r.leaveDays} 天`} />
          <LabeledRow label="额外出行" value={`${r.extraRides} 次`} />
          <Divider />
          <LabeledRow label="现金估算" value={`¥${moneyText(r.cashEstimate)}`} />
        </SectionCard>
      ))}

      <p class="footnote center">
        现金估算按储值卡“满 ¥90 打 9 折”规则计算,实际以地铁账单为准;与当月实际购卡支出对比即可知道省没省。
      </p>
    </div>
  );
}
