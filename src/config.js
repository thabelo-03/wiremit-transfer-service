// Settings come from environment variables (see .env.example).
// A local .env file is loaded for convenience; real deployments set env vars.
require('dotenv').config({ quiet: true });

const config = {
  port: Number(process.env.PORT) || 3000,
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  },
  auth: {
    secret: process.env.AUTH_SECRET || 'dev-only-change-in-production',
    required: process.env.AUTH_REQUIRED === 'true',
    demoPasscode: process.env.DEMO_PASSCODE || 'wiremit123',
    tokenTtlSeconds: Number(process.env.AUTH_TTL_SECONDS) || 3600,
  },
};

module.exports = config;
