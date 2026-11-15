
require("dotenv").config();

const bcrypt = require("bcryptjs");
const pool = require("../config/db");

async function createAdmin() {
  try {
    const email = String(process.env.ADMIN_EMAIL || "")
      .trim()
      .toLowerCase();

    const password = process.env.ADMIN_PASSWORD || "";

    if (!email || !password) {
      throw new Error(
        "ADMIN_EMAIL aur ADMIN_PASSWORD .env file mein add karo."
      );
    }

    if (password.length < 12) {
      throw new Error(
        "Admin password kam se kam 12 characters ka hona chahiye."
      );
    }

    const existing = await pool.query(
      "SELECT id FROM auth_users WHERE LOWER(email) = $1",
      [email]
    );

    if (existing.rows.length > 0) {
      console.log("Admin account already exists.");
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await pool.query(
      `INSERT INTO auth_users
       (name, email, password_hash, role, status)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        "Mumbai Express Administrator",
        email,
        passwordHash,
        "Administrator",
        "Active"
      ]
    );

    console.log("Admin account created successfully!");
  } catch (error) {
    console.error("CREATE ADMIN ERROR:", error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

createAdmin();
