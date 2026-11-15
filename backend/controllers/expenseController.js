
const pool = require("../config/db");

const categories = [
  "Fuel",
  "Courier Charges",
  "Salary",
  "Office Rent",
  "Electricity",
  "Internet",
  "Vehicle Maintenance",
  "Packaging",
  "Travel",
  "Other"
];

const paymentModes = [
  "Cash",
  "UPI",
  "Bank Transfer",
  "Card",
  "Other"
];

const SELECT = `
  SELECT
    id,
    'EXP-' || LPAD(id::text, 6, '0') AS "expenseId",
    TO_CHAR(expense_date, 'YYYY-MM-DD') AS date,
    category,
    title,
    amount,
    payment_mode AS "paymentMode",
    reference,
    remarks,
    created_at AS "createdAt",
    updated_at AS "updatedAt"
  FROM expenses
`;

function validate(body) {
  const date = String(body.date || "");
  const category = String(body.category || "");
  const title = String(body.title || "").trim();
  const amount = Number(body.amount);
  const paymentMode = String(body.paymentMode || "");
  const reference = String(body.reference || "").trim();
  const remarks = String(body.remarks || "").trim();

  const parsedDate = new Date(`${date}T00:00:00Z`);

  const validDate =
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === date;

  if (
    !validDate ||
    !categories.includes(category) ||
    !title ||
    title.length > 200 ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount > 9999999999.99 ||
    !paymentModes.includes(paymentMode) ||
    reference.length > 200 ||
    remarks.length > 5000
  ) {
    return null;
  }

  return {
    date,
    category,
    title,
    amount,
    paymentMode,
    reference,
    remarks
  };
}

function validId(value) {
  return /^[1-9]\d*$/.test(String(value || ""));
}

exports.getExpenses = async (req, res) => {
  try {
    const result = await pool.query(
      `${SELECT} ORDER BY expense_date DESC, id DESC`
    );

    return res.json({
      success: true,
      expenses: result.rows
    });
  } catch (error) {
    console.error("GET EXPENSES ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load expenses"
    });
  }
};

exports.createExpense = async (req, res) => {
  const data = validate(req.body);

  if (!data) {
    return res.status(400).json({
      success: false,
      message: "Enter valid expense details"
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO expenses
        (
          expense_date,
          category,
          title,
          amount,
          payment_mode,
          reference,
          remarks
        )
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [
        data.date,
        data.category,
        data.title,
        data.amount,
        data.paymentMode,
        data.reference,
        data.remarks
      ]
    );

    const saved = await pool.query(
      `${SELECT} WHERE id = $1`,
      [result.rows[0].id]
    );

    return res.status(201).json({
      success: true,
      message: "Expense created successfully",
      expense: saved.rows[0]
    });
  } catch (error) {
    console.error("CREATE EXPENSE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create expense"
    });
  }
};

exports.updateExpense = async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid expense ID"
    });
  }

  const data = validate(req.body);

  if (!data) {
    return res.status(400).json({
      success: false,
      message: "Enter valid expense details"
    });
  }

  try {
    const result = await pool.query(
      `UPDATE expenses
       SET
         expense_date = $1,
         category = $2,
         title = $3,
         amount = $4,
         payment_mode = $5,
         reference = $6,
         remarks = $7,
         updated_at = NOW()
       WHERE id = $8
       RETURNING id`,
      [
        data.date,
        data.category,
        data.title,
        data.amount,
        data.paymentMode,
        data.reference,
        data.remarks,
        req.params.id
      ]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Expense not found"
      });
    }

    const saved = await pool.query(
      `${SELECT} WHERE id = $1`,
      [req.params.id]
    );

    return res.json({
      success: true,
      message: "Expense updated successfully",
      expense: saved.rows[0]
    });
  } catch (error) {
    console.error("UPDATE EXPENSE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update expense"
    });
  }
};

exports.deleteExpense = async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid expense ID"
    });
  }

  try {
    const result = await pool.query(
      "DELETE FROM expenses WHERE id = $1 RETURNING id",
      [req.params.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Expense not found"
      });
    }

    return res.json({
      success: true,
      message: "Expense deleted successfully"
    });
  } catch (error) {
    console.error("DELETE EXPENSE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete expense"
    });
  }
};
