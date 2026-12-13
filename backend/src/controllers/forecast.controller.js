import * as forecastService from '../services/forecast.service.js';
import { sendSuccess } from '../utils/response.js';

export async function createForecast(req, res, next) {
  try {
    const result = await forecastService.generateForecast({
      userId: req.user.id,
      targetDate: req.body?.targetDate,
    });

    return sendSuccess(res, {
      message: 'Perkiraan kebutuhan bahan baku berhasil dibuat',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getForecastHistory(req, res, next) {
  try {
    const result = await forecastService.getForecastHistory({
      page: req.query.page,
      limit: req.query.limit,
    });

    return sendSuccess(res, {
      message: 'Riwayat perkiraan belanja berhasil diambil',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}
