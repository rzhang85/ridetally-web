import { useState } from 'preact/hooks';
import { Now, datesInMonth, keyOf, parseKey, weekday } from '../core/calendar';
import { AppModel, DayInfo } from '../core/model';
import { AdviceCard } from './advice-card';
import { LabeledRow, Stepper } from './components';

const SYMBOLS_MONDAY = ['一', '二', '三', '四', '五', '六', '日'];
const SYMBOLS_SUNDAY = ['日', '一', '二', '三', '四', '五', '六'];
const WEEKDAY_NAMES = ['日', '一', '二', '三', '四', '五', '六'];

export function CalendarView(props: { model: AppModel; now: Now }) {
  const { model, now } = props;
  const [ym, setYm] = useState({ y: now.date.y, m: now.date.m });
  const [selection, setSelection] = useState<string | null>(null);
  const [touchStart, setTouchStart] = useState<{ x: number; y: number } | null>(null);

  const days = datesInMonth(ym.y, ym.m);
  const symbols = model.settings.weekStartsOnMonday ? SYMBOLS_MONDAY : SYMBOLS_SUNDAY;
  const wd = weekday(days[0]); // 日=1 … 六=7
  const blanks = model.settings.weekStartsOnMonday ? (wd + 5) % 7 : wd - 1;
  const isCurrentMonth = ym.y === now.date.y && ym.m === now.date.m;

  const shiftMonth = (delta: number) => {
    let { y, m } = ym;
    m += delta;
    if (m < 1) {
      m = 12;
      y -= 1;
    }
    if (m > 12) {
      m = 1;
      y += 1;
    }
    setYm({ y, m });
  };

  const startKey = `${String(ym.y).padStart(4, '0')}-${String(ym.m).padStart(2, '0')}-01`;

  return (
    <div class="page">
      <header class="nav-title">日历</header>

      <div class="month-switcher">
        <button type="button" class="chev" aria-label="上月" onClick={() => shiftMonth(-1)}>
          ‹
        </button>
        <span class="month-label">
          {ym.y}年{ym.m}月
        </span>
        {!isCurrentMonth ? (
          <button
            type="button"
            class="today-pill"
            onClick={() => setYm({ y: now.date.y, m: now.date.m })}
          >
            回今天
          </button>
        ) : (
          <span class="today-pill-spacer" />
        )}
        <button type="button" class="chev" aria-label="下月" onClick={() => shiftMonth(1)}>
          ›
        </button>
      </div>

      <div class="weekday-header">
        {symbols.map((s) => (
          <span key={s}>{s}</span>
        ))}
      </div>

      <div
        class="month-grid"
        onTouchStart={(e) => {
          const t = e.touches[0];
          setTouchStart({ x: t.clientX, y: t.clientY });
        }}
        onTouchEnd={(e) => {
          if (!touchStart) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - touchStart.x;
          const dy = t.clientY - touchStart.y;
          // 只响应明显的横向滑动,避免和纵向滚动、点按冲突
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
            shiftMonth(dx < 0 ? 1 : -1);
          }
          setTouchStart(null);
        }}
      >
        {Array.from({ length: blanks }).map((_, i) => (
          <div key={`blank-${i}`} class="day-cell blank" />
        ))}
        {days.map((cd) => {
          const key = keyOf(cd);
          return (
            <DayCell
              key={key}
              info={model.dayInfo(key, now)}
              dayNumber={cd.d}
              onTap={() => setSelection(key)}
            />
          );
        })}
      </div>

      <div class="legend">
        <span>
          <i class="dot red" />
          节假日
        </span>
        <span>
          <i class="dot orange" />
          调休补班
        </span>
        <span>
          <i class="dot blue" />
          请假
        </span>
        <span>
          <i class="dot green" />
          周末出行
        </span>
      </div>

      <AdviceCard
        model={model}
        now={now}
        startKey={startKey}
        title={`${ym.m}月1日起 31 天购卡建议`}
      />

      {selection ? (
        <DayDetail model={model} now={now} dayKey={selection} onClose={() => setSelection(null)} />
      ) : null}
    </div>
  );
}

