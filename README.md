# 草裙台灣16張麻將（網頁版）

支援手機與電腦瀏覽器遊玩的 **台灣 16 張麻將**（標準 144 張含花牌），採用 React + Vite + Tailwind CSS + Node.js + Socket.IO 權威伺服器架構。可單人快速開局（+3 AI），也可透過 4 碼房號讓 **2～4 人即時連線**（開局空位自動補 AI）。

## 功能特色

- **跨平台清晰介面**：翡翠深綠牌桌搭配 4 位草裙可愛角色，手機橫向優先、點兩下出牌防誤觸。
- **正統台灣 16 張**：144 張牌含春夏秋冬、梅蘭竹菊花牌自動補花、鐵八墩流局、常見台數計算。
- **即時多人連線**：權威伺服器防止作弊與不同步，支援斷線自動重連與逾時託管。
- **音效與語音**：Web Audio API 合成麻將碰撞／按鈕音效，並預留國語報牌 MP3 接口（放至 `client/public/audio/zh-TW/` 即可自動替換；未放入前會退回瀏覽器中文 TTS）。

## 本機開發

```bash
npm install
npm run dev
```

- 前端開發伺服器：`http://localhost:5173`
- 後端 Socket.IO 伺服器：`http://localhost:3001`

## 正式建置與啟動

```bash
npm run build
npm start
```

啟動後直接開啟 `http://localhost:3001`（同一 Wi-Fi 的手機連 `http://<電腦區網IP>:3001` 即可一起玩）。

## 規則單元測試

```bash
npm test
```

## 部署到 GitHub + Render（讓朋友用網址連線）

本專案已內建 `render.yaml`，前後端建置完成後由同一個 Node.js 伺服器託管，**只需建立一個 Render Web Service** 即可上線。

1. **上傳到 GitHub**
   在 GitHub 建立新的 Repository（例如 `tw-mahjong-16`），然後在本機執行：
   ```bash
   git init
   git add .
   git commit -m "feat: initial Taiwan 16-tile mahjong game"
   git branch -M main
   git remote add origin https://github.com/<你的帳號>/tw-mahjong-16.git
   git push -u origin main
   ```

2. **在 Render 部署**
   - 登入 [Render](https://render.com/) → 點選 **New +** → **Blueprint**（或 **Web Service**）。
   - 選擇你剛上傳的 GitHub Repo。
   - 若選 **Web Service** 手動設定，請填寫：
     - **Runtime**: `Node`
     - **Build Command**: `npm install --include=dev && npm run build`
     - **Start Command**: `npm start`
     - **Health Check Path**: `/api/health`
   - 部署完成後，把 Render 給你的 `https://xxxx.onrender.com` 網址傳給朋友，手機或電腦打開就能直接連線玩！

> 提醒：Render 免費方案閒置一段時間會休眠，第一位打開網址的人可能需要等約 30～60 秒喚醒；另外目前房間狀態存在伺服器記憶體中，服務重啟時會清空進行中的房間。
