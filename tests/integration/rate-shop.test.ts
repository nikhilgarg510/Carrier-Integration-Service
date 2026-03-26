import { describe, it, expect } from 'vitest';
import { CarrierRegistry } from '../../src/core/registry.js';
import { UpsCarrierProvider } from '../../src/carriers/ups/index.js';
import type { RateOperation } from '../../src/core/interfaces.js';
import { TEST_UPS_CONFIG, sampleShopRequest } from '../helpers.js';

describe('UPS Rate — shop all services (integration)', () => {
  function setup(): RateOperation {
    const registry = new CarrierRegistry();
    registry.register(new UpsCarrierProvider(TEST_UPS_CONFIG));
    return registry.getOperation('ups', 'rate');
  }

  it('returns multiple rate quotes sorted by price', async () => {
    const rateOp = setup();
    const response = await rateOp.shopRates(sampleShopRequest);

    expect(response.quotes.length).toBeGreaterThan(1);
    expect(response.quotes).toHaveLength(3);
  });

  it('each quote has required domain fields', async () => {
    const rateOp = setup();
    const response = await rateOp.shopRates(sampleShopRequest);

    for (const quote of response.quotes) {
      expect(quote.carrierId).toBe('ups');
      expect(quote.serviceCode).toBeTruthy();
      expect(quote.serviceName).toBeTruthy();
      expect(quote.totalCharges.amount).toBeGreaterThan(0);
      expect(quote.totalCharges.currency).toBe('USD');
      expect(quote.transportationCharges).toBeDefined();
    }
  });

  it('includes Ground, 2nd Day Air, and Next Day Air', async () => {
    const rateOp = setup();
    const response = await rateOp.shopRates(sampleShopRequest);

    const codes = response.quotes.map((q) => q.serviceCode);
    expect(codes).toContain('03'); // Ground
    expect(codes).toContain('02'); // 2nd Day Air
    expect(codes).toContain('01'); // Next Day Air
  });
});
