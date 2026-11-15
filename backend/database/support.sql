CREATE TABLE IF NOT EXISTS support_tickets (
    id BIGSERIAL PRIMARY KEY,
    ticket_no VARCHAR(60) NOT NULL UNIQUE,
    customer_name VARCHAR(150) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    email VARCHAR(200),
    awb VARCHAR(100),
    subject VARCHAR(250) NOT NULL,
    category VARCHAR(100) NOT NULL DEFAULT 'Other',
    priority VARCHAR(20) NOT NULL DEFAULT 'Medium',
    description TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Open',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT support_ticket_status_check
      CHECK (status IN ('Open', 'In Progress', 'Resolved', 'Closed')),
    CONSTRAINT support_ticket_priority_check
      CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent'))
);

CREATE TABLE IF NOT EXISTS support_ticket_replies (
    id BIGSERIAL PRIMARY KEY,
    ticket_id BIGINT NOT NULL
      REFERENCES support_tickets(id) ON DELETE CASCADE,
    sender VARCHAR(100) NOT NULL DEFAULT 'Support Team',
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_support_replies_ticket
ON support_ticket_replies(ticket_id);