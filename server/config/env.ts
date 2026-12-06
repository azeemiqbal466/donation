import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

// Generate an ephemeral runtime secret if JWT_SECRET is not provided in env
const runtimeJwtSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  appUrl: process.env.APP_URL || 'http://localhost:3000',
  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  jwtSecret: (process.env.JWT_SECRET || '').trim() || runtimeJwtSecret,
  emailHost: (process.env.EMAIL_HOST || '').trim(),
  emailPort: Number(process.env.EMAIL_PORT || 587),
  emailUser: (process.env.EMAIL_USER || '').trim(),
  emailPass: (process.env.EMAIL_PASS || '').trim(),
  emailFrom: (process.env.EMAIL_FROM || '').trim() || 'no-reply@transparentdonations.org',
  adminSeedEmail: (process.env.ADMIN_SEED_EMAIL || '').trim().toLowerCase(),
  adminSeedPassword: (process.env.ADMIN_SEED_PASSWORD || '').trim(),
};

export function isSmtpConfigured(): boolean {
  return Boolean(env.emailHost && env.emailUser && env.emailPass);
}
