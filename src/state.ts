/**
 * 状态持久化(localStorage)。
 * JSON schema 与 iOS 版 ridetally-state.json 完全同构,可直接互相导入导出。
 */
import { AppState, defaultState } from './core/model';

const STORAGE_KEY = 'ridetally-state.json';

export function loadState(todayKey: string): AppState {
  const fallback = defaultState(todayKey);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    return normalizeState(JSON.parse(raw), fallback);
  } catch {
    return fallback;
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 隐私模式等场景写不进去,忽略
  }
}

/** 缺失字段回填默认值(与 Swift 自定义 decoder 的容错一致) */
export function normalizeState(raw: unknown, base: AppState): AppState {
  const r = (raw ?? {}) as Record<string, any>;
  const s = (r.settings ?? {}) as Record<string, any>;
  const c = (r.card ?? {}) as Record<string, any>;
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
  const tiers = ['rides35', 'rides45', 'rides60', 'rides90'];
  const modes = ['system', 'light', 'dark'];
  return {
    settings: {
      fare: num(s.fare, base.settings.fare),
      tripsPerDay: num(s.tripsPerDay, base.settings.tripsPerDay),
      expectedWeekendRides: num(s.expectedWeekendRides, base.settings.expectedWeekendRides),
      weekStartsOnMonday: bool(s.weekStartsOnMonday, base.settings.weekStartsOnMonday),
      morningDoneHour: num(s.morningDoneHour, base.settings.morningDoneHour),
      eveningDoneHour: num(s.eveningDoneHour, base.settings.eveningDoneHour),
      appearanceMode: modes.includes(s.appearanceMode) ? s.appearanceMode : base.settings.appearanceMode,
    },
    dayRecords:
      typeof r.dayRecords === 'object' && r.dayRecords !== null ? r.dayRecords : base.dayRecords,
    cardActive: bool(r.cardActive, base.cardActive),
    card: {
      tier: tiers.includes(c.tier) ? c.tier : base.card.tier,
      startDateKey: typeof c.startDateKey === 'string' ? c.startDateKey : base.card.startDateKey,
      adjustment: num(c.adjustment, base.card.adjustment),
    },
  };
}

/** 导出存档为 JSON 文件(文件名与 iOS 版一致) */
export function downloadStateFile(state: AppState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ridetally-state.json';
  a.click();
  URL.revokeObjectURL(url);
}
