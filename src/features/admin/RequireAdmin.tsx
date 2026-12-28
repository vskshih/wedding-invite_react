import { useEffect, useState } from 'react';
import axios from 'axios';
import { Alert, Button, CircularProgress } from '@mui/material';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { adminClient, getCurrentAdmin, logout, type Admin } from './api';

type AuthState =
  | { status: 'loading' }
  | { status: 'authenticated'; admin: Admin }
  | { status: 'unauthenticated' }
  | { status: 'error'; message: string };

export default function RequireAdmin() {
  const [auth, setAuth] = useState<AuthState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const location = useLocation();

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const interceptor = adminClient.interceptors.response.use(undefined, (error: unknown) => {
      if (active && axios.isAxiosError(error) && error.response?.status === 401) {
        setAuth({ status: 'unauthenticated' });
      }
      return Promise.reject(error);
    });

    getCurrentAdmin(controller.signal).then((admin) => {
      if (active) setAuth({ status: 'authenticated', admin });
    }).catch((error: unknown) => {
      if (!active || (axios.isAxiosError(error) && error.response?.status === 401)) return;
      setAuth({
        status: 'error',
        message: error instanceof Error && !axios.isAxiosError(error)
          ? error.message
          : '無法確認登入狀態，請檢查後端連線與設定後重試。',
      });
    });

    return () => {
      active = false;
      controller.abort();
      adminClient.interceptors.response.eject(interceptor);
    };
  }, [attempt]);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError('');
    try {
      await logout();
      setAuth({ status: 'unauthenticated' });
    } catch {
      setLogoutError('無法確認登出是否成功，請檢查連線後重新嘗試。');
    } finally {
      setLoggingOut(false);
    }
  }

  if (auth.status === 'unauthenticated') {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }
  if (auth.status === 'loading') {
    return <div className="admin-state" role="status"><CircularProgress size={20} /> 正在確認登入狀態...</div>;
  }
  if (auth.status === 'error') {
    return (
      <div className="admin-state admin-state-error">
        <Alert severity="error">{auth.message}</Alert>
        <Button onClick={() => { setAuth({ status: 'loading' }); setAttempt((value) => value + 1); }}>重試</Button>
      </div>
    );
  }

  return (
    <>
      <div className="admin-toolbar">
        <span>管理員：{auth.admin.username}</span>
        <Button onClick={handleLogout} disabled={loggingOut}>{loggingOut ? '登出中...' : '登出'}</Button>
        {logoutError && <Alert severity="error">{logoutError}</Alert>}
      </div>
      <Outlet />
    </>
  );
}
