
require("dotenv").config();

const bcrypt = require("bcryptjs");
const readline = require("readline");
const pool = require("./config/db");

const EMAIL = "clienttest@example.com";

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function ask(question) {
  return new Promise((resolve) => {
    rl.question(question, resolve);
  });
}

async function main() {
  try {
    const password = await ask(
      "Enter new client password (minimum 12 characters): "
    );

    if (password.length < 12) {
      console.log("Password must contain at least 12 characters.");
      return;
    }

    const hash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `UPDATE client_accounts
       SET password_hash = $1
       WHERE LOWER(email) = LOWER($2)
       RETURNING id, company_name, email, status`,
      [hash, EMAIL]
    );

    if (result.rowCount === 0) {
      console.log("Client account not found.");
      return;
    }

    console.log("Client password updated successfully!");
    console.table(result.rows);
  } catch (error) {
    console.error("Password reset failed:", error.message);
  } finally {
    rl.close();
    await pool.end();
  }
}

main();
