import axios from 'axios';
import { demoAuthEnabled, getDemoIdentity } from '../features/demo/demoIdentity';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Demo stack only: lets one browser act as employee, manager or HR in turn. The API ignores this
// header unless its own development auth is enabled, and authorisation is always enforced server-side.
apiClient.interceptors.request.use((config) => {
  if (demoAuthEnabled()) {
    const identity = getDemoIdentity();
    if (identity) config.headers.set('x-dev-user', identity);
  }
  return config;
});
