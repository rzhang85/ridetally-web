import { moneyText } from '../core/card';
import { Now } from '../core/calendar';
import { AppModel } from '../core/model';
import { Divider, LabeledRow, SectionCard } from './components';

/** 购卡建议卡片(滚动 31 天窗口) */
export function AdviceCard(props: {
  model: AppModel;
  now: Now;
  startKey: string;
  title: string;
  timingNote?: string;
}) {
  const a = props.model.purchaseAdvice(props.startKey, props.now);
  if (!a) return null;
  return (
    <SectionCard title={props.title}>
      <div class={`advice-verdict ${a.shouldBuyCard ? 'good' : ''}`}>
        {a.shouldBuyCard
          ? `买次卡更划算,约省 ¥${moneyText(a.savings)}`
          : `现金更划算,约省 ¥${moneyText(a.savings)}`}
      </div>
      {props.timingNote ? <div class="advice-timing">{props.timingNote}</div> : null}
      <Divider />
      <LabeledRow label="窗口" value={`${a.windowStartKey} ~ ${a.windowEndKey}`} />
      <LabeledRow
        label="预计乘次"
        value={`${a.expectedRides} 次(通勤 ${a.commuteRides} + 周末 ${a.weekendRides})`}
      />
      <LabeledRow label="现金(储值卡)" value={`¥${moneyText(a.cashCost)}`} />
      <LabeledRow label="最优次卡" value={`${a.bestTier.label} · 总价¥${moneyText(a.cardCost)}`} />
      <p class="footnote">
        通勤按窗口内工作日(扣除请假)精确计算;周末按每月估值 × 窗口天数比例折算;现金按自然月分段,各段独立满 ¥90 打 9 折。
      </p>
    </SectionCard>
  );
}
