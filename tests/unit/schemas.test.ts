import { describe, it, expect } from 'vitest';
import { AddressSchema, PackageSchema, RateRequestSchema } from '../../src/core/types.js';
import { UpsRateResponseSchema, UpsTokenResponseSchema } from '../../src/carriers/ups/schemas.js';
import rateFixture from '../mocks/fixtures/ups-rate-response.json';
import shopFixture from '../mocks/fixtures/ups-shop-response.json';
import tokenFixture from '../mocks/fixtures/ups-token-response.json';

describe('Domain schemas', () => {
  it('validates a correct address', () => {
    const result = AddressSchema.safeParse({
      addressLines: ['123 Main St'],
      city: 'Portland',
      stateProvince: 'OR',
      postalCode: '97201',
      countryCode: 'US',
    });
    expect(result.success).toBe(true);
  });

  it('rejects address with wrong country code length', () => {
    const result = AddressSchema.safeParse({
      addressLines: ['123 Main St'],
      city: 'Portland',
      stateProvince: 'OR',
      postalCode: '97201',
      countryCode: 'USA',
    });
    expect(result.success).toBe(false);
  });

  it('rejects package with negative weight', () => {
    const result = PackageSchema.safeParse({
      dimensions: { length: 5, width: 5, height: 5, unit: 'in' },
      weight: { value: -1, unit: 'lb' },
    });
    expect(result.success).toBe(false);
  });

  it('rejects RateRequest with empty packages', () => {
    const result = RateRequestSchema.safeParse({
      shipper: {
        address: {
          addressLines: ['123 Main St'],
          city: 'Portland',
          stateProvince: 'OR',
          postalCode: '97201',
          countryCode: 'US',
        },
      },
      shipTo: {
        address: {
          addressLines: ['456 Oak Ave'],
          city: 'Seattle',
          stateProvince: 'WA',
          postalCode: '98101',
          countryCode: 'US',
        },
      },
      packages: [],
      serviceCode: '03',
    });
    expect(result.success).toBe(false);
  });
});

describe('UPS wire schemas', () => {
  it('validates a real single-service rate response', () => {
    expect(UpsRateResponseSchema.safeParse(rateFixture).success).toBe(true);
  });

  it('validates a real multi-service shop response', () => {
    expect(UpsRateResponseSchema.safeParse(shopFixture).success).toBe(true);
  });

  it('validates a real token response', () => {
    expect(UpsTokenResponseSchema.safeParse(tokenFixture).success).toBe(true);
  });
});
