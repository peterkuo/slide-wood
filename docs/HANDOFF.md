# 專案交接（slide-wood）

## 目標與使用情境
- 產品名稱：木質滑塊出庫 / Slide Wood（`slide-wood`，排程 #6/12）。
- 定位：極簡原木器物風 6×6 華容道（Rush Hour），單手拖曳或鍵盤滑動木塊讓紅陶色主角木塊自右側缺口滑出。
- 對象與裝置：全裝置（手機單手拇指拖曳優先，桌機滑鼠與鍵盤完整支援）。

## 使用者已確認的偏好、專案例外及原因
- 使用者授權：端對端自動實作、自動化驗收、本機 Git 提交、GitHub 建倉推送與啟用 Pages（`v001 · Beta`）、投遞 `webApps` 目錄佇列、收尾並 archive 本對話。
- R053 分享二分：屬帶參數／挑戰分享型益智遊戲，主頁統計列與通關卡片皆保留分享鍵（`#p=<code>`）。
- R042 署名：頂列版號與 `by TaiOne` 同行純文字不可點擊（`v001 · Beta by TaiOne`），說明頁底部附 `webApps` 公開清單外部連結。
- 無聲音訊禁令：僅在滑動／止動／通關瞬間短暫觸發 35–380ms Web Audio 合成音效，可於「？」內關閉，絕無背景常駐或無聲音訊。

## 檔案分工、資料保存、版本與快取機制
- `engine.js`：純 6×6 華容道引擎（deterministic PRNG、逆向 BFS 深度狀態挖掘、精確正向 BFS 最短路徑、每日 3 關與無限難度、URL `#p=` 編解碼與驗證、3 組符合各難度 `minPar` 的 BFS 驗證備援盤；已於 `v002` 移除未使用的 `reverseRandomWalk` 死碼）。
- `app.js`：介面渲染、指標拖曳與真實碰撞止動、快速輕甩吸附、鍵盤操作（含同塊連續移動合併計步與 `Shift+方向鍵` 滑到底）、無限悔棋（重來可悔棋還原）、非破壞性切關草稿暫存（`drafts`）、延遲顯示通關卡讓紅陶木塊滑出動畫完整呈現、即時 BFS 提示（區分節點截斷深度提示與自動聚焦提示塊）、`#p=` 分享橫幅與戰績短文複製、`popover="manual"` Top Layer Toast、`localStorage`（`schemaVersion: 1` 安全包裝）與全域錯誤逃生畫面。
- `locales.js`：18 語系完整翻譯（含 `**粗體**` R034 重點標記、`hintTooDeep` 深度截斷提示與 RTL 阿拉伯文）。
- `index.html` / `style.css`：無印原木器物介面，純 CSS `linear-gradient` 木紋、零 `url()`、等寬數字、語言選單收進「？」偏好設定、`#nextBtn` 去紅底保留單一主角焦點、手機縮減 `--top-gap` 放大棋盤。
- `sw.js` / `site.js` / `download.js` / `versions.js` / `version.js`：沿用 `webapp-kit` 瀏覽器／主畫面雙軌快取隔離、GoatCounter 統計保護與歷史版本框架（目前 `version.js` 為 `const RELEASE = 'v002';`，UI 顯示 `v002 · Beta`）。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/offline.mjs` 打包 `offline.html`（含 `engine.js` 與 MIT `LICENSE` 全文，無 `sw`／`site.js`／外部連結）。
- `tools/icons.mjs` 純 Node `zlib` 合成 180 / 192 / 512 PNG 圖示。
- 權利與來源紀錄見 `docs/RIGHTS.md`。

## 本次更新的通用偏好與範本同步狀態
- 已依 `webapp-kit` 最新規範建立（含 `TASTE.md`、`design.md`、`publishing.md`、`languages.md`、`legal.md`、`docs/WEBAPP-RULES.md` 與 `.webapp-kit` 基準）。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- 本機測試清單（Local）：已執行 `node tools/catalog.mjs --add slide-wood "Slide Wood"` 登記（4417 清單服務未啟動，待服務啟動後 `--refresh` 呈現）。
- GitHub 公開目錄（`webApps`）：已透過投遞箱 `node tools/publish-app.mjs slide-wood --publish --queue` 排入 `directory_queue`（`id: 20`, `status: pending`, `v001`），待 `webApps` 專屬窗口批次 `flush` 合併上線。

## 本機預覽、測試、建置及發布指令
```powershell
node tools/icons.mjs
node tools/offline.mjs
node --test tools/verify.mjs
node tools/smoke.mjs
node ../webapp-kit/tools/stability-lint.mjs slide-wood
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`https://github.com/peterkuo/slide-wood`（公開，`main`）
- 首次產品提交：`90d187f8c866116bad29ceab762542efc5c5d669`
- Pages 來源：`main` 根目錄（`build_type: legacy`, `https_enforced: true`）
- Pages API 部署狀態：`built`（`2026-12-25T09:18:37Z`，對應提交 `90d187f8c866116bad29ceab762542efc5c5d669`）
- 正式網址：`https://peterkuo.github.io/slide-wood/`
- 線上抽查說明：本機環境直連 `peterkuo.github.io:443` 逾時（`curl (28)` / `UND_ERR_CONNECT_TIMEOUT`），故 HTTP 200 與 `version.js` 內容抽查待可連線環境複核。

