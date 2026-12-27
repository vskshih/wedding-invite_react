import { Route, Routes } from 'react-router-dom';
import App from './App';
import HomePage from './features/chat/HomePage';
import ManagerPage from './features/manager/ManagerPage';

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<App />}>
        <Route index element={<HomePage />} />
        <Route path="manager" element={<ManagerPage key="manager" />} />
        <Route path="manage-info" element={<ManagerPage key="manage-info" variant="table" />} />
      </Route>
    </Routes>
  );
}
