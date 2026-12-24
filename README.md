# Block Buddies

給剛開始學英文的小小孩玩的單字遊戲。網頁 app,為 iPad 設計,零相依套件。

看圖聽發音 → 聽單字點圖片 → 每輪 6 題結束孵出一隻夥伴。
目前有 10 個單字、8 隻夥伴。所有圖都是原創點陣圖。

**玩:** https://poyilee1030.github.io/kids-english/(iPad 用 Safari 打開 → 分享 → 加入主畫面)

## 開發

需要 Node.js 22.2 以上;試玩伺服器需要 Python 3,`e2e` 需要 Chrome。

```sh
npm run build   # 改過 app/ 之後必跑:產生圖示、更新離線快取版本
npm test        # 遊戲規則、圖片格式、離線清單
npm run e2e     # 用 headless Chrome 玩一輪(--shots <資料夾> 可存截圖)
npm run serve   # 讓同一個 Wi-Fi 的 iPad 連進來試玩,port 8001
```

不是 macOS 時,用環境變數 `CHROME` 指定 Chrome 執行檔,再跑 `npm run e2e`。

合併到 `main` 後,GitHub Actions 會跑 `npm test`,通過才發布 `app/` 到 GitHub Pages。

## 結構

| 路徑 | 內容 |
|---|---|
| `app/js/game.js` | 單字表與出題規則(純函式) |
| `app/js/art.js` | 點陣圖 |
| `app/js/sound.js` | 系統語音與音效 |
| `app/js/main.js` | 畫面與流程 |
| `app/sw.js` | 離線快取 |
| `sound-test/` | 單頁的發聲測試,用來排查 iPad 沒聲音 |

學習進度只存在裝置的 localStorage,不會上傳。

## 驗證狀況(2026-12)

- 已驗證:遊戲流程、存檔、離線重開、橫放與直放版面(headless Chrome,語音是模擬的);
  iPad 9 / iPadOS 27.3 的 Safari 可以正常發出語音、音效與音檔;
  從主畫面開啟、關掉重開後仍有聲音。
- 尚未驗證:iPad 上的離線使用。
