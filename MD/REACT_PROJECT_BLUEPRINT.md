# React 專案架構與技術藍圖

這份文件整理本專案使用的前端技術與架構，並將其轉化為可供其他專案參考的建置藍圖。適用於以 React 開發多頁面、串接 REST API、具備共用導覽與表單/表格功能的前端應用。

> 文件分成「本專案現況」與「新專案建議」：現況描述可在此專案驗證的選擇；建議則補足新專案應採用的可維護實作，不代表現有程式已全部具備。

## 1. 技術選型

| 類別 | 技術 | 用途 |
| --- | --- | --- |
| UI | React 19、React DOM 19 | 函式元件與 Hooks |
| 語言 | TypeScript 5、strict mode | 型別安全 |
| 開發伺服器 / 打包 | Vite 6 | 本機開發與正式建置 |
| 路由 | React Router DOM 7 | SPA 頁面切換與巢狀版型 |
| UI 元件 | MUI 7、MUI Icons | 表單、導覽、對話框、表格等 |
| 樣式引擎 | Emotion | MUI 樣式支援 |
| HTTP | Axios 1 | REST API 請求 |
| 圖表 | Recharts 3 | React 圖表 |
| 靜態檢查 | ESLint 9 | 程式碼規則檢查 |

本專案未設定測試框架與測試指令；新專案如需自動化測試，可另外選擇 Vitest 與 React Testing Library。

## 2. 架構概覽

使用者操作頁面，頁面透過 API 模組呼叫後端；共用版型負責導覽與頁面容器，主題與共用 UI 元件維持一致的呈現。

```text
Browser
  └─ main.tsx
      ├─ ThemeProvider / CssBaseline
      └─ BrowserRouter
          └─ routes.tsx
              └─ App layout (navigation + Outlet)
                  └─ Feature page
                      ├─ api/<feature>Api.ts
                      │   └─ shared Axios instance
                      ├─ interfaces/<feature>/
                      ├─ constants/<feature>/
                      └─ ui/ shared components
```

### 本專案目前的主要目錄

```text
src/
├─ api/                 # 依功能分組的 API 呼叫
├─ assets/              # 靜態資源
├─ constants/           # 功能選項、路由標籤等常數
├─ interfaces/          # API 與頁面資料介面
├─ pages/               # 以功能分組的路由頁面
├─ styles/              # 共用樣式設定
├─ ui/                  # 共用 UI 元件
├─ utils/               # API 命名轉換等共用工具
├─ App.tsx              # 共用應用程式版型與側邊導覽
├─ routes.tsx           # 路由宣告
├─ theme.ts             # MUI 主題
├─ main.tsx             # React 應用程式入口
├─ App.css
└─ index.css
```

### 新專案建議目錄

功能較少時可以沿用本專案的目錄方式。功能增加後，建議將頁面、API、型別及常數收在同一功能目錄，減少跨目錄尋找相關程式碼。

```text
src/
├─ app/
│  ├─ App.tsx
│  ├─ routes.tsx
│  └─ providers.tsx
├─ components/          # 跨功能共用元件
├─ features/
│  └─ <feature>/
│     ├─ api.ts
│     ├─ types.ts
│     ├─ constants.ts
│     └─ pages/
├─ lib/
│  └─ apiClient.ts
├─ theme/
│  └─ theme.ts
├─ utils/
├─ main.tsx
└─ styles/
```

## 3. 分層責任

- **應用程式入口 (`main.tsx`)**：建立 React root，掛載全域 Provider、路由器及全域樣式。
- **路由 (`routes.tsx`)**：集中定義 URL 與頁面的對應關係；共用版型使用巢狀路由與 `<Outlet />`。
- **共用版型 (`App.tsx`)**：管理應用程式層級導覽、頁面容器及響應式側欄，不放置特定功能的 API 邏輯。
- **頁面 (`pages/` 或 `features/<feature>/pages/`)**：管理頁面互動、表單狀態、載入/錯誤/空資料狀態，並組合 UI 元件與 API 函式。
- **API (`api/` 或功能內 `api.ts`)**：集中處理 HTTP 請求與資料轉換，不直接依賴 React 元件。
- **型別 (`interfaces/` 或功能內 `types.ts`)**：定義 API 請求、回應及畫面資料結構；避免以 `any` 代替型別。
- **共用 UI (`ui/` 或 `components/`)**：放置跨頁面重用的元件，例如 Card、Dialog、Drawer。
- **常數與工具 (`constants/`, `utils/`)**：放置真正共用的選項、格式轉換與純函式，不將功能專屬規則無差別集中在全域工具中。

## 4. 應用程式啟動與路由

本專案使用 `BrowserRouter`、巢狀路由與共用 `App` 版型。新增頁面時，應同時補上頁面元件、路由宣告與導覽項目，並使用固定的路徑常數避免重複字串。

```tsx
// src/main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { CssBaseline, ThemeProvider } from '@mui/material';
import AppRoutes from './routes';
import theme from './theme';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </ThemeProvider>
  </StrictMode>,
);
```

```tsx
// src/routes.tsx
import { Route, Routes } from 'react-router-dom';
import App from './App';
import SearchPage from './features/example/pages/SearchPage';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<App />}>
        <Route path="search" element={<SearchPage />} />
      </Route>
    </Routes>
  );
}
```

