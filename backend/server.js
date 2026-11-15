
require("dotenv").config();

const app = require("./app");
const pool = require("./config/db");

const PORT = Number(process.env.PORT || 5000);

const HOST = process.env.HOST || "0.0.0.0";

async function startServer() {
  try {
    // Check PostgreSQL connection
    const result = await pool.query(
      "SELECT NOW() AS server_time"
    );

    console.log("PostgreSQL connected successfully");

    console.log(
      "Database time:",
      result.rows[0].server_time
    );

    // Start Express server
    const server = app.listen(PORT, HOST, () => {
      console.log(
        `Mumbai Express Backend Running on port ${PORT}`
      );

      console.log(
        `Environment: ${process.env.NODE_ENV || "development"}`
      );
    });

    // Graceful shutdown
    async function shutdown(signal) {
      console.log(`${signal} received. Shutting down...`);

      server.close(async () => {
        try {
          await pool.end();
          console.log("Database pool closed");
        } catch (error) {
          console.error(
            "Database shutdown error:",
            error.message
          );
        }

        process.exit(0);
      });
    }

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));

  } catch (error) {
    console.error(
      "Backend startup failed:",
      error.message
    );

    try {
      await pool.end();
    } catch {
      // Ignore cleanup errors
    }

    process.exitCode = 1;
  }
}

startServer();
