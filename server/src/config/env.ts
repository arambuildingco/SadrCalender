import path from 'node:path';
import dotenv from 'dotenv';

// Works from both src (tsx) and dist (node) by resolving the server root.
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function int(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const serverRoot = path.resolve(__dirname, '../..');

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: int(process.env.PORT, 4000),
  isProduction: process.env.NODE_ENV === 'production',

  accessSecret: process.env.JWT_ACCESS_SECRET ?? 'insecure-access-secret',
  refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'insecure-refresh-secret',
  accessTtl: process.env.ACCESS_TOKEN_TTL ?? '8h',
  refreshTtlDays: int(process.env.REFRESH_TOKEN_TTL_DAYS, 30),
  allowSelfRegistration: process.env.ALLOW_SELF_REGISTRATION === 'true',

  uploadDir: path.resolve(serverRoot, process.env.UPLOAD_DIR ?? 'uploads'),
  maxUploadBytes: int(process.env.MAX_UPLOAD_MB, 50) * 1024 * 1024,
  publicBaseUrl: process.env.PUBLIC_BASE_URL ?? `http://localhost:${process.env.PORT ?? 4000}`,

  holidayApiBase: process.env.HOLIDAY_API_BASE ?? 'https://holidayapi.ir',
  calendarSyncTtlHours: int(process.env.CALENDAR_SYNC_TTL_HOURS, 24),

  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),

  webDist: path.resolve(serverRoot, '../web/dist'),
};
