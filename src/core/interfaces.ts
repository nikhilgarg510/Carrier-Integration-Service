import type {
  RateRequest,
  RateShopRequest,
  RateResponse,
  RateShopResponse,
} from './types.js';

// ── Operation types ──

export type OperationType = 'rate' | 'label' | 'track' | 'addressValidation';

/** Rating operation — get a rate for a specific service or shop across all services */
export interface RateOperation {
  getRate(request: RateRequest): Promise<RateResponse>;
  shopRates(request: RateShopRequest): Promise<RateShopResponse>;
}

// Stub interfaces for future operations
export interface LabelOperation {}
export interface TrackOperation {}
export interface AddressValidationOperation {}

/** Maps each operation type to its interface */
export interface OperationMap {
  rate: RateOperation;
  label: LabelOperation;
  track: TrackOperation;
  addressValidation: AddressValidationOperation;
}

// ── Carrier provider ──

/** Every carrier (UPS, FedEx, USPS, DHL) implements this */
export interface CarrierProvider {
  readonly carrierId: string;
  readonly displayName: string;

  /** Return the operation implementation, or undefined if not supported */
  getOperation<T extends OperationType>(type: T): OperationMap[T] | undefined;

  /** List supported operation types */
  supportedOperations(): OperationType[];
}
