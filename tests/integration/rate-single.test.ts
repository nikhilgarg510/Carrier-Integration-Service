import { describe, it, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../mocks/server.js';
import rateFixture from '../mocks/fixtures/ups-rate-response.json';
import { CarrierRegistry } from '../../src/core/registry.js';
import { UpsCarrierProvider } from '../../src/carriers/ups/index.js';
import type { RateOperation } from '../../src/core/interfaces.js';
import { TEST_UPS_CONFIG, sampleRateRequest } from '../helpers.js';

const BASE_URL = 'https://wwwcie.ups.com';

describe('UPS Rate — single service (integration)', () => {
  function setup(): RateOperation {
    const registry = new CarrierRegistry();
    registry.register(new UpsCarrierProvider(TEST_UPS_CONFIG));
    return registry.getOperation('ups', 'rate');
  }

  it('returns a normalized rate quote for UPS Ground', async () => {
    const rateOp = setup();
    const response = await rateOp.getRate(sampleRateRequest);

    expect(response.quotes).toHaveLength(1);

    const quote = response.quotes[0];
    expect(quote.carrierId).toBe('ups');
    expect(quote.serviceCode).toBe('03');
    expect(quote.serviceName).toBe('UPS Ground');
    expect(quote.totalCharges.amount).toBe(15.54);
    expect(quote.totalCharges.currency).toBe('USD');
    expect(quote.transportationCharges.amount).toBe(15.54);
    expect(quote.billingWeight).toEqual({ value: 7.0, unit: 'lb' });
  });

  it('includes warnings from the UPS response', async () => {
    const rateOp = setup();
    const response = await rateOp.getRate(sampleRateRequest);

    expect(response.quotes[0].warnings).toBeDefined();
    expect(response.quotes[0].warnings!.length).toBeGreaterThan(0);
  });

  it('sends correctly formatted UPS request payload', async () => {
    let capturedBody: any;
    server.use(
      http.post(`${BASE_URL}/api/rating/v2403/rate`, async ({ request }) => {
        capturedBody = await request.json();
        return HttpResponse.json(rateFixture);
      }),
    );

    const rateOp = setup();
    await rateOp.getRate(sampleRateRequest);

    // Verify domain model was correctly transformed to UPS wire format
    const shipment = capturedBody.RateRequest.Shipment;
    expect(shipment.Shipper.Name).toBe('Shipper');
    expect(shipment.Shipper.ShipperNumber).toBe('123456');
    expect(shipment.Shipper.Address.City).toBe('TIMONIUM');
    expect(shipment.Shipper.Address.CountryCode).toBe('US');
    expect(shipment.ShipTo.Address.City).toBe('Alpharetta');
    expect(shipment.Service.Code).toBe('03');
    expect(shipment.Package.PackageWeight.Weight).toBe('1');
    expect(shipment.Package.PackageWeight.UnitOfMeasurement.Code).toBe('LBS');
    expect(shipment.Package.Dimensions.UnitOfMeasurement.Code).toBe('IN');
    expect(shipment.NumOfPieces).toBe('1');
  });

  it('the caller never sees UPS-specific field names', async () => {
    const rateOp = setup();
    const response = await rateOp.getRate(sampleRateRequest);

    const json = JSON.stringify(response);
    // No UPS wire-format keys should leak
    expect(json).not.toContain('MonetaryValue');
    expect(json).not.toContain('RatedShipment');
    expect(json).not.toContain('CurrencyCode');
  });
});
