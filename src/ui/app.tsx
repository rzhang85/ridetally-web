import { useEffect, useRef, useState } from 'preact/hooks';
import { Now, nowShanghai } from '../core/calendar';
import { HolidayStore } from '../core/holidays';
import { AppModel } from '../core/model';
import { loadState, saveState } from '../state';
import { CalendarView } from './calendar-view';
import { Dashboard } from './dashboard';
import { SettingsView } from './settings';
import { StatsView } from './stats';

type Tab = 'home' | 'calendar' | 'stats' | 'settings';

const TABS: Array<{ id: Tab; label: string; icon: string }> = [
  { id: 'home', label: '首页', icon: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z' },
  {
    id: 'calendar',
    label: '日历',
    icon: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm-1 6v9h16v-9zM8 2v4M16 2v4',
  },
  {
    id: 'stats',
    label: '统计',
    icon: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  },
  {
    id: 'settings',
    label: '设置',
    icon: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm8.5 4a6.5 6.5 0 0 0-.1-1l2-1.5-2-3.4-2.3.9a6.6 6.6 0 0 0-1.7-1L16 3.6H8L7.6 6a6.6 6.6 0 0 0-1.7 1l-2.3-.9-2 3.4 2 1.5a6.5 6.5 0 0 0 0 2l-2 1.5 2 3.4 2.3-.9a6.6 6.6 0 0 0 1.7 1l.4 2.4h8l.4-2.4a6.6 6.6 0 0 0 1.7-1l2.3.9 2-3.4-2-1.5c.06-.33.1-.66.1-1z',
  },
];

export function App() {
  const ref = useRef<{ model: AppModel } | null>(null);
  if (!ref.current) {
    const now = nowShanghai();
    const model = new AppModel(HolidayStore.bundled(), loadState(now.key));
    ref.current = { model };
  }
  const model = ref.current.model;

  const [, setTick] = useState(0);
  const rerender = () => setTick((t) => t + 1);
  model.onChange = () => {
    saveState(model.state());
    rerender();
  };

  const [tab, setTab] = useState<Tab>('home');
  const [now, setNow] = useState<Now>(() => nowShanghai());

  // 每 30 秒刷新一次“现在”(跨天/跨小时后首页数字自动更新)
  useEffect(() => {
    const id = setInterval(() => {
      const n = nowShanghai();
      setNow((prev) => (prev.key !== n.key || prev.hour !== n.hour ? n : prev));
    }, 30_000);
    return () => clearInterval(id);
  }, []);

  // 外观模式 → <html data-theme>
  useEffect(() => {
    const mode = model.settings.appearanceMode;
    if (mode === 'system') {
      delete document.documentElement.dataset.theme;
    } else {
      document.documentElement.dataset.theme = mode;
    }
  });

  return (
    <>
      <main>
        {tab === 'home' ? <Dashboard model={model} now={now} /> : null}
        {tab === 'calendar' ? <CalendarView model={model} now={now} /> : null}
        {tab === 'stats' ? <StatsView model={model} now={now} /> : null}
        {tab === 'settings' ? <SettingsView model={model} now={now} /> : null}
      </main>
      <nav class="tabbar">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            class={tab === t.id ? 'active' : ''}
            onClick={() => setTab(t.id)}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
              <path d={t.icon} />
            </svg>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
