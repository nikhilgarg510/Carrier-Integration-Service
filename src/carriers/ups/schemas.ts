import { z } from 'zod';

// ── UPS Wire Format Schemas ──

export const UpsAddressSchema = z.object({
  AddressLine: z.union([z.string(), z.array(z.string())]),
  City: z.string(),
  StateProvinceCode: z.string(),
  PostalCode: z.string(),
  CountryCode: z.string(),
});

const UpsUnitSchema = z.object({
  Code: z.string(),
  Description: z.string().optional(),
});

const UpsChargesSchema = z.object({
  CurrencyCode: z.string(),
  MonetaryValue: z.string(),
});

// ── Rate Response ──

const UpsAlertSchema = z.object({
  Code: z.string(),
  Description: z.string(),
});

const UpsRatedShipmentSchema = z.object({
  Service: z.object({
    Code: z.string(),
    Description: z.string().optional(),
  }),
  BillingWeight: z
    .object({
      UnitOfMeasurement: z.object({ Code: z.string() }),
      Weight: z.string(),
    })
    .optional(),
  TransportationCharges: UpsChargesSchema,
  ServiceOptionsCharges: UpsChargesSchema.optional(),
  TotalCharges: UpsChargesSchema,
  RatedShipmentAlert: z
    .union([UpsAlertSchema, z.array(UpsAlertSchema)])
    .optional(),
});

export type UpsRatedShipment = z.infer<typeof UpsRatedShipmentSchema>;

export const UpsRateResponseSchema = z.object({
  RateResponse: z.object({
    Response: z.object({
      ResponseStatus: z.object({
        Code: z.string(),
        Description: z.string(),
      }),
    }),
    RatedShipment: z.union([
      UpsRatedShipmentSchema,
      z.array(UpsRatedShipmentSchema),
    ]),
  }),
});

export type UpsRateResponse = z.infer<typeof UpsRateResponseSchema>;

// ── OAuth Token ──

export const UpsTokenResponseSchema = z.object({
  access_token: z.string(),
  token_type: z.string(),
  issued_at: z.string(),
  expires_in: z.string(),
});

export type UpsTokenResponse = z.infer<typeof UpsTokenResponseSchema>;

// ── Error Response ──

export const UpsErrorResponseSchema = z.object({
  response: z.object({
    errors: z.array(
      z.object({
        code: z.string(),
        message: z.string(),
      }),
    ),
  }),
});