## 如何查核線上版本與本機待發布內容
- `git rev-parse HEAD` vs `git ls-remote origin refs/heads/main`
- `curl https://peterkuo.github.io/slide-wood/version.js`

## 統計、搜尋驗證及索引狀態
- GoatCounter：`site.js` 僅對 `https://peterkuo.github.io/slide-wood/` 計次，排除參數與本機／離線。
- Search Console：尚未設定（待需要時再確認）。

## 已測項目與結果、實機待測項目
- **v002 修繕摘要（依 `docs/REVIEW.md` 2026-12-26）**：
  1. 修復鍵盤 `?` 快捷鍵引用未定義 `words` 導致 `ReferenceError` 觸發 `#fatalFallback` 的 P0 Bug，改共用 `openHelpDialog()` 並為全域 `keydown` 加上 `e.target.matches` 安全檢查。
  2. 修正鍵盤 `handlePieceKey` 計步規則：同塊連續按方向鍵自動合併為 1 步（符合 piece-move metric 的 `Par`）、滑回起點自動扣回該步，並支援 `Shift+方向鍵` 一次滑到底與 `Hint` 自動聚焦提示塊。
  3. 通關節奏與視覺減法：`finishPuzzle()` 延遲 `380ms` 再浮現 `#winCard` 讓 `.piece.exiting` 滑出動畫完整呈現；將 `#language` 移入 `<dialog>` `.pref-box`；移除 `#nextBtn` 的 `.action-accent` 紅底；縮減手機 `--top-gap` 並將 `.tray-wrap` 放大至 `min(100%, 440px, 58dvh)`；`#toast` 升級為 `popover="manual"`（R098 Top Layer）。
  4. 狀態保護與分享體驗：新增 `state.drafts` 非破壞性切關暫存（點同一關或切換分頁不洗掉盤面與 Undo 堆疊）；新增 `#sharedBanner` 修正 `#p=` 分享局導覽選中態錯亂；桌機複製分享附上戰績短文與網址；18 語系補齊 `hintTooDeep` 區分 BFS 55,000 節點截斷；清理 `engine.js` 未使用的 `reverseRandomWalk` 死碼並將 `FALLBACKS.easy` 升級為 Par 6（符合 `minPar: 5`）。
- `node --test tools/verify.mjs`（v002）：**20/20 PASS**（0 fail / 0 skip；新增 `FALLBACKS` 達 `minPar`、無 `reverseRandomWalk` 死碼、無 `?` 快捷鍵未定義 `words` 檢查）。
- `node ../webapp-kit/tools/stability-lint.mjs slide-wood`（v002）：**0 error / 0 warn PASS**。
- `node ../webapp-kit/tools/stability-smoke.mjs slide-wood`（v002）：**5/5 gates PASS**。
- 針對性無頭瀏覽器 CDP E2E（v002，手機 `390×844`）：**PASS，0 pageerror**（實測鍵盤 `?` 開啟說明零當機、方向鍵同塊連續推 2 格僅計 1 步且退回起點歸 0、切關與點同關完整保留草稿、`#p=` 分享橫幅與導覽取消選中態正常、`.tray-wrap` 達 `362px` 且零溢位）。
- 實機待測：iOS Safari（主畫面安裝、頂部安全區模糊檢查、觸控拖曳手感）、Android Chrome（安裝與手勢區）。

## 已知限制與下一步
- BFS 提示與生成在瀏覽器端設有節點上限（提示 55,000、生成 35,000–65,000），避免低階手機卡頓。
- 若進入 Beta 後收集到回饋，可在轉正版移除 `· Beta` 標記、視需要加入關卡自訂或連勝統計，並補做實機手感微調。
