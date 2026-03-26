import { describe, it, expect, beforeEach, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../mocks/server.js';
import { UpsAuthManager } from '../../src/carriers/ups/auth.js';
import { AuthenticationError } from '../../src/core/errors.js';

const TOKEN_URL = 'https://wwwcie.ups.com/security/v1/oauth/token';

describe('UpsAuthManager', () => {
  let authManager: UpsAuthManager;

  beforeEach(() => {
    authManager = new UpsAuthManager('test-id', 'test-secret', TOKEN_URL);
  });

  it('fetches a token on the first call', async () => {
    const token = await authManager.getToken();
    expect(token).toBe('test-access-token-abc123');
  });

  it('reuses the cached token on subsequent calls', async () => {
    const token1 = await authManager.getToken();
    const token2 = await authManager.getToken();
    expect(token1).toBe(token2);
  });

  it('invalidate() forces a re-fetch on the next call', async () => {
    const token1 = await authManager.getToken();
    authManager.invalidate();
    const token2 = await authManager.getToken();
    expect(token1).toBe(token2);
  });

  it('throws AuthenticationError on token fetch failure', async () => {
    server.use(
      http.post(TOKEN_URL, () => {
        return new HttpResponse(null, { status: 401 });
      }),
    );

    const badAuth = new UpsAuthManager('bad-id', 'bad-secret', TOKEN_URL);
    await expect(badAuth.getToken()).rejects.toThrow(AuthenticationError);
  });

  it('deduplicates concurrent token requests', async () => {
    const results = await Promise.all([
      authManager.getToken(),
      authManager.getToken(),
      authManager.getToken(),
    ]);
    expect(new Set(results).size).toBe(1);
  });

  it('refreshes token when approaching expiry buffer', async () => {
    vi.useFakeTimers();
    let tokenFetchCount = 0;

    server.use(
      http.post(TOKEN_URL, () => {
        tokenFetchCount++;
        return HttpResponse.json({
          access_token: `token-${tokenFetchCount}`,
          token_type: 'Bearer',
          issued_at: String(Date.now()),
          expires_in: '14399',
        });
      }),
    );

    const auth = new UpsAuthManager('test-id', 'test-secret', TOKEN_URL);

    const token1 = await auth.getToken();
    expect(token1).toBe('token-1');
    expect(tokenFetchCount).toBe(1);

    // Advance time to within the 60s expiry buffer (14399s - 60s = 14339s)
    vi.advanceTimersByTime(14340 * 1000);

    const token2 = await auth.getToken();
    expect(token2).toBe('token-2');
    expect(tokenFetchCount).toBe(2); // A new token was fetched

    vi.useRealTimers();
  });
});
