import type { Address, RateQuote, RateRequest, RateShopRequest } from '../../core/types.js';
import type { UpsRatedShipment, UpsRateResponse } from './schemas.js';
import {
  UPS_CARRIER_ID,
  UPS_SERVICE_CODES,
  DIMENSION_UNIT_MAP,
  WEIGHT_UNIT_MAP,
  WEIGHT_UNIT_REVERSE,
} from './constants.js';

// ── Domain → UPS Wire Format ──

function mapAddressToUps(address: Address) {
  return {
    AddressLine: address.addressLines,
    City: address.city,
    StateProvinceCode: address.stateProvince,
    PostalCode: address.postalCode,
    CountryCode: address.countryCode,
  };
}

function mapPackagesToUps(packages: RateRequest['packages']) {
  const mapped = packages.map((pkg) => ({
    PackagingType: {
      Code: '02',
      Description: 'Package',
    },
    Dimensions: {
      UnitOfMeasurement: {
        Code: DIMENSION_UNIT_MAP[pkg.dimensions.unit] ?? 'IN',
      },
      Length: String(pkg.dimensions.length),
      Width: String(pkg.dimensions.width),
      Height: String(pkg.dimensions.height),
    },
    PackageWeight: {
      UnitOfMeasurement: {
        Code: WEIGHT_UNIT_MAP[pkg.weight.unit] ?? 'LBS',
      },
      Weight: String(pkg.weight.value),
    },
  }));

  // UPS accepts a single object or an array
  return mapped.length === 1 ? mapped[0] : mapped;
}

/** Map domain RateRequest to UPS wire format */
export function toUpsRateRequest(
  input: RateRequest | RateShopRequest,
  accountNumber: string,
) {
  const shipFrom = input.shipFrom ?? input.shipper;
  const shipperName = input.shipper.address.name ?? 'Shipper';
  const shipToName = input.shipTo.address.name ?? 'Recipient';
  const shipFromName = shipFrom.address.name ?? 'ShipFrom';

  const shipment: Record<string, unknown> = {
    Shipper: {
      Name: shipperName,
      ShipperNumber: input.shipper.accountNumber ?? accountNumber,
      Address: mapAddressToUps(input.shipper.address),
    },
    ShipTo: {
      Name: shipToName,
      Address: mapAddressToUps(input.shipTo.address),
    },
    ShipFrom: {
      Name: shipFromName,
      Address: mapAddressToUps(shipFrom.address),
    },
    PaymentDetails: {
      ShipmentCharge: {
        Type: '01',
        BillShipper: {
          AccountNumber: input.shipper.accountNumber ?? accountNumber,
        },
      },
    },
    NumOfPieces: String(input.packages.length),
    Package: mapPackagesToUps(input.packages),
  };

  // Only add Service if a specific service code is requested (not for shop)
  if ('serviceCode' in input && input.serviceCode) {
    shipment.Service = {
      Code: input.serviceCode,
      Description: UPS_SERVICE_CODES[input.serviceCode] ?? '',
    };
  }

  return {
    RateRequest: {
      Request: {
        TransactionReference: {
          CustomerContext: 'cybership-rate-request',
        },
      },
      Shipment: shipment,
    },
  };
}

// ── UPS Wire Format → Domain ──

function normalizeShipments(
  rated: UpsRateResponse['RateResponse']['RatedShipment'],
): UpsRatedShipment[] {
  return Array.isArray(rated) ? rated : [rated];
}

function normalizeAlerts(
  alerts: UpsRatedShipment['RatedShipmentAlert'],
): string[] {
  if (!alerts) return [];
  const arr = Array.isArray(alerts) ? alerts : [alerts];
  return arr.map((a) => a.Description);
}

function parseCharges(charges: { CurrencyCode: string; MonetaryValue: string }) {
  return {
    amount: parseFloat(charges.MonetaryValue),
    currency: charges.CurrencyCode,
  };
}

/** Map UPS rate response to domain RateQuote[] */
export function fromUpsRateResponse(raw: UpsRateResponse): RateQuote[] {
  const shipments = normalizeShipments(raw.RateResponse.RatedShipment);

  return shipments.map((shipment) => {
    const quote: RateQuote = {
      carrierId: UPS_CARRIER_ID,
      serviceCode: shipment.Service.Code,
      serviceName:
        UPS_SERVICE_CODES[shipment.Service.Code] ??
        shipment.Service.Description ??
        'Unknown Service',
      totalCharges: parseCharges(shipment.TotalCharges),
      transportationCharges: parseCharges(shipment.TransportationCharges),
    };

    if (shipment.ServiceOptionsCharges) {
      quote.serviceOptionCharges = parseCharges(shipment.ServiceOptionsCharges);
    }

    if (shipment.BillingWeight) {
      const unitCode = shipment.BillingWeight.UnitOfMeasurement.Code;
      quote.billingWeight = {
        value: parseFloat(shipment.BillingWeight.Weight),
        unit: WEIGHT_UNIT_REVERSE[unitCode] ?? 'lb',
      };
    }

    const warnings = normalizeAlerts(shipment.RatedShipmentAlert);
    if (warnings.length > 0) {
      quote.warnings = warnings;
    }

    return quote;
  });
}
