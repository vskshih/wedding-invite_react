import { Route, Routes } from 'react-router-dom';
import App from './App';
import LoginPage from './features/admin/LoginPage';
import RequireAdmin from './features/admin/RequireAdmin';
import HomePage from './features/chat/HomePage';
import ManagerPage from './features/manager/ManagerPage';

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<App />}>
        <Route index element={<HomePage />} />
        <Route path="admin/login" element={<LoginPage />} />
        <Route element={<RequireAdmin />}>
          <Route path="manager" element={<ManagerPage key="manager" />} />
          <Route path="manage-info" element={<ManagerPage key="manage-info" variant="table" />} />
        </Route>
      </Route>
    </Routes>
  );
}
