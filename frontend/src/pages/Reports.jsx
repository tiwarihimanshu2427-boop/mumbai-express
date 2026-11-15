
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Package,
  Truck,
  CheckCircle2,
  Wallet,
  IndianRupee,
  Download,
  RotateCcw,
  CalendarDays,
  RefreshCcw
} from "lucide-react";
import "./reports.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

function todayLocal() {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60000;

  return new Date(date.getTime() - offset)
    .toISOString()
    .slice(0, 10);
}

function dateOnly(value) {
  if (!value) return "";

  if (typeof value === "string") {
    return value.slice(0, 10);
  }

  return "";
}

function normalizeStatus(value) {
  const status = String(value || "Pending").trim().toLowerCase();

  if (status === "booked" || status === "pending") {
    return "Pending";
  }

  if (
    status === "in transit" ||
    status === "in_transit" ||
    status === "dispatched" ||
    status === "shipped" ||
    status === "out for delivery"
  ) {
    return "In Transit";
  }

  if (status === "delivered") {
    return "Delivered";
  }

  return value || "Pending";
}

function normalizeBooking(b) {
  return {
    ...b,
    id: String(b.id),
    bookingId: b.bookingId || b.booking_id || b.awb || "",
    awb: b.awb || b.bookingId || "",
    bookingDate: dateOnly(
      b.bookingDate || b.booking_date || b.createdAt || b.created_at
    ),
    senderName: b.senderName || b.sender_name || b.customer_name || "",
    receiverName: b.receiverName || b.receiver_name || "",
    senderCity: b.senderCity || b.sender_city || "",
    receiverCity:
      b.receiverCity ||
      b.receiver_city ||
      b.destination_city ||
      "",
    status: normalizeStatus(b.status),
    weight: Number(b.weight || 0),
    shippingCharge: Number(
      b.shippingCharge ??
      b.shipping_charge ??
      b.amount ??
      0
    )
  };
}

function normalizeExpense(e) {
  return {
    ...e,
    id: String(e.id),
    expenseId:
      e.expenseId ||
      e.expense_id ||
      `EXP-${String(e.id).padStart(6, "0")}`,
    date: dateOnly(
      e.date || e.expenseDate || e.expense_date || e.created_at
    ),
    title: e.title || e.description || "",
    category: e.category || "Other",
    paymentMode: e.paymentMode || e.payment_mode || "",
    amount: Number(e.amount || 0)
  };
}

async function fetchList(path, key, signal) {
  const response = await fetch(`${API_URL}${path}`, {
    signal,
    headers: {
      Accept: "application/json"
    }
  });

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error(`Invalid response from ${path}`);
  }

  if (!response.ok || data.success === false) {
    throw new Error(data.message || `Unable to load ${key}`);
  }

  const list = Array.isArray(data)
    ? data
    : Array.isArray(data[key])
      ? data[key]
      : Array.isArray(data.data)
        ? data.data
        : null;

  if (!list) {
    throw new Error(`Unexpected ${key} response`);
  }

  return list;
}

