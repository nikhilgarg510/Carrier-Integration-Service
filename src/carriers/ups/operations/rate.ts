import { AxiosError } from 'axios';
import type { AxiosInstance } from 'axios';
import { ZodError } from 'zod';
import type { RateOperation } from '../../../core/interfaces.js';
import type {
  RateRequest,
  RateShopRequest,
  RateResponse,
  RateShopResponse,
} from '../../../core/types.js';
import { RateRequestSchema, RateShopRequestSchema } from '../../../core/types.js';
import {
  CybershipError,
  ValidationError,
  MalformedResponseError,
  CarrierApiError,
  RateLimitError,
  TimeoutError,
  AuthenticationError,
} from '../../../core/errors.js';
import { UpsRateResponseSchema } from '../schemas.js';
import { toUpsRateRequest, fromUpsRateResponse } from '../mappers.js';
import { UPS_API_PATHS, UPS_CARRIER_ID } from '../constants.js';

export class UpsRateOperation implements RateOperation {
  constructor(
    private readonly httpClient: AxiosInstance,
    private readonly accountNumber: string,
  ) {}

  async getRate(request: RateRequest): Promise<RateResponse> {
    const parsed = RateRequestSchema.safeParse(request);
    if (!parsed.success) throw new ValidationError(parsed.error.errors);

    const body = toUpsRateRequest(parsed.data, this.accountNumber);
    const data = await this.callUps(`${UPS_API_PATHS.RATING}/rate`, body);

    const upsResult = UpsRateResponseSchema.safeParse(data);
    if (!upsResult.success) {
      throw new MalformedResponseError(UPS_CARRIER_ID, upsResult.error.errors);
    }

    return { quotes: fromUpsRateResponse(upsResult.data) };
  }

  async shopRates(request: RateShopRequest): Promise<RateShopResponse> {
    const parsed = RateShopRequestSchema.safeParse(request);
    if (!parsed.success) throw new ValidationError(parsed.error.errors);

    const body = toUpsRateRequest(parsed.data, this.accountNumber);
    const data = await this.callUps(`${UPS_API_PATHS.RATING}/shop`, body);

    const upsResult = UpsRateResponseSchema.safeParse(data);
    if (!upsResult.success) {
      throw new MalformedResponseError(UPS_CARRIER_ID, upsResult.error.errors);
    }

    return { quotes: fromUpsRateResponse(upsResult.data) };
  }

  private async callUps(path: string, body: unknown): Promise<unknown> {
    try {
      const response = await this.httpClient.post(path, body);
      return response.data;
    } catch (error) {
      throw this.classifyError(error);
    }
  }

  private classifyError(error: unknown): Error {
    if (error instanceof AxiosError) {
      if (error.code === 'ECONNABORTED') {
        return new TimeoutError(
          UPS_CARRIER_ID,
          error.config?.timeout ?? 10_000,
        );
      }
      const status = error.response?.status;
      if (status === 401) {
        return new AuthenticationError(UPS_CARRIER_ID, error);
      }
      if (status === 429) {
        const retryAfter = error.response?.headers?.['retry-after'];
        const retryMs = retryAfter
          ? parseInt(retryAfter, 10) * 1000
          : undefined;
        return new RateLimitError(UPS_CARRIER_ID, retryMs);
      }
      return new CarrierApiError(
        UPS_CARRIER_ID,
        status ?? 0,
        error.response?.data,
      );
    }
    // Already a domain error (e.g., AuthenticationError from auth manager) — pass through
    if (error instanceof CybershipError) {
      return error;
    }
    if (error instanceof ZodError) {
      return new MalformedResponseError(UPS_CARRIER_ID, error.errors);
    }
    // Wrap any unexpected errors so callers always receive a CybershipError
    return new CybershipError(
      error instanceof Error ? error.message : 'Unknown error',
      'CARRIER_UNKNOWN_ERROR',
      error,
    );
  }
}
