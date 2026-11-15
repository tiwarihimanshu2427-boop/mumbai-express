
require("dotenv").config();

const pool = require("./config/db");

async function setup() {
  try {
    await pool.query(`
      ALTER TABLE bookings
      ADD COLUMN IF NOT EXISTS client_id INTEGER
      REFERENCES client_accounts(id)
      ON DELETE SET NULL
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS
      idx_bookings_client_id
      ON bookings(client_id)
    `);

    console.log("Client booking database setup successful!");
  } catch (error) {
    console.error("Setup failed:", error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

setup();
