# 📝 會議記錄小幫手（獨立網頁版）

免 API Key、免後端伺服器、免安裝任何軟體的靜態網頁工具。搭配家人的 **Google AI Pro（Gemini 網頁版）**，透過瀏覽器本地抽出影片輕量音軌（解鎖 3 小時音訊上限），再一鍵將 Gemini 整理好的內容轉成 **微軟正黑體美化 Word（`.docx`）**。

---

## 🚀 3 分鐘免費部署到 GitHub Pages

本專案已內建 `.github/workflows/deploy.yml` 與相對路徑設定（`base: './'`），不需修改任何設定檔即可上線：

1. 在 GitHub 建立一個新的公開（或支援 Pages 的）Repository，例如 `meeting-minutes`。
2. 將本資料夾所有檔案上傳（或 `git push`）到該 Repository 的 `main` 分支。
3. 進入 GitHub Repository 頁面 → **Settings** → 左側選單點 **Pages**。
4. 在 **Build and deployment → Source** 下拉選單選擇 **`GitHub Actions`**。
5. 等待約 1 分鐘讓 Actions 跑完測試與建置，頁面上方就會出現專屬免費網址（格式為 `https://你的帳號.github.io/meeting-minutes/`）。
6. 把該網址傳給家人存成瀏覽器書籤即可永久使用！

---

## 💻 本機開發與測試指令

```bash
# 安裝套件
npm install

# 啟動本機開發伺服器
npm run dev

# 執行單元測試（Vitest + docx XML 驗證）
npm test

# 正式建置靜態網頁至 dist/
npm run build
```
