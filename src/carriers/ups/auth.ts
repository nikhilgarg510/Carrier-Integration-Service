import axios from 'axios';
import { UpsTokenResponseSchema } from './schemas.js';
import { AuthenticationError } from '../../core/errors.js';

interface TokenStore {
  accessToken: string;
  expiresAt: number; // Unix ms
}

/** Manages UPS OAuth 2.0 client-credentials flow with token caching */
export class UpsAuthManager {
  private tokenStore: TokenStore | null = null;
  private refreshPromise: Promise<string> | null = null;

  constructor(
    private readonly clientId: string,
    private readonly clientSecret: string,
    private readonly tokenUrl: string,
    /** Refresh token this many ms before actual expiry to avoid race conditions */
    private readonly expiryBufferMs: number = 60_000,
  ) {}

  /**
   * Returns a valid access token.
   * Transparently fetches/refreshes as needed.
   * Concurrent callers share a single in-flight refresh.
   */
  async getToken(): Promise<string> {
    if (
      this.tokenStore &&
      Date.now() < this.tokenStore.expiresAt - this.expiryBufferMs
    ) {
      return this.tokenStore.accessToken;
    }

    if (!this.refreshPromise) {
      this.refreshPromise = this.fetchToken().finally(() => {
        this.refreshPromise = null;
      });
    }

    return this.refreshPromise;
  }

  /** Force-clear the cached token (used on 401 retry) */
  invalidate(): void {
    this.tokenStore = null;
  }

  private async fetchToken(): Promise<string> {
    const credentials = Buffer.from(
      `${this.clientId}:${this.clientSecret}`,
    ).toString('base64');

    try {
      const response = await axios.post(
        this.tokenUrl,
        'grant_type=client_credentials',
        {
          headers: {
            Authorization: `Basic ${credentials}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        },
      );

      const parsed = UpsTokenResponseSchema.parse(response.data);
      const expiresInMs = parseInt(parsed.expires_in, 10) * 1000;

      this.tokenStore = {
        accessToken: parsed.access_token,
        expiresAt: Date.now() + expiresInMs,
      };

      return this.tokenStore.accessToken;
    } catch (error) {
      this.tokenStore = null;
      throw new AuthenticationError('ups', error);
    }
  }
}
