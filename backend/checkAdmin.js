require("dotenv").config();

const bcrypt = require("bcryptjs");
const pool = require("./config/db");

(async () => {
  try {
    const result = await pool.query(
      `SELECT id, email, password_hash, role, status
       FROM auth_users
       WHERE LOWER(email) = LOWER($1)`,
      ["tiwarihimanshu2427@gmail.com"]
    );

    if (!result.rows.length) {
      console.log("Admin account not found");
      return;
    }

    const admin = result.rows[0];

    console.log("Admin found:", admin.email);
    console.log("Role:", admin.role);
    console.log("Status:", admin.status);
    console.log(
      "Password hash valid:",
      /^[\$]2[aby]\$\d{2}\$/.test(admin.password_hash)
    );
  } catch (error) {
    console.error("ERROR:", error.message);
  } finally {
    await pool.end();
  }
})();
