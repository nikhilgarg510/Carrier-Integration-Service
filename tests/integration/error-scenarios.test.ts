import { describe, it, expect } from 'vitest';
import { http, HttpResponse, delay } from 'msw';
import { server } from '../mocks/server.js';
import { CarrierRegistry } from '../../src/core/registry.js';
import { UpsCarrierProvider } from '../../src/carriers/ups/index.js';
import type { RateOperation } from '../../src/core/interfaces.js';
import {
  ValidationError,
  CarrierApiError,
  RateLimitError,
  TimeoutError,
  MalformedResponseError,
  AuthenticationError,
} from '../../src/core/errors.js';
import { TEST_UPS_CONFIG, sampleRateRequest } from '../helpers.js';

const BASE_URL = 'https://wwwcie.ups.com';

describe('Error scenarios (integration)', () => {
  function setup(overrides?: Partial<typeof TEST_UPS_CONFIG>): RateOperation {
    const registry = new CarrierRegistry();
    registry.register(
      new UpsCarrierProvider({ ...TEST_UPS_CONFIG, ...overrides }),
    );
    return registry.getOperation('ups', 'rate');
  }

  it('throws ValidationError for invalid input (before any HTTP call)', async () => {
    const rateOp = setup();
    const badRequest = {
      ...sampleRateRequest,
      packages: [], // min 1
    };
    await expect(rateOp.getRate(badRequest as any)).rejects.toThrow(
      ValidationError,
    );
  });

  it('throws ValidationError for missing serviceCode on getRate', async () => {
    const rateOp = setup();
    const { serviceCode, ...shopRequest } = sampleRateRequest;
    await expect(rateOp.getRate(shopRequest as any)).rejects.toThrow(
      ValidationError,
    );
  });

  it('throws CarrierApiError on HTTP 500', async () => {
    server.use(
      http.post(`${BASE_URL}/api/rating/v2403/rate`, () => {
        return HttpResponse.json(
          { response: { errors: [{ code: '999', message: 'Internal error' }] } },
          { status: 500 },
        );
      }),
    );

    const rateOp = setup();
    await expect(rateOp.getRate(sampleRateRequest)).rejects.toThrow(
      CarrierApiError,
    );
  });

  it('throws RateLimitError on HTTP 429', async () => {
    server.use(
      http.post(`${BASE_URL}/api/rating/v2403/rate`, () => {
        return new HttpResponse(null, {
          status: 429,
          headers: { 'retry-after': '30' },
        });
      }),
    );

    const rateOp = setup();
    try {
      await rateOp.getRate(sampleRateRequest);
      expect.fail('Should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(RateLimitError);
      expect((error as RateLimitError).retryAfterMs).toBe(30_000);
    }
  });

  it('throws TimeoutError on connection timeout', async () => {
    server.use(
      http.post(`${BASE_URL}/api/rating/v2403/rate`, async () => {
        await delay('infinite');
        return HttpResponse.json({});
      }),
    );

    // Use a very short timeout to trigger ECONNABORTED
    const rateOp = setup({ timeoutMs: 50 });
    await expect(rateOp.getRate(sampleRateRequest)).rejects.toThrow(
      TimeoutError,
    );
  });

  it('throws MalformedResponseError on unexpected response shape', async () => {
    server.use(
      http.post(`${BASE_URL}/api/rating/v2403/rate`, () => {
        return HttpResponse.json({ unexpected: 'data' });
      }),
    );

    const rateOp = setup();
    await expect(rateOp.getRate(sampleRateRequest)).rejects.toThrow(
      MalformedResponseError,
    );
  });

  it('throws AuthenticationError when token endpoint fails', async () => {
    server.use(
      http.post(`${BASE_URL}/security/v1/oauth/token`, () => {
        return new HttpResponse(null, { status: 401 });
      }),
    );

    // Create a fresh provider so it needs to fetch a new token
    const registry = new CarrierRegistry();
    registry.register(new UpsCarrierProvider(TEST_UPS_CONFIG));
    const rateOp = registry.getOperation('ups', 'rate');

    await expect(rateOp.getRate(sampleRateRequest)).rejects.toThrow(
      AuthenticationError,
    );
  });

  it('retries once on 401 then succeeds with fresh token', async () => {
    let callCount = 0;
    server.use(
      http.post(`${BASE_URL}/api/rating/v2403/rate`, () => {
        callCount++;
        if (callCount === 1) {
          return new HttpResponse(null, { status: 401 });
        }
        // Second call succeeds
        return HttpResponse.json({
          RateResponse: {
            Response: { ResponseStatus: { Code: '1', Description: 'Success' } },
            RatedShipment: {
              Service: { Code: '03' },
              TransportationCharges: { CurrencyCode: 'USD', MonetaryValue: '10.00' },
              TotalCharges: { CurrencyCode: 'USD', MonetaryValue: '10.00' },
            },
          },
        });
      }),
    );

    const rateOp = setup();
    const response = await rateOp.getRate(sampleRateRequest);
    expect(response.quotes).toHaveLength(1);
    expect(callCount).toBe(2);
  });
});
