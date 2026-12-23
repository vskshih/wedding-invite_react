import axios from 'axios';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://127.0.0.1:8000' : undefined),
  timeout: 60_000,
  headers: { 'Content-Type': 'application/json' },
});
