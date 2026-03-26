export const UPS_CARRIER_ID = 'ups';

export const UPS_API_PATHS = {
  OAUTH_TOKEN: '/security/v1/oauth/token',
  RATING: '/api/rating/v2403',
} as const;

// Common domestic service codes — extend as needed
export const UPS_SERVICE_CODES: Record<string, string> = {
  '01': 'UPS Next Day Air',
  '02': 'UPS 2nd Day Air',
  '03': 'UPS Ground',
  '12': 'UPS 3 Day Select',
  '13': 'UPS Next Day Air Saver',
  '14': 'UPS Next Day Air Early',
};

export const DIMENSION_UNIT_MAP: Record<string, string> = {
  in: 'IN',
  cm: 'CM',
};

export const DIMENSION_UNIT_REVERSE: Record<string, 'in' | 'cm'> = {
  IN: 'in',
  CM: 'cm',
};

export const WEIGHT_UNIT_MAP: Record<string, string> = {
  lb: 'LBS',
  kg: 'KGS',
};

export const WEIGHT_UNIT_REVERSE: Record<string, 'lb' | 'kg'> = {
  LBS: 'lb',
  KGS: 'kg',
};
