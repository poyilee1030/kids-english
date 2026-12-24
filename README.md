# ABC 字卡

給剛開始學英文的小小孩的字母卡。網頁 app,為 iPad 設計,零相依套件。

一張卡一個字母(Aa–Zz),點卡片聽發音,左右箭頭換張。下次打開會從上次的字母繼續。

首頁有三顆大按鈕:字卡(Aa)、選字母(搖桿)、接字母(往下的箭頭)。小怪獸點了會打招呼。

遊戲:聽字母,從隨機 2–3 張卡裡選,選對得一顆星,五顆星過一關,共 10 關,前 9 關各得一樣獎品(點了念名稱),第 10 關收服一隻怪獸,會住進首頁;會記住玩到第幾關。聽起來像的字母不會同題。

接字母:字母從天空掉下來,聽到哪個就點哪個。沒接到會再掉一次,不算輸;關卡和獎品規則相同,越後面掉越快。

**玩:** https://poyilee1030.github.io/kids-english/(iPad 用 Safari 打開 → 分享 → 加入主畫面)

## 開發

需要 Node.js 22.2 以上;試玩伺服器需要 Python 3,`e2e` 需要 Chrome。

```sh
npm run build   # 改過 app/ 之後必跑:產生圖示、更新離線快取版本
npm test        # 出題規則、圖片格式、離線清單、有沒有忘記 build
npm run e2e     # 用 headless Chrome 翻完 26 張、玩幾關(--shots <資料夾> 可存截圖)
npm run serve   # 讓同一個 Wi-Fi 的 iPad 連進來試玩,port 8001
```

不是 macOS 時,用環境變數 `CHROME` 指定 Chrome 執行檔,再跑 `npm run e2e`。

合併到 `main` 後,GitHub Actions 會跑 `npm test`,通過才發布 `app/` 到 GitHub Pages。

## 結構

| 路徑 | 內容 |
|---|---|
| `app/js/main.js` | 首頁、字卡與遊戲畫面 |
| `app/js/game.js` | 出題規則(純函式) |
| `app/js/sound.js` | 系統語音 |
| `app/js/art.js` | 原創點陣圖:方塊、場景、小怪獸、獎品 |
| `app/sw.js` | 離線快取 |
| `sound-test/` | 單頁的發聲測試,用來排查 iPad 沒聲音 |

上次看到的字母、關卡和收服的怪獸只存在裝置的 localStorage,不會上傳。

送給語音引擎的是小寫字母:大寫的「A」會被 Samantha 多唸一個字(長度固定多約 0.45 秒,應該是「capital A」)。

## 驗證狀況(2026-12)

- 已驗證:翻完 26 張、遊戲過關與選錯、記住位置、離線重開、橫放與直放版面(headless Chrome,語音是模擬的);
  iPad 9 / iPadOS 27.3 的 Safari 可以正常發出語音、音效與音檔;
  從主畫面開啟、關掉重開後仍有聲音。
- 尚未驗證:iPad 上的離線使用。
