// Runs before importing Prisma or application modules; never inherit live service credentials.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'isolated-unit-test-jwt-secret-2026';
process.env.SOCIAL_ENCRYPTION_SECRET = 'isolated-unit-test-social-secret-2026';
process.env.DATABASE_URL = 'postgresql://unit:unit@127.0.0.1:1/unit?connect_timeout=1';
for (const key of [
  'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET',
  'SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'RESEND_API_KEY',
  'CASHFREE_CLIENT_ID', 'CASHFREE_CLIENT_SECRET',
  'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'REDIS_URL',
]) process.env[key] = '';
