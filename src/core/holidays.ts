/**
 * 中国法定节假日 + 调休数据(移植自 iOS 版 HolidayStore)。
 * 每年一个 json 放在 src/holidays/(数据源:国务院公告),构建时自动全部加载;
 * 没有数据的年份退化为“普通周一至周五”。
 */

/** 节假日数据条目(与 holiday-cn / 国务院公告格式一致) */
export interface HolidayDay {
  name: string;
  date: string;
  /** true = 放假;false = 周末调休补班 */
  isOffDay: boolean;
}

export interface HolidayYearFile {
  year: number;
  days: HolidayDay[];
}

// Vite 构建期展开:目录里新加一个 20XX.json 即自动生效
const files = import.meta.glob('../holidays/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, HolidayYearFile>;

export class HolidayStore {
  private days = new Map<string, HolidayDay>();
  readonly loadedYears: number[];

  constructor(yearFiles: HolidayYearFile[]) {
    for (const f of yearFiles) {
      for (const day of f.days) this.days.set(day.date, day);
    }
    this.loadedYears = yearFiles.map((f) => f.year).sort((a, b) => a - b);
  }

  static bundled(): HolidayStore {
    const yearFiles = Object.values(files).filter((f) => f && Array.isArray(f.days));
    return new HolidayStore(yearFiles);
  }

  holiday(key: string): HolidayDay | undefined {
    return this.days.get(key);
  }

  get supportedYearsDescription(): string {
    return this.loadedYears.length === 0 ? '无(按周一至周五计算)' : this.loadedYears.join('、');
  }
}
