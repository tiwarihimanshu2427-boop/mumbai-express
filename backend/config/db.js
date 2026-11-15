
const { Pool } = require("pg");

require("dotenv").config();

const isProduction =
  process.env.NODE_ENV === "production";

const databaseUrl = process.env.DATABASE_URL;

if (isProduction && !databaseUrl) {
  const required = [
    "DB_HOST",
    "DB_PORT",
    "DB_USER",
    "DB_PASSWORD",
    "DB_NAME"
  ];

  const missing = required.filter(
    key => !process.env[key]
  );

  if (missing.length > 0) {
    throw new Error(
      `Missing database configuration: ${missing.join(", ")}`
    );
  }
}

const config = {
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 30000,
  max: 10
};

if (databaseUrl) {
  config.connectionString = databaseUrl;
} else {
  config.host =
    process.env.DB_HOST || "127.0.0.1";

  config.port = Number(
    process.env.DB_PORT || 6000
  );

  config.user =
    process.env.DB_USER || "postgres";

  config.password = process.env.DB_PASSWORD;

  config.database =
    process.env.DB_NAME || "mumbai_express";
}

// Use TLS only when explicitly required
// by the hosted PostgreSQL provider.
//
// For Render internal PostgreSQL connections,
// follow the provider's connection requirements.

if (process.env.DB_SSL === "true") {
  config.ssl = {
    rejectUnauthorized: true
  };
}

const pool = new Pool(config);

pool.on("error", error => {
  console.error(
    "PostgreSQL idle connection error:",
    error.message
  );
});

module.exports = pool;
