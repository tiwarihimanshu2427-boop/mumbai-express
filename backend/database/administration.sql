CREATE TABLE IF NOT EXISTS admin_branches (
    id BIGSERIAL PRIMARY KEY,
    branch_code VARCHAR(60) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL DEFAULT '',
    pincode VARCHAR(6) NOT NULL DEFAULT '',
    phone VARCHAR(15) NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    status VARCHAR(20) NOT NULL DEFAULT 'Active'
      CHECK (status IN ('Active', 'Inactive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_staff (
    id BIGSERIAL PRIMARY KEY,
    employee_code VARCHAR(60) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(200) NOT NULL DEFAULT '',
    phone VARCHAR(15) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'Booking Staff',
    branch_id BIGINT REFERENCES admin_branches(id)
      ON DELETE RESTRICT,
    status VARCHAR(20) NOT NULL DEFAULT 'Active'
      CHECK (status IN ('Active', 'Inactive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_company_settings (
    id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    name VARCHAR(200) NOT NULL DEFAULT 'MUMBAI EXPRESS',
    email VARCHAR(200) NOT NULL DEFAULT '',
    phone VARCHAR(20) NOT NULL DEFAULT '',
    gstin VARCHAR(30) NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    website VARCHAR(250) NOT NULL DEFAULT '',
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO admin_company_settings (id, name)
VALUES (1, 'MUMBAI EXPRESS')
ON CONFLICT (id) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_admin_staff_branch
ON admin_staff(branch_id);