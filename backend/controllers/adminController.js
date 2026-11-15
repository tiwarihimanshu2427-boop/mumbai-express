
const crypto = require("crypto");
const pool = require("../config/db");

const BRANCH_COLUMNS = `
  id,
  branch_code AS "branchCode",
  name, city, state, pincode, phone, address, status,
  created_at AS "createdAt",
  updated_at AS "updatedAt"
`;

const STAFF_COLUMNS = `
  id,
  employee_code AS "employeeCode",
  name, email, phone, role,
  branch_id AS "branchId",
  status,
  created_at AS "createdAt",
  updated_at AS "updatedAt"
`;

const COMPANY_COLUMNS = `
  name, email, phone, gstin, address, website, currency
`;

const ROLES = [
  "Administrator",
  "Branch Manager",
  "Booking Staff",
  "Operations Staff",
  "Accounts Staff",
  "Support Staff",
  "Viewer"
];

const STATUSES = ["Active", "Inactive"];

const clean = (value) => String(value ?? "").trim();
const validId = (value) => /^[1-9]\d*$/.test(String(value));

const normalizeBranch = (row) => ({
  ...row,
  id: String(row.id)
});

const normalizeStaff = (row) => ({
  ...row,
  id: String(row.id),
  branchId: row.branchId == null ? "" : String(row.branchId)
});

function sendError(res, error, label) {
  console.error(label, error);

  if (error.code === "23503") {
    return res.status(409).json({
      success: false,
      message: "This branch has assigned staff. Reassign or remove staff first."
    });
  }

  return res.status(500).json({
    success: false,
    message: "Database operation failed."
  });
}

function validateBranch(data) {
  if (!clean(data.name) || !clean(data.city)) {
    return "Branch name and city are required.";
  }

  if (data.pincode && !/^\d{6}$/.test(clean(data.pincode))) {
    return "Enter a valid 6-digit PIN code.";
  }

  if (data.phone && !/^\d{10}$/.test(clean(data.phone))) {
    return "Enter a valid 10-digit phone number.";
  }

  if (!STATUSES.includes(data.status)) {
    return "Invalid branch status.";
  }

  return null;
}

function validateStaff(data) {
  if (!clean(data.name)) return "Employee name is required.";

  if (!/^\d{10}$/.test(clean(data.phone))) {
    return "Enter a valid 10-digit mobile number.";
  }

  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean(data.email))) {
    return "Enter a valid email address.";
  }

  if (!ROLES.includes(data.role)) return "Invalid staff role.";

  if (!STATUSES.includes(data.status)) {
    return "Invalid staff status.";
  }

  if (data.branchId && !validId(data.branchId)) {
    return "Invalid branch ID.";
  }

  return null;
}

async function branchExists(id) {
  if (!id) return true;

  const result = await pool.query(
    "SELECT id FROM admin_branches WHERE id = $1",
    [id]
  );

  return result.rowCount > 0;
}

// GET ALL ADMINISTRATION DATA

exports.getAdministration = async (req, res) => {
  try {
    const [branches, staff, company] = await Promise.all([
      pool.query(
        `SELECT ${BRANCH_COLUMNS}
         FROM admin_branches ORDER BY id DESC`
      ),
      pool.query(
        `SELECT ${STAFF_COLUMNS}
         FROM admin_staff ORDER BY id DESC`
      ),
      pool.query(
        `SELECT ${COMPANY_COLUMNS}
         FROM admin_company_settings WHERE id = 1`
      )
    ]);

    return res.json({
      success: true,
      branches: branches.rows.map(normalizeBranch),
      staff: staff.rows.map(normalizeStaff),
      company: company.rows[0] || {
        name: "MUMBAI EXPRESS",
        email: "",
        phone: "",
        gstin: "",
        address: "",
        website: "",
        currency: "INR"
      }
    });
  } catch (error) {
    return sendError(res, error, "GET ADMINISTRATION ERROR:");
  }
};

// CREATE BRANCH

