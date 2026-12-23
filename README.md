# 婚宴出席回覆

使用 React、TypeScript 與 Vite 建立的婚宴對話首頁。訪客可透過婚禮小管家詢問婚宴資訊及提供出席安排。

## 開始使用

需要 Node.js 20.19+ 或 22.12+，並先啟動依照 [後端規格](MD/wedding-invite_backend.md) 實作的服務。

1. 執行 `npm install`。
2. 開發環境預設連線至 `http://127.0.0.1:8000`。若後端使用其他網址，可複製 `.env.example` 為 `.env.local`，將 `VITE_API_BASE_URL` 設為後端網址（不含 `/api`），修改環境變數後需重新啟動開發伺服器。正式環境未設定時會使用前端同源網址。
3. 執行 `npm run dev`，開啟終端機顯示的網址。

前端送出 `POST /api/agent/chat`，使用僅保留於頁面記憶體的 session ID 延續當次對話。後端若與前端不同源，必須允許前端網址的 CORS 請求。環境變數會暴露在瀏覽器中，請勿放入金鑰或密碼。

重新整理後會開始新的問卷，先前的對話和未送出草稿不會顯示或繼續使用。後端提供的 RSVP 草稿會顯示在對話中；確認資料無誤後，可按「確認送出」，透過 `POST /api/rsvp/confirm/{draft_id}` 正式提交。前端不保留 session ID 不代表後端會刪除對話或草稿紀錄。

## 檢查

- `npm run lint`：檢查程式碼。
- `npm run build`：型別檢查並建置正式版本。
- `npm run preview`：預覽建置結果。