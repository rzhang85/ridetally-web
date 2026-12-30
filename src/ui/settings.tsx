import { useRef } from 'preact/hooks';
import { CARD_TIERS } from '../core/card';
import { Now } from '../core/calendar';
import { AppearanceMode, AppModel, AppSettings, CardState } from '../core/model';
import { downloadStateFile, normalizeState } from '../state';
import { LabeledRow, Segmented, Stepper } from './components';

export function SettingsView(props: { model: AppModel; now: Now }) {
  const { model } = props;
  const s = model.settings;
  const fileRef = useRef<HTMLInputElement>(null);

  const upd = (patch: Partial<AppSettings>) => model.updateSettings({ ...s, ...patch });
  const updCard = (patch: Partial<CardState>) => model.updateCard({ ...model.card, ...patch });

  const hourOptions = Array.from({ length: 24 }, (_, h) => h);

  const importFile = async (file: File) => {
    try {
      const text = await file.text();
      const state = normalizeState(JSON.parse(text), model.state());
      model.replaceState(state);
      window.alert('导入成功,数据已合并默认值。');
    } catch {
      window.alert('导入失败:文件格式不正确(需要 iOS 版导出的 ridetally-state.json)。');
    }
  };

  return (
    <div class="page">
      <header class="nav-title">设置</header>

      <div class="form-section">
        <div class="form-header">通勤</div>
        <div class="form-body">
          <label class="row">
            <span>单程票价</span>
            <span class="row-input">
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.5"
                value={s.fare}
                onInput={(e) =>
                  upd({ fare: Math.max(0, Number((e.target as HTMLInputElement).value) || 0) })
                }
              />
              <span class="suffix">元</span>
            </span>
          </label>
          <div class="row">
            <span>每日通勤乘次:{s.tripsPerDay}</span>
            <Stepper value={s.tripsPerDay} min={1} max={4} onChange={(v) => upd({ tripsPerDay: v })} />
          </div>
          <div class="row">
            <span>预计每月周末出行:{s.expectedWeekendRides} 次</span>
            <Stepper
              value={s.expectedWeekendRides}
              min={0}
              max={16}
              onChange={(v) => upd({ expectedWeekendRides: v })}
            />
          </div>
          <label class="row">
            <span>早通勤完成</span>
            <select
              value={s.morningDoneHour}
              onChange={(e) => upd({ morningDoneHour: Number((e.target as HTMLSelectElement).value) })}
            >
              {hourOptions.map((h) => (
                <option key={h} value={h}>
                  {h}:00
                </option>
              ))}
            </select>
          </label>
          <label class="row">
            <span>晚通勤完成</span>
            <select
              value={s.eveningDoneHour}
              onChange={(e) => upd({ eveningDoneHour: Number((e.target as HTMLSelectElement).value) })}
            >
              {hourOptions.map((h) => (
                <option key={h} value={h}>
                  {h}:00
                </option>
              ))}
            </select>
          </label>
        </div>
        <div class="form-footer">
          单程票价 = 你刷储值卡坐一次地铁(去程或回程)的价格。完成时间用于让“剩余通勤”在一天内递减:早通勤完成后今天少算 1 次,晚通勤完成后今天清零。
        </div>
      </div>

      <div class="form-section">
        <div class="form-header">外观</div>
        <div class="form-body">
          <div class="row">
            <Segmented<AppearanceMode>
              options={[
                { value: 'system', label: '跟随系统' },
                { value: 'light', label: '浅色' },
                { value: 'dark', label: '深色' },
              ]}
              selected={s.appearanceMode}
              onChange={(v) => upd({ appearanceMode: v })}
            />
          </div>
        </div>
      </div>

      <div class="form-section">
        <div class="form-header">日历</div>
        <div class="form-body">
          <div class="row">
            <span>每周起始日</span>
            <Segmented<'mon' | 'sun'>
              options={[
                { value: 'mon', label: '周一' },
                { value: 'sun', label: '周日' },
              ]}
              selected={s.weekStartsOnMonday ? 'mon' : 'sun'}
              onChange={(v) => upd({ weekStartsOnMonday: v === 'mon' })}
            />
          </div>
        </div>
      </div>

      <div class="form-section">
        <div class="form-header">次卡</div>
        <div class="form-body">
          <label class="row">
            <span>启用次卡</span>
            <input
              type="checkbox"
              checked={model.cardActive}
              onChange={(e) => model.setCardActive((e.target as HTMLInputElement).checked)}
            />
          </label>
          {model.cardActive ? (
            <>
              <label class="row">
                <span>档位</span>
                <select
                  value={model.card.tier}
                  onChange={(e) =>
                    updCard({ tier: (e.target as HTMLSelectElement).value as CardState['tier'] })
                  }
                >
                  {CARD_TIERS.map((t) => (
                    <option key={t.raw} value={t.raw}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <label class="row">
                <span>购卡日期</span>
                <input
                  type="date"
                  value={model.card.startDateKey}
                  onChange={(e) => {
                    const v = (e.target as HTMLInputElement).value;
                    if (v) updCard({ startDateKey: v });
                  }}
                />
              </label>
              <div class="row">
                <span>
                  剩余校准:{model.card.adjustment >= 0 ? '+' : ''}
                  {model.card.adjustment} 次
                </span>
                <Stepper
                  value={model.card.adjustment}
                  min={-99}
                  max={99}
                  onChange={(v) => updCard({ adjustment: v })}
                />
              </div>
            </>
          ) : null}
        </div>
        <div class="form-footer">
          有效期自首次使用日(含)起 31 个自然日;剩余次数自动累计,通勤之外的刷卡在日历对应日期标记。如果和地铁 app 显示的真实剩余对不上,用“剩余校准”直接对齐。
        </div>
      </div>

      <div class="form-section">
        <div class="form-header">数据</div>
        <div class="form-body">
          <div class="row">
            <span>导出存档(JSON)</span>
            <button
              type="button"
              class="btn-plain small"
              onClick={() => downloadStateFile(model.state())}
            >
              导出
            </button>
          </div>
          <div class="row">
            <span>导入存档(JSON)</span>
            <button type="button" class="btn-plain small" onClick={() => fileRef.current?.click()}>
              导入
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(e) => {
                const input = e.target as HTMLInputElement;
                const f = input.files?.[0];
                if (f) void importFile(f);
                input.value = '';
              }}
            />
          </div>
        </div>
        <div class="form-footer">
          存档格式与 iOS 版 ridetally-state.json 完全一致,可以互相导入;数据只存在本机浏览器里(localStorage),不上传任何服务器。
        </div>
      </div>

      <div class="form-section">
        <div class="form-header">内置规则</div>
        <div class="form-body">
          <div class="row">
            <LabeledRow label="次卡档位" value="35次¥190 / 45次¥210 / 60次¥270 / 90次¥390" />
          </div>
          <div class="row">
            <LabeledRow label="储值卡折扣" value="月消费满 ¥90 后 9 折" />
          </div>
          <div class="row">
            <LabeledRow label="假期数据" value={model.holidays.supportedYearsDescription} />
          </div>
        </div>
        <div class="form-footer">
          假期数据来自国务院公告(内置 2026、2027)。之后年份把新年份 json 放进 src/holidays/ 重新构建即可。
        </div>
      </div>
    </div>
  );
}