function csvDownload(filename, headers, rows) {
  const escapeCell = (value) => {
    let text = String(value ?? "");

    if (/^\s*[=+\-@]/.test(text)) {
      text = "'" + text;
    }

    return `"${text.replace(/"/g, '""')}"`;
  };

  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCell).join(","))
    .join("\r\n");

  const blob = new Blob(["\uFEFF", csv], {
    type: "text/csv;charset=utf-8"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Reports() {
  const [bookings, setBookings] = useState([]);
  const [expenses, setExpenses] = useState([]);

  const [reportType, setReportType] = useState("overview");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState(todayLocal());

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => {
    setRefreshKey((value) => value + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadReports() {
      setLoading(true);
      setError("");

      try {
        const [bookingData, expenseData] = await Promise.all([
          fetchList(
            "/api/bookings",
            "bookings",
            controller.signal
          ),
          fetchList(
            "/api/expenses",
            "expenses",
            controller.signal
          )
        ]);

        if (controller.signal.aborted) return;

        setBookings(bookingData.map(normalizeBooking));
        setExpenses(expenseData.map(normalizeExpense));
      } catch (err) {
        if (controller.signal.aborted) return;

        setError(err.message || "Unable to load reports");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadReports();

    return () => controller.abort();
  }, [refreshKey]);

  useEffect(() => {
    window.addEventListener("bookingsUpdated", refresh);
    window.addEventListener("expensesUpdated", refresh);

    return () => {
      window.removeEventListener("bookingsUpdated", refresh);
      window.removeEventListener("expensesUpdated", refresh);
    };
  }, [refresh]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((booking) => {
      const date = booking.bookingDate;

      if (!date) return false;
      if (startDate && date < startDate) return false;
      if (endDate && date > endDate) return false;

      return true;
    });
  }, [bookings, startDate, endDate]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter((expense) => {
      const date = expense.date;

      if (!date) return false;
      if (startDate && date < startDate) return false;
      if (endDate && date > endDate) return false;

      return true;
    });
  }, [expenses, startDate, endDate]);

  const stats = useMemo(() => {
    const total = filteredBookings.length;

    const pending = filteredBookings.filter(
      (b) => b.status === "Pending"
    ).length;

    const transit = filteredBookings.filter(
      (b) => b.status === "In Transit"
    ).length;

    const delivered = filteredBookings.filter(
      (b) => b.status === "Delivered"
    ).length;

    const revenue = filteredBookings.reduce(
      (sum, b) => sum + b.shippingCharge,
      0
    );

    const expenseTotal = filteredExpenses.reduce(
      (sum, e) => sum + e.amount,
      0
    );

    return {
      total,
      pending,
      transit,
      delivered,
      revenue,
      expenseTotal,
      balance: revenue - expenseTotal,
      deliveryRate: total
        ? ((delivered / total) * 100).toFixed(1)
        : "0.0"
    };
  }, [filteredBookings, filteredExpenses]);

  const statusData = [
    {
      name: "Pending",
      count: stats.pending,
      color: "#f4b740"
    },
    {
      name: "In Transit",
      count: stats.transit,
      color: "#4d91df"
    },
    {
      name: "Delivered",
      count: stats.delivered,
      color: "#0e9f79"
    }
  ];

  const categoryData = useMemo(() => {
    const totals = {};

    filteredExpenses.forEach((expense) => {
      const category = expense.category || "Other";

      totals[category] =
        (totals[category] || 0) + expense.amount;
    });

    return Object.entries(totals)
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [filteredExpenses]);

  const maxCategory = Math.max(
    1,
    ...categoryData.map((item) => item.amount)
  );

  const reportBookings = useMemo(() => {
    const selected =
      reportType === "delivery"
        ? filteredBookings.filter(
            (b) => b.status === "Delivered"
          )
        : filteredBookings;

    return [...selected].sort((a, b) =>
      b.bookingDate.localeCompare(a.bookingDate)
    );
  }, [filteredBookings, reportType]);

  const visibleBookings = reportBookings.slice(0, 10);

  const visibleExpenses = [...filteredExpenses]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 10);

  function exportReport() {
    if (loading || error) {
      alert("Please wait for report data to load.");
      return;
    }

    if (reportType === "expenses") {
      csvDownload(
        "mumbai-express-expense-report.csv",
        [
          "Date",
          "Expense ID",
          "Title",
          "Category",
          "Amount",
          "Payment"
        ],
        filteredExpenses.map((e) => [
          e.date,
          e.expenseId,
          e.title,
          e.category,
          e.amount,
          e.paymentMode
        ])
      );

      return;
    }

    if (reportType === "overview") {
      csvDownload(
        "mumbai-express-summary-report.csv",
        ["Metric", "Value"],
        [
          ["Total Bookings", stats.total],
          ["Pending", stats.pending],
          ["In Transit", stats.transit],
          ["Delivered", stats.delivered],
          ["Delivery Rate (%)", stats.deliveryRate],
          ["Recorded Shipping Charges", stats.revenue],
          ["Recorded Expenses", stats.expenseTotal],
          ["Charges Minus Expenses", stats.balance]
        ]
      );

      return;
    }

    csvDownload(
      reportType === "delivery"
        ? "mumbai-express-delivery-report.csv"
        : "mumbai-express-booking-report.csv",
      [
        "AWB",
        "Date",
        "Sender",
        "Receiver",
        "From",
        "To",
        "Status",
        "Weight",
        "Shipping Charge"
      ],
      reportBookings.map((b) => [
        b.awb || b.bookingId,
        b.bookingDate,
        b.senderName,
        b.receiverName,
        b.senderCity,
        b.receiverCity,
        b.status,
        b.weight,
        b.shippingCharge
      ])
    );
  }

  return (
    <div className="me-reports-page">
      <div className="me-reports-heading">
        <div>
          <h2>Reports & Analytics</h2>
          <p>
            Business performance and shipment reports
          </p>
        </div>

        <button
          type="button"
          className="me-reports-primary"
          onClick={exportReport}
          disabled={loading || Boolean(error)}
        >
          <Download size={17} />
          Export Report
        </button>
      </div>

      <div className="me-reports-filter-card">
        <div className="me-reports-filter-title">
          <CalendarDays size={19} />
          Report Filters
        </div>

        <div className="me-reports-filters">
          <label>
            Report Type
            <select
              value={reportType}
              onChange={(e) =>
                setReportType(e.target.value)
              }
            >
              <option value="overview">Overview</option>
              <option value="bookings">
                Booking Report
              </option>
              <option value="delivery">
                Delivery Report
              </option>
              <option value="expenses">
                Expense Report
              </option>
            </select>
          </label>

          <label>
            From Date
            <input
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(e) =>
                setStartDate(e.target.value)
              }
            />
          </label>

          <label>
            To Date
            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) =>
                setEndDate(e.target.value)
              }
            />
          </label>

          <button
            type="button"
            className="me-reports-reset"
            onClick={() => {
              setStartDate("");
              setEndDate(todayLocal());
              setReportType("overview");
            }}
          >
            <RotateCcw size={16} />
            Reset
          </button>

          <button
            type="button"
            className="me-reports-reset"
            onClick={refresh}
            disabled={loading}
          >
            <RefreshCcw size={16} />
            Refresh
          </button>
        </div>
      </div>

      {loading && (
        <p role="status">
          Loading reports from Mumbai Express database...
        </p>
      )}

      {error && (
        <div
          role="alert"
          style={{
            padding: 16,
            marginBottom: 20,
            background: "#fff1f0",
            color: "#b42318",
            borderRadius: 10
          }}
        >
          <strong>Unable to load reports</strong>
          <p>{error}</p>
          <button type="button" onClick={refresh}>
            Retry
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          <div className="me-reports-stats">
            {[
              {
                title: "Total Bookings",
                value: stats.total,
                icon: Package
              },
              {
                title: "In Transit",
                value: stats.transit,
                icon: Truck
              },
              {
                title: "Delivered",
                value: stats.delivered,
                icon: CheckCircle2
              },
              {
                title: "Shipping Charges",
                value: money(stats.revenue),
                icon: IndianRupee
              },
              {
                title: "Expenses",
                value: money(stats.expenseTotal),
                icon: Wallet
              },
              {
                title: "Charges - Expenses",
                value: money(stats.balance),
                icon: BarChart3
              }
            ].map((item) => {
              const Icon = item.icon;

              return (
                <div
                  className="me-reports-stat"
                  key={item.title}
                >
                  <div className="me-reports-stat-top">
                    <span>{item.title}</span>
                    <Icon size={20} />
                  </div>
                  <strong>{item.value}</strong>
                </div>
              );
            })}
          </div>

          <div className="me-reports-charts">
            <section className="me-reports-card">
              <h3>Shipment Status</h3>
              <p>
                Distribution of bookings by current status
              </p>

              {statusData.map((item) => {
                const percent = stats.total
                  ? (item.count / stats.total) * 100
                  : 0;

                return (
                  <div
                    className="me-reports-bar-item"
                    key={item.name}
                  >
                    <div className="me-reports-bar-label">
                      <span>{item.name}</span>
                      <strong>{item.count}</strong>
                    </div>

                    <div className="me-reports-bar-track">
                      <div
                        style={{
                          width: `${percent}%`,
                          background: item.color
                        }}
                      />
                    </div>
                  </div>
                );
              })}

              <div className="me-reports-delivery-rate">
                <span>Delivery Rate</span>
                <strong>
                  {stats.deliveryRate}%
                </strong>
              </div>
            </section>

            <section className="me-reports-card">
              <h3>Expenses by Category</h3>
              <p>Category-wise expense breakdown</p>

              {categoryData.length === 0 ? (
                <div className="me-reports-no-data">
                  No expenses recorded in this period.
                </div>
              ) : (
                categoryData.map((item) => (
                  <div
                    className="me-reports-bar-item"
                    key={item.name}
                  >
                    <div className="me-reports-bar-label">
                      <span>{item.name}</span>
                      <strong>
                        {money(item.amount)}
                      </strong>
                    </div>

                    <div className="me-reports-bar-track">
                      <div
                        style={{
                          width: `${
                            (item.amount / maxCategory) * 100
                          }%`,
                          background: "#0e9f79"
                        }}
                      />
                    </div>
                  </div>
                ))
              )}
            </section>
          </div>

          <div className="me-reports-card me-reports-table-card">
            <div className="me-reports-table-heading">
              <div>
                <h3>
                  {reportType === "expenses"
                    ? "Expense Details"
                    : reportType === "delivery"
                      ? "Delivery Details"
                      : "Recent Booking Details"}
                </h3>
                <p>
                  Records matching the selected date range
                </p>
              </div>
            </div>

            <div className="me-reports-table-wrap">
              {reportType === "expenses" ? (
                <table className="me-reports-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Expense</th>
                      <th>Category</th>
                      <th>Payment</th>
                      <th>Amount</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleExpenses.map((e) => (
                      <tr key={e.id}>
                        <td>{e.date}</td>
                        <td>{e.title}</td>
                        <td>{e.category}</td>
                        <td>{e.paymentMode}</td>
                        <td>{money(e.amount)}</td>
                      </tr>
                    ))}

                    {visibleExpenses.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="me-reports-empty"
                        >
                          No expense records found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="me-reports-table">
                  <thead>
                    <tr>
                      <th>AWB / Booking ID</th>
                      <th>Date</th>
                      <th>Sender</th>
                      <th>Receiver</th>
                      <th>Route</th>
                      <th>Status</th>
                      <th>Charge</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleBookings.map((b) => (
                      <tr key={b.id}>
                        <td>
                          <strong>
                            {b.awb || b.bookingId}
                          </strong>
                        </td>
                        <td>{b.bookingDate}</td>
                        <td>{b.senderName || "—"}</td>
                        <td>{b.receiverName || "—"}</td>
                        <td>
                          {b.senderCity || "—"} →{" "}
                          {b.receiverCity || "—"}
                        </td>
                        <td>
                          <span className="me-reports-status">
                            {b.status}
                          </span>
                        </td>
                        <td>
                          {money(b.shippingCharge)}
                        </td>
                      </tr>
                    ))}

                    {visibleBookings.length === 0 && (
                      <tr>
                        <td
                          colSpan={7}
                          className="me-reports-empty"
                        >
                          No booking records found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <p className="me-reports-disclaimer">
            Shipping charges represent recorded booking
            charges, not verified payments. Charges minus
            expenses is not an accounting profit calculation.
          </p>
        </>
      )}
    </div>
  );
}
