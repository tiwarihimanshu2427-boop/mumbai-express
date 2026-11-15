
const crypto = require("crypto");
const pool = require("../config/db");

const ACCOUNT_COLUMNS = `
  id,
  account_no AS "accountNo",
  customer_name AS "customerName",
  phone,
  email,
  address,
  opening_balance AS "openingBalance",
  remarks,
  created_at AS "createdAt"
`;

const TRANSACTION_COLUMNS = `
  id,
  account_id AS "accountId",
  transaction_date AS "date",
  type,
  amount,
  payment_mode AS "paymentMode",
  reference,
  remarks,
  created_at AS "createdAt"
`;

function validId(value) {
  return /^[1-9]\d*$/.test(String(value));
}

function validAmount(value, allowNegative = false) {
  const number = Number(value);

  return (
    value !== "" &&
    value !== null &&
    value !== undefined &&
    Number.isFinite(number) &&
    (allowNegative || number > 0)
  );
}

function validateAccount(body) {
  if (!String(body.customerName || "").trim()) {
    return "Customer name is required";
  }

  if (!/^\d{10}$/.test(String(body.phone || ""))) {
    return "Valid 10-digit mobile number is required";
  }

  if (!validAmount(body.openingBalance, true)) {
    return "Invalid opening balance";
  }

  return null;
}

function validateTransaction(body) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(String(body.date || ""))
  ) {
    return "Valid transaction date is required";
  }

  if (!["Credit", "Debit"].includes(body.type)) {
    return "Invalid transaction type";
  }

  if (!validAmount(body.amount)) {
    return "Amount must be greater than zero";
  }

  return null;
}

function formatDate(value) {
  if (!value) return "";

  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }

  return String(value).slice(0, 10);
}

function formatAccount(account, transactions = []) {
  return {
    ...account,
    id: String(account.id),
    openingBalance: Number(account.openingBalance || 0),
    transactions: transactions.map((transaction) => ({
      ...transaction,
      id: String(transaction.id),
      accountId: String(transaction.accountId),
      date: formatDate(transaction.date),
      amount: Number(transaction.amount || 0)
    }))
  };
}

exports.getAccounts = async (req, res) => {
  try {
    const [accountResult, transactionResult] =
      await Promise.all([
        pool.query(
          `SELECT ${ACCOUNT_COLUMNS}
           FROM customer_ledger_accounts
           ORDER BY id DESC`
        ),
        pool.query(
          `SELECT ${TRANSACTION_COLUMNS}
           FROM customer_ledger_transactions
           ORDER BY transaction_date ASC, id ASC`
        )
      ]);

    const transactionMap = new Map();

    for (const transaction of transactionResult.rows) {
      const key = String(transaction.accountId);

      if (!transactionMap.has(key)) {
        transactionMap.set(key, []);
      }

      transactionMap.get(key).push(transaction);
    }

    const accounts = accountResult.rows.map((account) =>
      formatAccount(
        account,
        transactionMap.get(String(account.id)) || []
      )
    );

    return res.json({
      success: true,
      accounts
    });
  } catch (error) {
    console.error("GET ACCOUNTS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load accounts"
    });
  }
};

exports.createAccount = async (req, res) => {
  try {
    const error = validateAccount(req.body);

    if (error) {
      return res.status(400).json({
        success: false,
        message: error
      });
    }

    const accountNo =
      `ME-ACC-${Date.now()}-${crypto.randomBytes(3)
        .toString("hex")
        .toUpperCase()}`;

    const result = await pool.query(
      `INSERT INTO customer_ledger_accounts
       (
         account_no,
         customer_name,
         phone,
         email,
         address,
         opening_balance,
         remarks
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${ACCOUNT_COLUMNS}`,
      [
        accountNo,
        req.body.customerName.trim(),
        String(req.body.phone).trim(),
        req.body.email || null,
        req.body.address || "",
        Number(req.body.openingBalance),
        req.body.remarks || ""
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Account created successfully",
      account: formatAccount(result.rows[0])
    });
  } catch (error) {
    console.error("CREATE ACCOUNT ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create account"
    });
  }
};

