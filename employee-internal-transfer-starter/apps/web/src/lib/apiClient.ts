import axios from 'axios';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api',
  timeout: 10000,
  // The session travels in an HttpOnly cookie, so every request must carry credentials.
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});
