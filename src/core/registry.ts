import type { CarrierProvider, OperationType, OperationMap } from './interfaces.js';
import {
  CarrierAlreadyRegisteredError,
  CarrierNotFoundError,
  OperationNotSupportedError,
} from './errors.js';

/** Central registry for carrier providers */
export class CarrierRegistry {
  private providers = new Map<string, CarrierProvider>();

  register(provider: CarrierProvider): void {
    if (this.providers.has(provider.carrierId)) {
      throw new CarrierAlreadyRegisteredError(provider.carrierId);
    }
    this.providers.set(provider.carrierId, provider);
  }

  getProvider(carrierId: string): CarrierProvider {
    const provider = this.providers.get(carrierId);
    if (!provider) throw new CarrierNotFoundError(carrierId);
    return provider;
  }

  /** Get a typed operation from a specific carrier */
  getOperation<T extends OperationType>(
    carrierId: string,
    operationType: T,
  ): OperationMap[T] {
    const provider = this.getProvider(carrierId);
    const op = provider.getOperation(operationType);
    if (!op) throw new OperationNotSupportedError(carrierId, operationType);
    return op;
  }

  listCarriers(): string[] {
    return Array.from(this.providers.keys());
  }
}
