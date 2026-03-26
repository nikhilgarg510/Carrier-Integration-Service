# Cybership Carrier Integration Service

A shipping carrier integration service in TypeScript that wraps the UPS Rating API, designed for multi-carrier extensibility.

## Setup & Running

```bash
npm install
cp .env.example .env   # fill in your UPS credentials
npm test               # run all tests (no API key needed)
npm run build          # compile to dist/
```

## Design Decisions

### Extensible Architecture

The service is extensible along two axes — **carriers** and **operations**:

```
CarrierProvider (interface)              OperationType
  ├── UpsCarrierProvider                   ├── rate  ✅
  ├── FedExCarrierProvider (future)        ├── label (future)
  └── ...                                  └── track (future)
```

- A `CarrierRegistry` holds all registered providers and dispatches by carrier ID + operation type.
- Adding FedEx = new folder under `carriers/fedex/`, implement `CarrierProvider`, register it. Zero changes to existing code.
- Adding a new operation (e.g., tracking) = define the interface in `core/interfaces.ts`, implement per carrier.

### Domain vs Wire Types

```
Caller ↔ Domain Models (carrier-agnostic) ↔ UPS Wire Types (carrier-specific)
         numbers, lowercase units            strings ("15.54"), UPS codes ("LBS")
```

Pure mapper functions in `carriers/ups/mappers.ts` handle all conversion. The caller never sees UPS-specific field names or formats.

### Auth

`UpsAuthManager` handles OAuth 2.0 client-credentials transparently:
- Token cached until 60s before expiry
- Concurrent requests share a single in-flight token refresh
- Axios response interceptor catches 401, invalidates token, retries once

### Error Handling

Structured error hierarchy — no swallowed exceptions:

| Error | When |
|---|---|
| `ValidationError` | Bad input (before HTTP call) |
| `AuthenticationError` | 401 / token failure |
| `CarrierApiError` | HTTP 4xx/5xx |
| `RateLimitError` | HTTP 429 with retry info |
| `TimeoutError` | Connection timeout |
| `MalformedResponseError` | Response doesn't match schema |

## Usage

```typescript
import { CarrierRegistry, UpsCarrierProvider } from 'cybership-carrier-service';

const registry = new CarrierRegistry();
registry.register(new UpsCarrierProvider({
  clientId: process.env.UPS_CLIENT_ID!,
  clientSecret: process.env.UPS_CLIENT_SECRET!,
  accountNumber: process.env.UPS_ACCOUNT_NUMBER!,
  baseUrl: process.env.UPS_BASE_URL!,
}));

const rateOp = registry.getOperation('ups', 'rate');

// Single service rate
const result = await rateOp.getRate({
  shipper: {
    address: { addressLines: ['123 Main St'], city: 'Portland', stateProvince: 'OR', postalCode: '97201', countryCode: 'US' },
  },
  shipTo: {
    address: { addressLines: ['456 Oak Ave'], city: 'Seattle', stateProvince: 'WA', postalCode: '98101', countryCode: 'US' },
  },
  packages: [{ dimensions: { length: 10, width: 8, height: 6, unit: 'in' }, weight: { value: 5, unit: 'lb' } }],
  serviceCode: '03',
});
// result.quotes[0].totalCharges → { amount: 15.54, currency: 'USD' }

// Shop all services
const shopResult = await rateOp.shopRates({ shipper: {...}, shipTo: {...}, packages: [...] });
```

## Tests

All tests use msw to stub HTTP at the network level — no API key needed.

```
tests/
├── unit/           # Mappers, schemas, auth
├── integration/    # Full flows + error scenarios
└── mocks/          # msw handlers + UPS response fixtures
```

Run: `npm test`

## Project Structure

```
src/
├── index.ts                     # Public API exports
├── config/env.ts                # Zod-validated env config
├── core/
│   ├── types.ts                 # Domain models (Address, Package, RateQuote)
│   ├── interfaces.ts            # CarrierProvider, RateOperation
│   ├── errors.ts                # Structured error hierarchy
│   └── registry.ts              # CarrierRegistry
└── carriers/ups/
    ├── index.ts                 # UpsCarrierProvider
    ├── auth.ts                  # OAuth 2.0 token manager
    ├── client.ts                # Axios + auth interceptors
    ├── mappers.ts               # Domain ↔ UPS wire format
    ├── schemas.ts               # UPS API Zod schemas
    ├── constants.ts             # Service codes, API paths
    └── operations/rate.ts       # Rate operation
```

## What I'd Improve With More Time

- **More unit tests** — dedicated tests for the error classes, registry edge cases, and schema rejection cases. Current tests focus on integration coverage.
- **Retry middleware** — exponential backoff for transient 5xx failures, implemented as an Axios interceptor in a shared layer.
- **A second carrier** — implement FedEx to prove the abstraction holds end-to-end.
- **Logging** — structured logging (pino) with request correlation via the `transId` header already generated per-request.
- **Rate caching** — cache responses by origin+destination+package hash with a short TTL.
- **OpenAPI codegen** — generate UPS wire types from their OpenAPI spec instead of hand-writing Zod schemas.
