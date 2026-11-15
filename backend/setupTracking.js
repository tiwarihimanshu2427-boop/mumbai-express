
require("dotenv").config();

const pool = require("./config/db");

async function setupTracking() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS booking_tracking_events (
        id BIGSERIAL PRIMARY KEY,
        booking_id INTEGER NOT NULL
          REFERENCES bookings(id) ON DELETE CASCADE,
        status VARCHAR(60) NOT NULL,
        remarks TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS
      idx_booking_tracking_events_booking
      ON booking_tracking_events (booking_id, created_at)
    `);

    await pool.query(`
      INSERT INTO booking_tracking_events
        (booking_id, status, remarks, created_at)
      SELECT
        b.id,
        b.status,
        'Initial tracking status',
        COALESCE(b.created_at, NOW())
      FROM bookings b
      WHERE NOT EXISTS (
        SELECT 1
        FROM booking_tracking_events e
        WHERE e.booking_id = b.id
      )
    `);

    console.log("Tracking history setup successful!");
  } catch (error) {
    console.error("Tracking setup failed:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

setupTracking();
