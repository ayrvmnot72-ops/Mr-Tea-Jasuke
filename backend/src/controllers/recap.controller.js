import * as recapService from '../services/recap.service.js';
import { sendSuccess } from '../utils/response.js';

export async function getRecaps(req, res, next) {
  try {
    const recaps = await recapService.listRecaps(req.query);

    return sendSuccess(res, {
      message: 'Daftar rekap harian',
      data: recaps,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getRecapByDate(req, res, next) {
  try {
    const recap = await recapService.getRecapByDate(req.params.date);

    return sendSuccess(res, {
      message: `Rekap harian tanggal ${req.params.date}`,
      data: recap,
    });
  } catch (err) {
    return next(err);
  }
}