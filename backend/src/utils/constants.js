export const ROLES = Object.freeze({
  OWNER: 'OWNER',
  EMPLOYEE: 'EMPLOYEE',
});

export const CHANNELS = Object.freeze({
  STORE: 'STORE',
  SHOPEE_FOOD: 'SHOPEE_FOOD',
});

export const PAYMENT_METHODS = Object.freeze({
  CASH: 'CASH',
  QRIS: 'QRIS',
});

export const ORDER_STATUS = Object.freeze({
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
});

export const MOVEMENT_TYPES = Object.freeze({
  SALE: 'SALE',
  INCOMING: 'INCOMING',
  ADJUSTMENT: 'ADJUSTMENT',
});

export const MENU_CATEGORIES = Object.freeze([
  'MINUMAN_REGULER',
  'MINUMAN_JUMBO',
  'MINUMAN_VARIAN',
  'MINUMAN_VARIAN_JUMBO',
  'JASUKE',
  'SNACK_MAKANAN',
  'LAIN_LAIN',
]);

export const PRICE_SOURCES = Object.freeze(['ASLI', 'ASUMSI']);
export const RECIPE_SOURCES = Object.freeze(['ASUMSI_RESEP', 'KONFIRMASI_PIC']);
export const DATA_SOURCES = Object.freeze(['ASLI', 'ASUMSI', 'SIMULASI']);

export const STOCK_STATUS = Object.freeze({
  AMAN: 'AMAN',
  WASPADA: 'WASPADA',
  KRITIS: 'KRITIS',
});

export const ERROR_CODES = Object.freeze({
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  SHIFT_NOT_OPEN: 'SHIFT_NOT_OPEN',
  SHIFT_ALREADY_CLOSED: 'SHIFT_ALREADY_CLOSED',
  AI_UNAVAILABLE: 'AI_UNAVAILABLE',
  FEATURE_DISABLED: 'FEATURE_DISABLED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
});

export const SHIFT_STATUS = Object.freeze({
  OPEN: 'OPEN',
  CLOSED: 'CLOSED',
});

export const SHIFT_NUMBERS = Object.freeze([1, 2, 3]);

export const INFERENCE_TYPES = Object.freeze({
  FORECAST: 'FORECAST',
  STOCK_RISK: 'STOCK_RISK',
  CHAT: 'CHAT',
});
