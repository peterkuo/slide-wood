# slide-wood 專案規範

本專案遵循同層 `../webapp-kit/AGENTS.md` 共通規範（離線備援快照：`docs/WEBAPP-RULES.md`）。

## 專案資訊
- 資料夾／GitHub 儲存庫／Pages 路徑：`slide-wood`（`https://peterkuo.github.io/slide-wood/`）
- 顯示名稱：木質滑塊出庫 / Slide Wood
- 狀態：`v001 · Beta`（獨立 Git 儲存庫，主分支 `main`）
- 分享按鈕歸類（R053）：成果／互動／帶參數設定型 → 主頁統計列與通關卡片放置分享按鈕（`#p=<code>`）。

## 核心設計原則
- 無印低彩度原木器物風，零廉價 emoji、零外部執行期 CDN、零 `url()` CSS 資源。
- 6×6 華容道（Rush Hour）採經典「單塊一次直滑計 1 步」規則；逆向隨機走步＋精確 BFS 驗證保證有解與最優步數（Par）。
- 支援無限悔棋（重來亦壓入 undo 快照）、每日 3 關（全世界同日同 seed）與無限難度模式（easy / medium / hard）。
- 木塊輕敲音效僅於使用者操作後按需以 Web Audio 合成，預設於「？」內可開關，絕不使用無聲音訊防休眠。

## 常用指令
```powershell
node tools/icons.mjs
node tools/offline.mjs
node tools/prepare-preview.mjs
node tools/preview.mjs
node --test tools/verify.mjs
node tools/smoke.mjs
```
