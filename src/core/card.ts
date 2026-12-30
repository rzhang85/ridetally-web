/**
 * 次卡档位与定价规则(移植自 iOS 版 CardTier / Pricing)。
 * raw 值与 Swift 枚举名一致,保证两边存档 JSON 可互换。
 */
export type TierRaw = 'rides35' | 'rides45' | 'rides60' | 'rides90';

export interface CardTier {
  raw: TierRaw;
  rides: number;
  price: number;
  label: string;
}

export const CARD_TIERS: CardTier[] = [
  { raw: 'rides35', rides: 35, price: 190, label: '35次 · ¥190' },
  { raw: 'rides45', rides: 45, price: 210, label: '45次 · ¥210' },
  { raw: 'rides60', rides: 60, price: 270, label: '60次 · ¥270' },
  { raw: 'rides90', rides: 90, price: 390, label: '90次 · ¥390' },
];

export function tier(raw: string): CardTier {
  return CARD_TIERS.find((t) => t.raw === raw) ?? CARD_TIERS[1];
}

/** 次卡有效期规则:首次使用日(含)起 31 个自然日 */
export const CARD_VALID_DAYS = 31;

/** 储值卡月消费达到该金额后开始打折 */
export const STORED_VALUE_THRESHOLD = 90;
/** 储值卡折扣(9 折) */
export const DISCOUNT_RATE = 0.9;

/** 储值卡现金方案:当月消费满 90 元后打 9 折 */
export function cashCost(rides: number, fare: number): number {
  if (rides <= 0 || fare <= 0) return 0;
  const fullPriceRides = Math.ceil(STORED_VALUE_THRESHOLD / fare);
  if (rides <= fullPriceRides) return rides * fare;
  return fullPriceRides * fare + (rides - fullPriceRides) * fare * DISCOUNT_RATE;
}

/** 某档次卡覆盖给定乘次的总花费(超出次数按单程原价现金补) */
export function cardCost(t: CardTier, rides: number, fare: number): number {
  return t.price + Math.max(0, rides - t.rides) * fare;
}

/** 现金方案的算式描述,例如 "18次×¥5 + 28次×¥5×9折" */
export function cashCostFormula(rides: number, fare: number): string {
  if (rides <= 0 || fare <= 0) return '—';
  const fullPriceRides = Math.ceil(STORED_VALUE_THRESHOLD / fare);
  if (rides <= fullPriceRides) return `${rides}次 × ¥${moneyText(fare)}`;
  return `${fullPriceRides}次×¥${moneyText(fare)} + ${rides - fullPriceRides}次×¥${moneyText(fare)}×9折`;
}

/** 给定乘次下总花费最低的档位(价格相同取小档,与 Swift min 语义一致) */
export function bestCard(rides: number, fare: number): CardTier {
  let best = CARD_TIERS[0];
  for (const t of CARD_TIERS) {
    if (cardCost(t, rides, fare) < cardCost(best, rides, fare)) best = t;
  }
  return best;
}

/** 金额显示:整数不带小数,否则保留一位 */
export function moneyText(n: number): string {
  return n === Math.round(n) ? String(Math.round(n)) : n.toFixed(1);
}
