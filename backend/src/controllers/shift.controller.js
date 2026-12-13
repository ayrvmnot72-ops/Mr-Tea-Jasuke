import * as shiftService from '../services/shift.service.js';
import { sendSuccess } from '../utils/response.js';

export async function getShifts(req, res, next) {
  try {
    const shifts = await shiftService.listShifts(req.query);

    return sendSuccess(res, {
      message: 'Daftar shift',
      data: shifts,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getCurrentShift(_req, res, next) {
  try {
    const shift = await shiftService.getCurrentShift();

    return sendSuccess(res, {
      message: shift ? 'Shift aktif ditemukan' : 'Belum ada shift yang sedang OPEN',
      data: shift,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getShiftById(req, res, next) {
  try {
    const shift = await shiftService.getShiftById(req.params.id);

    return sendSuccess(res, {
      message: 'Detail shift',
      data: shift,
    });
  } catch (err) {
    return next(err);
  }
}

export async function openShift(req, res, next) {
  try {
    const shift = await shiftService.openShift({
      shiftNumber: req.body.shiftNumber,
      userId: req.user.id,
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: `Shift ${shift.shiftNumber} berhasil dibuka`,
      data: shift,
    });
  } catch (err) {
    return next(err);
  }
}

export async function closeShift(req, res, next) {
  try {
    const result = await shiftService.closeShift({
      shiftId: req.params.id,
      counts: req.body.counts,
      userId: req.user.id,
    });

    return sendSuccess(res, {
      message: `Shift ${result.shift.shiftNumber} berhasil ditutup`,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}