exports.updateAccount = async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid account ID"
      });
    }

    const error = validateAccount(req.body);

    if (error) {
      return res.status(400).json({
        success: false,
        message: error
      });
    }

    const result = await pool.query(
      `UPDATE customer_ledger_accounts
       SET customer_name = $1,
           phone = $2,
           email = $3,
           address = $4,
           opening_balance = $5,
           remarks = $6,
           updated_at = NOW()
       WHERE id = $7
       RETURNING ${ACCOUNT_COLUMNS}`,
      [
        req.body.customerName.trim(),
        String(req.body.phone).trim(),
        req.body.email || null,
        req.body.address || "",
        Number(req.body.openingBalance),
        req.body.remarks || "",
        req.params.id
      ]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Account not found"
      });
    }

    const transactions = await pool.query(
      `SELECT ${TRANSACTION_COLUMNS}
       FROM customer_ledger_transactions
       WHERE account_id = $1
       ORDER BY transaction_date ASC, id ASC`,
      [req.params.id]
    );

    return res.json({
      success: true,
      message: "Account updated successfully",
      account: formatAccount(
        result.rows[0],
        transactions.rows
      )
    });
  } catch (error) {
    console.error("UPDATE ACCOUNT ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update account"
    });
  }
};

exports.deleteAccount = async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid account ID"
      });
    }

    const transactions = await pool.query(
      `SELECT COUNT(*)::int AS count
       FROM customer_ledger_transactions
       WHERE account_id = $1`,
      [req.params.id]
    );

    if (transactions.rows[0].count > 0) {
      return res.status(409).json({
        success: false,
        message:
          "This account has transactions. Delete its transactions first."
      });
    }

    const result = await pool.query(
      `DELETE FROM customer_ledger_accounts
       WHERE id = $1
       RETURNING id`,
      [req.params.id]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Account not found"
      });
    }

    return res.json({
      success: true,
      message: "Account deleted successfully"
    });
  } catch (error) {
    console.error("DELETE ACCOUNT ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete account"
    });
  }
};

exports.addTransaction = async (req, res) => {
  try {
    if (!validId(req.params.accountId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid account ID"
      });
    }

    const error = validateTransaction(req.body);

    if (error) {
      return res.status(400).json({
        success: false,
        message: error
      });
    }

    const account = await pool.query(
      `SELECT id
       FROM customer_ledger_accounts
       WHERE id = $1`,
      [req.params.accountId]
    );

    if (!account.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Account not found"
      });
    }

    const result = await pool.query(
      `INSERT INTO customer_ledger_transactions
       (
         account_id,
         transaction_date,
         type,
         amount,
         payment_mode,
         reference,
         remarks
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${TRANSACTION_COLUMNS}`,
      [
        req.params.accountId,
        req.body.date,
        req.body.type,
        Number(req.body.amount),
        req.body.paymentMode || "Cash",
        req.body.reference || "",
        req.body.remarks || ""
      ]
    );

    const transaction = result.rows[0];

    return res.status(201).json({
      success: true,
      message: "Transaction added successfully",
      transaction: {
        ...transaction,
        id: String(transaction.id),
        accountId: String(transaction.accountId),
        date: formatDate(transaction.date),
        amount: Number(transaction.amount)
      }
    });
  } catch (error) {
    console.error("ADD TRANSACTION ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to add transaction"
    });
  }
};

exports.deleteTransaction = async (req, res) => {
  try {
    const { accountId, transactionId } = req.params;

    if (!validId(accountId) || !validId(transactionId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction details"
      });
    }

    const result = await pool.query(
      `DELETE FROM customer_ledger_transactions
       WHERE id = $1 AND account_id = $2
       RETURNING id`,
      [transactionId, accountId]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found"
      });
    }

    return res.json({
      success: true,
      message: "Transaction deleted successfully"
    });
  } catch (error) {
    console.error("DELETE TRANSACTION ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete transaction"
    });
  }
};
