import { http, HttpResponse } from 'msw';
import tokenResponse from './fixtures/ups-token-response.json';
import rateResponse from './fixtures/ups-rate-response.json';
import shopResponse from './fixtures/ups-shop-response.json';

const BASE_URL = 'https://wwwcie.ups.com';

export const handlers = [
  // OAuth token endpoint
  http.post(`${BASE_URL}/security/v1/oauth/token`, () => {
    return HttpResponse.json(tokenResponse);
  }),

  // Rate endpoint (single service)
  http.post(`${BASE_URL}/api/rating/v2403/rate`, () => {
    return HttpResponse.json(rateResponse);
  }),

  // Shop endpoint (all services)
  http.post(`${BASE_URL}/api/rating/v2403/shop`, () => {
    return HttpResponse.json(shopResponse);
  }),
];
