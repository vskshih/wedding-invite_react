import { useState, type FormEvent } from 'react';
import axios from 'axios';
import { Alert, Button, TextField } from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';
import { login } from './api';

function loginError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (error.response?.status === 401) return '帳號或密碼錯誤，或帳號已停用。';
    if (error.response?.status === 403) return '登入來源不允許，請確認後端的來源設定。';
    if (error.response?.status === 429) {
      const retryAfter = error.response.headers['retry-after'];
      const seconds = typeof retryAfter === 'string' || typeof retryAfter === 'number' ? Number(retryAfter) : NaN;
      return Number.isFinite(seconds) && seconds > 0
        ? `登入次數過多，請等待 ${Math.ceil(seconds)} 秒後再試。`
        : '登入次數過多，請稍後再試。';
    }
    return '無法連線或伺服器發生錯誤，請稍後再試。';
  }
  return error instanceof Error ? error.message : '登入失敗，請稍後再試。';
}

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !username.trim() || !password) return;
    setSubmitting(true);
    setError('');
    try {
      await login(username.trim(), password);
      setPassword('');
      const state: unknown = location.state;
      const from = typeof state === 'object' && state !== null && 'from' in state ? state.from : null;
      navigate(from === '/manage-info' ? '/manage-info' : '/manager', { replace: true });
    } catch (caught) {
      setError(loginError(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="admin-login-section">
      <form className="admin-login-card" onSubmit={handleSubmit}>
        <div className="eyebrow"><span /> ADMIN ACCESS</div>
        <h1>管理員登入</h1>
        <p>登入後即可管理婚宴出席資料。</p>
        {error && <Alert severity="error">{error}</Alert>}
        <TextField
          label="帳號"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          autoComplete="username"
          slotProps={{ htmlInput: { maxLength: 150 } }}
          required
          fullWidth
          disabled={submitting}
        />
        <TextField
          label="密碼"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          slotProps={{ htmlInput: { maxLength: 1024 } }}
          required
          fullWidth
          disabled={submitting}
        />
        <Button type="submit" variant="contained" disableElevation disabled={submitting || !username.trim() || !password}>
          {submitting ? '登入中...' : '登入'}
        </Button>
      </form>
    </section>
  );
}
