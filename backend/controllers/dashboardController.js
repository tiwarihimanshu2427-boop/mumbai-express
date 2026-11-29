
const pool = require("../config/db");

// MUMBAI EXPRESS - ADMIN DASHBOARD

exports.getDashboard = async (req, res) => {
  try {
    const [bookings, clients, clientBookings, recent, trend] =
      await Promise.all([

        pool.query(`
          SELECT
            COUNT(*)::int AS total,

            COUNT(*) FILTER (
              WHERE LOWER(TRIM(status)) = 'pending'
            )::int AS pending,

            COUNT(*) FILTER (
              WHERE LOWER(TRIM(status)) = 'in transit'
            )::int AS transit,

            COUNT(*) FILTER (
              WHERE LOWER(TRIM(status)) = 'delivered'
            )::int AS delivered,

            COUNT(*) FILTER (
              WHERE client_id IS NOT NULL
            )::int AS "clientBookings",

            COALESCE(
              SUM(COALESCE(shipping_charge, amount, 0)), 0
            ) AS charges

          FROM bookings
        `),

        pool.query(`
          SELECT
            COUNT(*)::int AS total,
            COUNT(*) FILTER (
              WHERE LOWER(status) = 'active'
            )::int AS active
          FROM client_accounts
        `),

        pool.query(`
          SELECT
            c.id AS "clientId",
            c.company_name AS "companyName",
            c.contact_name AS "contactName",
            COUNT(b.id)::int AS bookings
          FROM client_accounts c
          LEFT JOIN bookings b
            ON b.client_id = c.id
          GROUP BY c.id, c.company_name, c.contact_name
          ORDER BY COUNT(b.id) DESC, c.id
          LIMIT 8
        `),

        pool.query(`
          SELECT
            b.id,
            b.awb,
            b.status,
            b.client_id AS "clientId",
            b.sender_name AS "senderName",
            b.receiver_name AS "receiverName",
            b.sender_city AS "senderCity",
            COALESCE(
              NULLIF(b.receiver_city, ''),
              b.destination_city
            ) AS "receiverCity",
            b.created_at AS "createdAt",
            COALESCE(
              b.shipping_charge, b.amount, 0
            ) AS "shippingCharge",
            c.company_name AS "companyName",
            c.contact_name AS "contactName"
          FROM bookings b
          LEFT JOIN client_accounts c
            ON c.id = b.client_id
          ORDER BY b.created_at DESC, b.id DESC
          LIMIT 10
        `),

        pool.query(`
          SELECT
            TO_CHAR(d.day, 'DD Mon') AS label,
            COUNT(b.id)::int AS total
          FROM generate_series(
            CURRENT_DATE - 6,
            CURRENT_DATE,
            INTERVAL '1 day'
          ) AS d(day)
          LEFT JOIN bookings b
            ON b.created_at >= d.day
            AND b.created_at < d.day + INTERVAL '1 day'
          GROUP BY d.day
          ORDER BY d.day
        `)

      ]);

    const summary = bookings.rows[0];
    const total = Number(summary.total);
    const delivered = Number(summary.delivered);

    return res.json({
      success: true,

      summary: {
        ...summary,

        charges: Number(summary.charges),

        other:
          total -
          Number(summary.pending) -
          Number(summary.transit) -
          delivered,

        registeredClients: clients.rows[0].total,

        activeClients: clients.rows[0].active,

        deliveryRate: total
          ? Number(((delivered / total) * 100).toFixed(1))
          : 0
      },

      clientBookings: clientBookings.rows,
      recentBookings: recent.rows,
      trend: trend.rows,
      updatedAt: new Date().toISOString()
    });

  } catch (error) {
    console.error(
      "DASHBOARD ERROR:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to load dashboard data."
    });
  }
};
