import 'dotenv/config';
import Joi from 'joi';

const envSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().integer().min(1).max(65535).default(3000),
  DATABASE_URL: Joi.string().uri().required(),
  DIRECT_URL: Joi.string().uri().optional(),
  JWT_SECRET: Joi.string().min(16).required(),
  JWT_EXPIRES_IN: Joi.string().default('1d'),
  CORS_ORIGIN: Joi.string().required(),
  TZ: Joi.string().default('Asia/Jakarta'),

  // AI Service (FastAPI)
  AI_SERVICE_URL: Joi.string().uri().allow('', null).default(null),
  AI_SERVICE_TOKEN: Joi.string().allow('', null).default(null),
  AI_TIMEOUT_MS: Joi.number().integer().min(1000).default(60000),

  // Feature flags & URL Streamlit untuk endpoint GET /config
  FEATURE_STOCK_RISK_MODEL: Joi.boolean().default(false),
  FEATURE_OLLAMA_FALLBACK: Joi.boolean().default(false),
  FEATURE_DASHBOARD_EMBED: Joi.boolean().default(false),
  STREAMLIT_DASHBOARD_URL: Joi.string().uri().allow('', null).default(null),
}).unknown(true);

const { error, value } = envSchema.validate(process.env, {
  abortEarly: false,
});

if (error) {
  const missingVars = error.details.map((detail) => detail.message).join('; ');
  console.error(`[ENV ERROR] Konfigurasi environment tidak valid: ${missingVars}`);
  process.exit(1);
}

const env = {
  nodeEnv: value.NODE_ENV,
  port: value.PORT,
  databaseUrl: value.DATABASE_URL,
  directUrl: value.DIRECT_URL,
  jwtSecret: value.JWT_SECRET,
  jwtExpiresIn: value.JWT_EXPIRES_IN,
  corsOrigin: value.CORS_ORIGIN,
  tz: value.TZ,
  ai: {
    serviceUrl: value.AI_SERVICE_URL || null,
    serviceToken: value.AI_SERVICE_TOKEN || null,
    timeoutMs: value.AI_TIMEOUT_MS,
  },
  features: {
    stockRiskModel: value.FEATURE_STOCK_RISK_MODEL,
    ollamaFallback: value.FEATURE_OLLAMA_FALLBACK,
    dashboardEmbed: value.FEATURE_DASHBOARD_EMBED,
  },
  dashboardUrl: value.FEATURE_DASHBOARD_EMBED ? value.STREAMLIT_DASHBOARD_URL : null,
};

export default env;