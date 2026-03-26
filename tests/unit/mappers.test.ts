import { describe, it, expect } from 'vitest';
import { toUpsRateRequest, fromUpsRateResponse } from '../../src/carriers/ups/mappers.js';
import { sampleRateRequest, sampleShopRequest } from '../helpers.js';
import rateFixture from '../mocks/fixtures/ups-rate-response.json';
import shopFixture from '../mocks/fixtures/ups-shop-response.json';
import type { UpsRateResponse } from '../../src/carriers/ups/schemas.js';

describe('toUpsRateRequest', () => {
  it('maps domain request to UPS wire format', () => {
    const result = toUpsRateRequest(sampleRateRequest, '123456');
    const shipment = result.RateRequest.Shipment;

    expect(shipment.Shipper.Name).toBe('Shipper');
    expect(shipment.Shipper.ShipperNumber).toBe('123456');
    expect(shipment.Shipper.Address.City).toBe('TIMONIUM');
    expect(shipment.ShipTo.Name).toBe('Recipient');
    expect(shipment.Service).toEqual({ Code: '03', Description: 'UPS Ground' });
    expect(shipment.NumOfPieces).toBe('1');
  });

  it('converts dimensions and weight to strings with UPS unit codes', () => {
    const result = toUpsRateRequest(sampleRateRequest, '123456');
    const pkg = result.RateRequest.Shipment.Package;

    expect(pkg.Dimensions.Length).toBe('5');
    expect(pkg.Dimensions.UnitOfMeasurement.Code).toBe('IN');
    expect(pkg.PackageWeight.Weight).toBe('1');
    expect(pkg.PackageWeight.UnitOfMeasurement.Code).toBe('LBS');
  });

  it('omits Service for shop requests', () => {
    const result = toUpsRateRequest(sampleShopRequest, '123456');
    expect(result.RateRequest.Shipment.Service).toBeUndefined();
  });
});

describe('fromUpsRateResponse', () => {
  it('parses single-service response into a domain RateQuote', () => {
    const quotes = fromUpsRateResponse(rateFixture as UpsRateResponse);

    expect(quotes).toHaveLength(1);
    expect(quotes[0].carrierId).toBe('ups');
    expect(quotes[0].serviceCode).toBe('03');
    expect(quotes[0].serviceName).toBe('UPS Ground');
    expect(quotes[0].totalCharges).toEqual({ amount: 15.54, currency: 'USD' });
    expect(quotes[0].billingWeight).toEqual({ value: 7.0, unit: 'lb' });
  });

  it('parses multi-service shop response', () => {
    const quotes = fromUpsRateResponse(shopFixture as UpsRateResponse);

    expect(quotes).toHaveLength(3);
    expect(quotes.map((q) => q.serviceCode)).toEqual(['03', '02', '01']);
  });

  it('extracts warnings from RatedShipmentAlert', () => {
    const quotes = fromUpsRateResponse(rateFixture as UpsRateResponse);
    expect(quotes[0].warnings).toHaveLength(2);
    expect(quotes[0].warnings![0]).toContain('invoice may vary');
  });
});