`App` 版型需在主內容區渲染 `<Outlet />`，子路由才能顯示。部署至靜態主機時，也需設定未知路徑回退至 `index.html`，否則直接重新整理巢狀 URL 可能回傳 404。

## 5. API 與資料流

本專案依功能建立 Axios API 模組，並使用共用工具將前端 camelCase 與後端 snake_case 互相轉換。新專案建議再抽出 Axios instance，統一 base URL、逾時與共用 HTTP 設定。

使用 Vite 環境變數設定 API 網址，避免在程式碼中依 hostname 寫死環境切換：

```dotenv
# .env.development.local
VITE_API_BASE_URL=http://127.0.0.1:8000
```

```dotenv
# .env.production
VITE_API_BASE_URL=https://api.example.com
```

`VITE_` 前綴的值會被打包至瀏覽器，僅能放置公開設定，不可放 API 金鑰、密碼或其他秘密。

```ts
// src/lib/apiClient.ts
import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL;

if (!baseURL) {
  throw new Error('Missing VITE_API_BASE_URL configuration.');
}

export const apiClient = axios.create({
  baseURL,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});
```

```ts
// src/features/example/types.ts
export interface SearchItem {
  id: string;
  name: string;
}

export interface SearchParams {
  keyword: string;
}
```

```ts
// src/features/example/api.ts
import { apiClient } from '../../lib/apiClient';
import type { SearchItem, SearchParams } from './types';

export async function searchItems(params: SearchParams): Promise<SearchItem[]> {
  const response = await apiClient.get<SearchItem[]>('/items', { params });
  return response.data;
}
```

API 呼叫失敗應讓錯誤可被頁面辨識與呈現；不要在 API 層將錯誤吞掉或回傳假成功資料。頁面至少需處理載入中、成功有資料、成功無資料與失敗狀態。請依後端實際規格定義請求/回應型別；若 API 欄位使用 snake_case，明確在 API 邊界轉換，不要在不同頁面各自實作不一致的轉換。

## 6. 頁面與共用 UI

- 使用函式元件與 Hooks 管理互動狀態；API 請求由頁面或功能層觸發。
- 表單維持受控輸入，欄位與請求資料採明確型別。
- 搜尋頁需提供載入回饋、錯誤訊息及空結果提示；提交中避免重複送出。
- 共用資料表、表單欄位、Dialog 等元件在多個功能重複出現時再抽取，並以 props 明確表達差異。
- 使用 MUI Theme 集中管理色彩、字型、圓角及元件覆寫，功能頁透過 `sx` 或共用元件套用樣式。
- 共用版型支援桌面與行動裝置：桌面可使用固定側欄，窄螢幕改用可開關的 Drawer；留意內容寬度、鍵盤操作與 ARIA 標籤。
- 不要直接使用 `alert` 作為正式頁面的主要錯誤回饋，應採用頁面內訊息或共用 Snackbar/Alert。

## 7. 開發與品質檢查

本專案目前提供以下指令：

```bash
npm install
npm run dev
npm run lint
npm run build
npm run preview
```

- `npm run dev`：啟動 Vite 開發伺服器。
- `npm run lint`：執行 ESLint。
- `npm run build`：執行正式建置與 TypeScript/Vite 編譯流程。
- `npm run preview`：預覽已建置的網站。

目前 `eslint.config.js` 的檔案範圍為 JavaScript/JSX；本專案使用 TypeScript/TSX，但 ESLint 腳本未設定 TypeScript parser/規則。新專案應確認 lint 涵蓋 `.ts` 與 `.tsx`，並以 `npm run build` 驗證 TypeScript 編譯。

## 8. 新專案生成檢查清單

1. 使用 Vite 建立 React + TypeScript 專案，開啟 TypeScript strict mode。
2. 安裝並設定 React Router、Axios、MUI/Emotion；依需求加入圖表套件。
3. 建立應用程式入口、全域主題、路由及共用版型。
4. 為每項功能建立頁面、API 函式、資料型別與必要常數。
5. 使用環境變數設定 API base URL；不將秘密放入前端環境變數。
6. 設定桌面與行動裝置版型，處理載入、空資料及錯誤狀態。
7. 建立 lint、build 指令，確認檢查涵蓋 TypeScript/TSX。
8. 對核心資料轉換、表單驗證或頁面流程補上適當測試。
9. 確認正式部署支援 SPA 路由回退。

## 9. 可交給程式生成工具的需求範本

```text
請依照 REACT_PROJECT_BLUEPRINT.md 建立一個可執行的 React 前端專案。

專案需求：
- 專案名稱：[名稱]
- 功能模組：[功能清單]
- 後端 API：[Base URL、端點、HTTP 方法、參數與回應格式]
- 頁面與路由：[頁面清單及路徑]
- UI 需求：[導覽、表單、表格、圖表、響應式需求]

實作要求：
- 使用 React、TypeScript strict mode、Vite、React Router、Axios 與 MUI。
- 採用文件所述分層；功能相關的頁面、API、型別與常數保持一致且容易定位。
- 使用 Vite 環境變數設定 API 網址；使用明確的請求/回應型別。
- 實作載入、錯誤、空資料與成功狀態；不可吞掉 API 錯誤。
- 建立共用版型與響應式導覽，路由頁面使用 Outlet。
- 提供可執行的 npm scripts，並驗證 lint 與 production build。
- 依提供的 API 規格實作，不自行假設或捏造端點與欄位。
```
