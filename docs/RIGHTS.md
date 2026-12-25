# 權利與來源紀錄（slide-wood）

- 專案名稱：木質滑塊出庫 / Slide Wood（`slide-wood`）
- 作者筆名：`TaiOne`（諧音「臺灣」，僅用於純文字署名，不作為品牌；商標已依共用規範既有紀錄確認，無需重複查核）
- 程式碼與文件授權：MIT License（© 2026 TaiOne），完整英文原文見根目錄 `LICENSE`

## 素材與技術清查（查核日期：2026-12-25）

| 項目 | 來源 | 權利與條件 | 離線打包 |
| --- | --- | --- | --- |
| 程式邏輯（`engine.js`、`app.js`、`site.js`、`download.js`、`versions.js`、`sw.js`） | 原創（依 `webapp-kit` 範本擴充） | MIT License（TaiOne） | 允許（內嵌於 `offline.html`） |
| 介面圖示（SVG） | 本專案原創內嵌幾何線條 SVG | MIT License（TaiOne） | 允許 |
| 應用程式圖示（`icons/app-180/192/512.png`） | `tools/icons.mjs` 原創程式繪製 | MIT License（TaiOne） | 允許 |
| 木紋與配色 | 純 CSS `linear-gradient` 原創繪製 | MIT License（TaiOne） | 允許 |
| 木塊輕敲音效 | 執行期 Web Audio API 即時振盪器合成（無外部音訊檔） | MIT License（TaiOne） | 允許 |
| 18 語系文案（`locales.js`、`tools/directory-names.json`） | 原創翻譯（含 `webapp-kit` 共用說明） | MIT License（TaiOne） | 允許 |
| 字型 | 系統預設無襯線字體（零下載字型、零外部 CDN） | 依作業系統 | 允許 |

## 隱私與第三方服務
- 僅在公開正式站 `https://peterkuo.github.io/slide-wood/` 連線瀏覽時，向 `https://taione.goatcounter.com/count` 送出固定路徑 `/slide-wood/` 之匿名瀏覽計數；排除本機預覽、測試、安裝版離線啟動、單檔 `offline.html`、任何網址參數與遊戲進度。
- 遊戲進度、最佳步數與音效偏好全數儲存於本機 `localStorage`，不要求帳號、不上傳資料。
