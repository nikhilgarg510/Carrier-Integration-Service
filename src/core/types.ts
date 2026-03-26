import { z } from 'zod';

// ── Primitives ──

export const AddressSchema = z.object({
  name: z.string().optional(),
  addressLines: z.array(z.string()).min(1).max(3),
  city: z.string().min(1),
  stateProvince: z.string().min(1),
  postalCode: z.string().min(1),
  countryCode: z.string().length(2),
});
export type Address = z.infer<typeof AddressSchema>;

export const DimensionsSchema = z.object({
  length: z.number().positive(),
  width: z.number().positive(),
  height: z.number().positive(),
  unit: z.enum(['in', 'cm']),
});
export type Dimensions = z.infer<typeof DimensionsSchema>;

export const WeightSchema = z.object({
  value: z.number().positive(),
  unit: z.enum(['lb', 'kg']),
});
export type Weight = z.infer<typeof WeightSchema>;

export const PackageSchema = z.object({
  dimensions: DimensionsSchema,
  weight: WeightSchema,
});
export type Package = z.infer<typeof PackageSchema>;

// ── Money ──

export const MoneySchema = z.object({
  amount: z.number(),
  currency: z.string().length(3),
});
export type Money = z.infer<typeof MoneySchema>;

// ── Rate Request ──

export const RateRequestSchema = z.object({
  shipper: z.object({
    address: AddressSchema,
    accountNumber: z.string().optional(),
  }),
  shipTo: z.object({
    address: AddressSchema,
  }),
  shipFrom: z
    .object({
      address: AddressSchema,
    })
    .optional(),
  packages: z.array(PackageSchema).min(1),
  serviceCode: z.string().min(1),
});
export type RateRequest = z.infer<typeof RateRequestSchema>;

export const RateShopRequestSchema = RateRequestSchema.omit({
  serviceCode: true,
});
export type RateShopRequest = z.infer<typeof RateShopRequestSchema>;

// ── Rate Response ──

export const RateQuoteSchema = z.object({
  carrierId: z.string(),
  serviceCode: z.string(),
  serviceName: z.string(),
  totalCharges: MoneySchema,
  transportationCharges: MoneySchema,
  serviceOptionCharges: MoneySchema.optional(),
  billingWeight: WeightSchema.optional(),
  warnings: z.array(z.string()).optional(),
});
export type RateQuote = z.infer<typeof RateQuoteSchema>;

export const RateResponseSchema = z.object({
  quotes: z.array(RateQuoteSchema).min(1),
});
export type RateResponse = z.infer<typeof RateResponseSchema>;

export type RateShopResponse = RateResponse;
