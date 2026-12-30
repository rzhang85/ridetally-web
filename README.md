# RideTally Web

地铁次卡通勤管理小工具 —— [RideTally iOS 版](../RideTally) 的 Web(PWA)移植。

无需 Apple 开发者账号、不过期:部署到 GitHub Pages 后在 iPhone Safari 里"添加到主屏幕"即可像 app 一样使用,支持离线。

## 功能

- **月历**:工作日 / 周末 / 法定节假日(红) / 调休补班(橙)不同标记
- **请假标记**:点某个工作日即可标记,自动从通勤次数里扣除
- **周末出行记账**:点周末/节假日记录刷掉的次卡次数
- **次卡自动计算**:按购卡日 + 每日通勤乘次自动累计,显示剩余次数、周末可用次数
- **购卡建议**:对比"现金(储值卡满 ¥90 打 9 折)"与最优次卡档位,含购卡时机优化

与 iOS 版的差异:没有桌面小组件(Web 做不到),其余逻辑完全一致 —— 冒烟测试逐条移植(`tests/smoketest.test.ts`,20 条断言全过)。

## 数据

- 全部数据只存在本机浏览器 `localStorage`,不上传任何服务器
- 存档 JSON 与 iOS 版 `ridetally-state.json` **完全同构**,设置页可导出/导入,两边互换
- 假期数据:`src/holidays/2026.json`、`2027.json`(国务院公告格式);新年份照抄一个 `20XX.json` 放进去重新构建即生效

## 开发

```sh
npm install
npm run dev      # 本地开发
npm test         # 逻辑冒烟测试(iOS 版 smoketest 的移植)
npm run build    # 类型检查 + 构建到 dist/
```

## 部署(GitHub Pages)

仓库 Settings → Pages → Source 选 **GitHub Actions**(一次性)。之后每次 push 到 `main`,`.github/workflows/deploy.yml` 会自动:安装依赖 → 跑测试 → 构建 → 部署到 `https://<user>.github.io/ridetally-web/`。

## 安装到 iPhone

1. Safari 打开上面的地址
2. 分享 → **添加到主屏幕**
3. 主屏幕图标打开即独立窗口,离线可用

## 技术

Vite + TypeScript + Preact(无其他运行时依赖,构建产物约 16KB gzip)。核心计算在 `src/core/`,与 Swift 版一一对应:

| Web | iOS |
| --- | --- |
| `src/core/model.ts` | `AppModel.swift` |
| `src/core/calendar.ts` | `AppCalendar.swift` |
| `src/core/card.ts` | `CardTier.swift` |
| `src/core/holidays.ts` | `HolidayStore.swift` |

日期计算用无时区民用日期(`yyyy-MM-dd` 字符串比较),与 Swift 版固定 Asia/Shanghai 日历语义一致。
