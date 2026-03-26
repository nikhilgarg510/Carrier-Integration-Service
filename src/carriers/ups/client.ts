import axios, { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { randomUUID } from 'node:crypto';
import type { UpsAuthManager } from './auth.js';

// Extends Axios config with a flag to prevent infinite 401 retry loops
interface RetryableConfig extends InternalAxiosRequestConfig {
  _retried?: boolean;
}

/** Create an Axios instance wired with UPS auth interceptors */
export function createUpsHttpClient(
  authManager: UpsAuthManager,
  baseUrl: string,
  timeoutMs: number = 10_000,
): AxiosInstance {
  const client = axios.create({
    baseURL: baseUrl,
    timeout: timeoutMs,
    headers: { 'Content-Type': 'application/json' },
  });

  // Request interceptor: attach Bearer token + transaction headers
  client.interceptors.request.use(async (config) => {
    const token = await authManager.getToken();
    config.headers.Authorization = `Bearer ${token}`;
    // UPS requires transaction ID and source for request tracing
    config.headers.transId = randomUUID();
    config.headers.transactionSrc = 'cybership';
    return config;
  });

  // Response interceptor: on 401, invalidate token and retry once
  client.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
      const original = error.config as RetryableConfig | undefined;
      if (
        error.response?.status === 401 &&
        original &&
        !original._retried
      ) {
        original._retried = true;
        authManager.invalidate();
        const newToken = await authManager.getToken();
        original.headers.Authorization = `Bearer ${newToken}`;
        return client.request(original);
      }
      throw error;
    },
  );

  return client;
}
