import type {
  CarrierProvider,
  OperationType,
  OperationMap,
} from '../../core/interfaces.js';
import { UPS_CARRIER_ID } from './constants.js';
import { UpsAuthManager } from './auth.js';
import { createUpsHttpClient } from './client.js';
import { UpsRateOperation } from './operations/rate.js';

export interface UpsCarrierConfig {
  clientId: string;
  clientSecret: string;
  accountNumber: string;
  baseUrl: string;
  timeoutMs?: number;
}

export class UpsCarrierProvider implements CarrierProvider {
  readonly carrierId = UPS_CARRIER_ID;
  readonly displayName = 'UPS';

  private readonly rateOperation: UpsRateOperation;

  constructor(config: UpsCarrierConfig) {
    const authManager = new UpsAuthManager(
      config.clientId,
      config.clientSecret,
      `${config.baseUrl}/security/v1/oauth/token`,
    );
    const httpClient = createUpsHttpClient(
      authManager,
      config.baseUrl,
      config.timeoutMs,
    );
    this.rateOperation = new UpsRateOperation(
      httpClient,
      config.accountNumber,
    );
  }

  getOperation<T extends OperationType>(type: T): OperationMap[T] | undefined {
    if (type === 'rate') return this.rateOperation as OperationMap[T];
    return undefined;
  }

  supportedOperations(): OperationType[] {
    return ['rate'];
  }
}
