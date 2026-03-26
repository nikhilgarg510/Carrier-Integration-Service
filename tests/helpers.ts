import type { RateRequest, RateShopRequest } from '../src/core/types.js';

const BASE_URL = 'https://wwwcie.ups.com';

export const TEST_UPS_CONFIG = {
  clientId: 'test-client-id',
  clientSecret: 'test-client-secret',
  accountNumber: '123456',
  baseUrl: BASE_URL,
};

export const sampleRateRequest: RateRequest = {
  shipper: {
    address: {
      name: 'Shipper',
      addressLines: ['123 Main St'],
      city: 'TIMONIUM',
      stateProvince: 'MD',
      postalCode: '21093',
      countryCode: 'US',
    },
    accountNumber: '123456',
  },
  shipTo: {
    address: {
      name: 'Recipient',
      addressLines: ['456 Oak Ave'],
      city: 'Alpharetta',
      stateProvince: 'GA',
      postalCode: '30005',
      countryCode: 'US',
    },
  },
  packages: [
    {
      dimensions: { length: 5, width: 5, height: 5, unit: 'in' },
      weight: { value: 1, unit: 'lb' },
    },
  ],
  serviceCode: '03',
};

export const sampleShopRequest: RateShopRequest = {
  shipper: sampleRateRequest.shipper,
  shipTo: sampleRateRequest.shipTo,
  packages: sampleRateRequest.packages,
};
