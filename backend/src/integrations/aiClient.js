import axios from 'axios';
import env from '../config/env.js';
import ApiError from '../utils/ApiError.js';
import { ERROR_CODES } from '../utils/constants.js';

const axiosInstance = axios.create({
  timeout: env.ai.timeoutMs,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Mengirim HTTP request ke layanan FastAPI AI dengan header X-Service-Token,
 * pencatatan latencyMs, dan pemetaan error ke 503 AI_UNAVAILABLE.
 */
export async function callAiService({ method = 'POST', path, data = undefined }) {
  if (!env.ai.serviceUrl) {
    throw new ApiError({
      statusCode: 503,
      message: 'Layanan AI belum dikonfigurasi pada server',
      code: ERROR_CODES.AI_UNAVAILABLE,
    });
  }

  const baseUrl = env.ai.serviceUrl.replace(/\/+$/, '');
  const startTime = Date.now();

  try {
    const response = await axiosInstance.request({
      method,
      url: `${baseUrl}${path}`,
      data,
      headers: env.ai.serviceToken
        ? { 'X-Service-Token': env.ai.serviceToken }
        : {},
    });

    return {
      data: response.data,
      latencyMs: Date.now() - startTime,
    };
  } catch (err) {
    const latencyMs = Date.now() - startTime;
    const upstreamStatus = err.response?.status;
    const upstreamDetail =
      err.response?.data?.detail || err.message || 'Upstream AI error';

    const error = new ApiError({
      statusCode: 503,
      message: 'Layanan AI sedang tidak tersedia, silakan coba beberapa saat lagi',
      code: ERROR_CODES.AI_UNAVAILABLE,
    });
    error.latencyMs = latencyMs;
    error.upstreamStatus = upstreamStatus || null;
    error.upstreamDetail = upstreamDetail;
    throw error;
  }
}

export async function checkAiHealth() {
  return callAiService({ method: 'GET', path: '/health' });
}

export async function requestForecast(payload) {
  return callAiService({ method: 'POST', path: '/forecast', data: payload });
}

export async function requestChat(payload) {
  return callAiService({ method: 'POST', path: '/chat', data: payload });
}

export async function requestStockRisk(payload) {
  return callAiService({ method: 'POST', path: '/risk', data: payload });
}