exports.createBranch = async (req, res) => {
  try {
    const data = {
      name: clean(req.body.name),
      city: clean(req.body.city),
      state: clean(req.body.state),
      pincode: clean(req.body.pincode),
      phone: clean(req.body.phone),
      address: clean(req.body.address),
      status: "Active"
    };

    const error = validateBranch(data);

    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const code =
      `BR-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    const result = await pool.query(
      `INSERT INTO admin_branches
       (branch_code, name, city, state, pincode, phone, address, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING ${BRANCH_COLUMNS}`,
      [
        code, data.name, data.city, data.state,
        data.pincode, data.phone, data.address, data.status
      ]
    );

    return res.status(201).json({
      success: true,
      branch: normalizeBranch(result.rows[0])
    });
  } catch (error) {
    return sendError(res, error, "CREATE BRANCH ERROR:");
  }
};

// UPDATE BRANCH

exports.updateBranch = async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid branch ID."
      });
    }

    const existing = await pool.query(
      `SELECT ${BRANCH_COLUMNS} FROM admin_branches WHERE id = $1`,
      [req.params.id]
    );

    if (!existing.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Branch not found."
      });
    }

    const current = existing.rows[0];

    const data = {
      name: clean(req.body.name ?? current.name),
      city: clean(req.body.city ?? current.city),
      state: clean(req.body.state ?? current.state),
      pincode: clean(req.body.pincode ?? current.pincode),
      phone: clean(req.body.phone ?? current.phone),
      address: clean(req.body.address ?? current.address),
      status: req.body.status ?? current.status
    };

    const error = validateBranch(data);

    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const result = await pool.query(
      `UPDATE admin_branches
       SET name=$1, city=$2, state=$3, pincode=$4,
           phone=$5, address=$6, status=$7, updated_at=NOW()
       WHERE id=$8
       RETURNING ${BRANCH_COLUMNS}`,
      [
        data.name, data.city, data.state, data.pincode,
        data.phone, data.address, data.status, req.params.id
      ]
    );

    return res.json({
      success: true,
      branch: normalizeBranch(result.rows[0])
    });
  } catch (error) {
    return sendError(res, error, "UPDATE BRANCH ERROR:");
  }
};

// DELETE BRANCH

exports.deleteBranch = async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid branch ID."
      });
    }

    const result = await pool.query(
      "DELETE FROM admin_branches WHERE id=$1 RETURNING id",
      [req.params.id]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Branch not found."
      });
    }

    return res.json({
      success: true,
      message: "Branch deleted successfully."
    });
  } catch (error) {
    return sendError(res, error, "DELETE BRANCH ERROR:");
  }
};

// CREATE STAFF

exports.createStaff = async (req, res) => {
  try {
    const data = {
      name: clean(req.body.name),
      email: clean(req.body.email),
      phone: clean(req.body.phone),
      role: req.body.role || "Booking Staff",
      branchId: req.body.branchId || "",
      status: "Active"
    };

    const error = validateStaff(data);

    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    if (!(await branchExists(data.branchId))) {
      return res.status(400).json({
        success: false,
        message: "Assigned branch does not exist."
      });
    }

    const code =
      `EMP-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    const result = await pool.query(
      `INSERT INTO admin_staff
       (employee_code, name, email, phone, role, branch_id, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING ${STAFF_COLUMNS}`,
      [
        code, data.name, data.email, data.phone, data.role,
        data.branchId || null, data.status
      ]
    );

    return res.status(201).json({
      success: true,
      member: normalizeStaff(result.rows[0])
    });
  } catch (error) {
    return sendError(res, error, "CREATE STAFF ERROR:");
  }
};

// UPDATE STAFF

exports.updateStaff = async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid employee ID."
      });
    }

    const existing = await pool.query(
      `SELECT ${STAFF_COLUMNS} FROM admin_staff WHERE id=$1`,
      [req.params.id]
    );

    if (!existing.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Employee not found."
      });
    }

    const current = existing.rows[0];

    const data = {
      name: clean(req.body.name ?? current.name),
      email: clean(req.body.email ?? current.email),
      phone: clean(req.body.phone ?? current.phone),
      role: req.body.role ?? current.role,
      branchId: req.body.branchId ?? current.branchId,
      status: req.body.status ?? current.status
    };

    const error = validateStaff(data);

    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    if (!(await branchExists(data.branchId))) {
      return res.status(400).json({
        success: false,
        message: "Assigned branch does not exist."
      });
    }

    const result = await pool.query(
      `UPDATE admin_staff
       SET name=$1, email=$2, phone=$3, role=$4,
           branch_id=$5, status=$6, updated_at=NOW()
       WHERE id=$7
       RETURNING ${STAFF_COLUMNS}`,
      [
        data.name, data.email, data.phone, data.role,
        data.branchId || null, data.status, req.params.id
      ]
    );

    return res.json({
      success: true,
      member: normalizeStaff(result.rows[0])
    });
  } catch (error) {
    return sendError(res, error, "UPDATE STAFF ERROR:");
  }
};

// DELETE STAFF

exports.deleteStaff = async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid employee ID."
      });
    }

    const result = await pool.query(
      "DELETE FROM admin_staff WHERE id=$1 RETURNING id",
      [req.params.id]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Employee not found."
      });
    }

    return res.json({
      success: true,
      message: "Employee deleted successfully."
    });
  } catch (error) {
    return sendError(res, error, "DELETE STAFF ERROR:");
  }
};

// SAVE COMPANY SETTINGS

exports.saveCompanySettings = async (req, res) => {
  try {
    const data = {
      name: clean(req.body.name),
      email: clean(req.body.email),
      phone: clean(req.body.phone),
      gstin: clean(req.body.gstin),
      address: clean(req.body.address),
      website: clean(req.body.website),
      currency: "INR"
    };

    if (!data.name) {
      return res.status(400).json({
        success: false,
        message: "Company name is required."
      });
    }

    const result = await pool.query(
      `INSERT INTO admin_company_settings
       (id, name, email, phone, gstin, address, website, currency)
       VALUES (1,$1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (id)
       DO UPDATE SET
         name=EXCLUDED.name,
         email=EXCLUDED.email,
         phone=EXCLUDED.phone,
         gstin=EXCLUDED.gstin,
         address=EXCLUDED.address,
         website=EXCLUDED.website,
         currency=EXCLUDED.currency,
         updated_at=NOW()
       RETURNING ${COMPANY_COLUMNS}`,
      [
        data.name, data.email, data.phone, data.gstin,
        data.address, data.website, data.currency
      ]
    );

    return res.json({
      success: true,
      message: "Company settings saved successfully.",
      company: result.rows[0]
    });
  } catch (error) {
    return sendError(res, error, "SAVE COMPANY SETTINGS ERROR:");
  }
};