function DayCell(props: { info: DayInfo; dayNumber: number; onTap: () => void }) {
  const { info } = props;
  let cls = 'day-cell';
  if (info.leave) cls += ' leave';
  else if (info.type.kind === 'holidayOff') cls += ' holiday';
  else if (info.type.kind === 'makeupWork') cls += ' makeup';

  let numCls = 'day-num';
  if (info.type.kind === 'weekend' && !info.leave) numCls += ' weekend';
  if (info.isToday) numCls += ' today';

  let badge = '';
  let badgeCls = 'day-badge';
  if (info.leave) {
    badge = '休';
    badgeCls += ' blue';
  } else if (info.type.kind === 'makeupWork') {
    badge = '班';
    badgeCls += ' orange';
  } else if (!info.isWorkday && info.weekendRides > 0) {
    badge = `${info.weekendRides}次`;
    badgeCls += ' green';
  }

  return (
    <button type="button" class={cls} onClick={props.onTap}>
      <span class={numCls}>{props.dayNumber}</span>
      <span class={badgeCls}>{badge}</span>
    </button>
  );
}

function DayDetail(props: { model: AppModel; now: Now; dayKey: string; onClose: () => void }) {
  const { model, now } = props;
  const key = props.dayKey;
  const info = model.dayInfo(key, now);

  const typeText =
    info.type.kind === 'workday'
      ? '工作日'
      : info.type.kind === 'weekend'
        ? '周末'
        : info.type.kind === 'holidayOff'
          ? `节假日 · ${info.type.name}`
          : `调休补班 · ${info.type.name}`;

  const cd = parseKey(key);
  const titleText = cd
    ? `${cd.y}年${cd.m}月${cd.d}日 周${WEEKDAY_NAMES[weekday(cd) - 1]}`
    : key;

  const rides = model.dayRecords[key]?.weekendRides ?? 0;

  return (
    <div class="sheet-overlay" onClick={props.onClose}>
      <div class="sheet" onClick={(e) => e.stopPropagation()}>
        <div class="sheet-grabber" />
        <header class="nav-title small">{typeText}</header>

        <div class="card">
          <LabeledRow label={titleText} value={typeText} />
        </div>

        {info.isWorkday ? (
          <div class="form-section">
            <div class="form-header">通勤</div>
            <div class="form-body">
              <label class="row">
                <span>这天请假 / 休假</span>
                <input
                  type="checkbox"
                  checked={model.dayRecords[key]?.leave ?? false}
                  onChange={(e) => model.setLeave(key, (e.target as HTMLInputElement).checked)}
                />
              </label>
            </div>
            <div class="form-footer">请假后,这天不再计入通勤乘次。</div>
          </div>
        ) : null}

        <div class="form-section">
          <div class="form-header">{info.isWorkday ? '额外出行' : '个人出行'}</div>
          <div class="form-body">
            <div class="row">
              <span>
                {info.isWorkday ? '通勤之外多刷了' : '次卡用了'} <b class="green">{rides}</b> 次
              </span>
              <Stepper
                value={rides}
                min={0}
                max={20}
                onChange={(v) => model.setWeekendRides(key, v)}
              />
            </div>
          </div>
          <div class="form-footer">
            {info.isWorkday
              ? `工作日通勤(每日 ${model.settings.tripsPerDay} 次)是自动累计的,这里只记通勤之外的刷卡,比如中午外出。`
              : '记录这天刷掉的次卡次数(去程 + 回程算 2 次)。'}
          </div>
        </div>

        <AdviceCard model={model} now={now} startKey={key} title="从这天起 31 天购卡建议" />

        <button type="button" class="sheet-close" onClick={props.onClose}>
          完成
        </button>
      </div>
    </div>
  );
}
