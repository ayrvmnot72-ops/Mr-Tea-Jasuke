import { MOVEMENT_TYPES } from './constants.js';

/**
 * Agregasi mutasi stok dalam satu shift.
 * - INCOMING            -> menambah incoming
 * - SALE                -> menambah used
 * - ADJUSTMENT + orderId (pemulihan stok akibat pembatalan order) -> mengurangi used,
 *   sehingga pemakaian bersih konsisten dan tidak muncul selisih palsu saat tutup shift.
 * ADJUSTMENT tanpa orderId (penyesuaian tutup shift) tidak dihitung.
 */
export function aggregateShiftMovements(movements) {
  const incomingMap = new Map();
  const usedMap = new Map();

  for (const mov of movements) {
    const qty = Number(mov.quantity);
    if (mov.type === MOVEMENT_TYPES.INCOMING) {
      incomingMap.set(mov.ingredientId, (incomingMap.get(mov.ingredientId) ?? 0) + qty);
    } else if (mov.type === MOVEMENT_TYPES.SALE) {
      usedMap.set(mov.ingredientId, (usedMap.get(mov.ingredientId) ?? 0) + Math.abs(qty));
    } else if (mov.type === MOVEMENT_TYPES.ADJUSTMENT && mov.orderId != null) {
      usedMap.set(mov.ingredientId, (usedMap.get(mov.ingredientId) ?? 0) - qty);
    }
  }

  return { incomingMap, usedMap };
}