import axios from 'axios';
import { apiClient } from '../../lib/apiClient';

export const adminClient = axios.create({
  baseURL: apiClient.defaults.baseURL,
  timeout: apiClient.defaults.timeout,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

export interface Admin {
  id: number;
  username: string;
}

function parseAdmin(data: unknown): Admin {
  if (
    typeof data !== 'object' || data === null
    || !('id' in data) || typeof data.id !== 'number'
    || !('username' in data) || typeof data.username !== 'string'
  ) {
    throw new Error('後端回傳的管理員資料格式不正確。');
  }
  return { id: data.id, username: data.username };
}

export async function login(username: string, password: string): Promise<Admin> {
  const { data } = await adminClient.post<unknown>('/api/admin/login', { username, password });
  return parseAdmin(data);
}

export async function getCurrentAdmin(signal: AbortSignal): Promise<Admin> {
  const { data } = await adminClient.get<unknown>('/api/admin/me', { signal });
  return parseAdmin(data);
}

export async function logout(): Promise<void> {
  const { data } = await adminClient.post<unknown>('/api/admin/logout');
  if (typeof data !== 'object' || data === null || !('status' in data) || data.status !== 'logged_out') {
    throw new Error('無法確認登出結果，請重新嘗試。');
  }
}
