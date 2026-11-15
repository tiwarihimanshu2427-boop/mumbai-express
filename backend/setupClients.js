
require("dotenv").config();
const pool = require("./config/db");
async function setup() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS client_accounts (
        id BIGSERIAL PRIMARY KEY,
        company_name VARCHAR(160) NOT NULL,
        contact_name VARCHAR(120) NOT NULL,
        email VARCHAR(255) NOT NULL,
        phone VARCHAR(20),
        password_hash TEXT NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'pending',
        created_by VARCHAR(20) NOT NULL DEFAULT 'self',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT client_status_check
          CHECK (status IN ('pending','active','suspended')),
        CONSTRAINT client_created_by_check
          CHECK (created_by IN ('self','admin'))
      );
    `);

    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS
      client_accounts_email_unique
      ON client_accounts (LOWER(email));
    `);

    console.log("Client accounts table ready");
  } catch (error) {
    console.error("Setup failed:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

setup();
