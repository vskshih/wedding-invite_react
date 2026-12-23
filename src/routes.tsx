import { Route, Routes } from 'react-router-dom';
import App from './App';
import HomePage from './features/chat/HomePage';

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<App />}>
        <Route index element={<HomePage />} />
      </Route>
    </Routes>
  );
}
