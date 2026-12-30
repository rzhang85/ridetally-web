import { CARD_VALID_DAYS, moneyText } from '../core/card';
import { Now } from '../core/calendar';
import { AppModel } from '../core/model';
import { AdviceCard } from './advice-card';
import { SectionCard, StatTile } from './components';

export function Dashboard(props: { model: AppModel; now: Now }) {
  const { model, now } = props;
  const y = now.date.y;
  const m = now.date.m;
  const ms = model.monthStats(y, m, now);
  const cs = model.cardStats(now);

  const timing = model.purchaseTiming(now);
  const renewal = model.adviceStartKey(now) !== now.key;
  let adviceTitle = '';
  let timingNote: string | undefined;
  if (timing) {
    const base = renewal ? '续购建议' : '购卡建议';
    adviceTitle =
      timing.startKey === now.key ? `未来 31 天${base}` : `${base} · 建议 ${timing.startKey} 起`;
    timingNote = timing.isDelayed
      ? `推迟到 ${timing.startKey} 起购买,比 ${timing.anchorKey} 立即买省 ¥${moneyText(timing.delaySavings)}`
      : undefined;
  }

  return (
    <div class="page">
      <header class="nav-title">RideTally</header>

      <SectionCard title={`本月通勤 · ${y}年${m}月`}>
        <div class="tile-row">
          <StatTile value={String(ms.remainingCommuteDays)} unit="天" caption="剩余通勤日" />
          <StatTile value={String(ms.remainingCommuteTrips)} unit="次" caption="剩余通勤乘次" />
        </div>
        <p class="footnote">
          工作日 {ms.workdays} · 请假 {ms.leaveDays} 天 · 已通勤 {ms.pastCommuteDays} 天
        </p>
      </SectionCard>

      {cs ? (
        <SectionCard title={`次卡 · ${cs.tier.label}`}>
          <div class="tile-row">
            <StatTile
              value={String(cs.remaining)}
              unit="次"
              caption={cs.expired ? '已作废' : '剩余次数'}
            />
            <StatTile
              value={String(cs.weekendAvailable)}
              unit="次"
              caption={cs.firstUseKey == null ? '多余可乘(预估)' : '多余可乘'}
            />
          </div>
          {!cs.expired && cs.firstUseKey != null ? (
            cs.weekendAvailable > 0 ? (
              <p class="footnote green">
                多出 {cs.weekendAvailable} 次 · 窗口内剩 {cs.windowRestDaysLeft} 个休息日可用
              </p>
            ) : cs.windowCommuteTripsLeft > cs.remaining ? (
              <p class="footnote orange">
                剩余次数不够窗口内通勤,还差 {cs.windowCommuteTripsLeft - cs.remaining} 次
              </p>
            ) : (
              <p class="footnote">剩余次数刚好覆盖窗口内通勤({cs.windowCommuteTripsLeft} 次)</p>
            )
          ) : null}
          {cs.expired && cs.expiryDateKey ? (
            <p class="footnote red">
              已于 {cs.expiryDateKey} 过期,作废 {cs.remaining} 次
            </p>
          ) : null}
          {!cs.expired && cs.firstUseKey == null ? (
            <p class="footnote">尚未使用,首次刷卡后自动生效({CARD_VALID_DAYS} 天)</p>
          ) : null}
          {!cs.expired && cs.firstUseKey != null && cs.expiryDateKey && cs.daysRemaining != null ? (
            <p class={`footnote ${cs.daysRemaining <= 5 ? 'orange' : ''}`}>
              有效期至 {cs.expiryDateKey} · 剩 {cs.daysRemaining} 天
            </p>
          ) : null}
          <p class="footnote">
            购卡日 {cs.purchaseDateKey} · 已用 {cs.ridesUsed} 次(含周末出行)
          </p>
        </SectionCard>
      ) : (
        <SectionCard title="次卡">
          <p class="footnote">未启用。到“设置”里开启并选择档位。</p>
        </SectionCard>
      )}

      {timing ? (
        <AdviceCard
          model={model}
          now={now}
          startKey={timing.startKey}
          title={adviceTitle}
          timingNote={timingNote}
        />
      ) : null}
    </div>
  );
}
