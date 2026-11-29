import { useEffect, useMemo, useState } from "react";
import {
  BarChart3, Package, Truck, CheckCircle2,
  Wallet, IndianRupee, Download, RotateCcw,
  CalendarDays, RefreshCcw, Printer
} from "lucide-react";
import "./reports.css";

const API_URL = (
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000"
).replace(/\/+$/, "");

const number = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const money = (value) =>
  "\u20B9" + number(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

function localDate(date = new Date()) {
  return new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10);
}

function dateOnly(value) {
  return String(value || "").slice(0, 10);
}

function statusName(value) {
  const s = String(value || "Pending").trim().toLowerCase();

  if (["pending", "booked"].includes(s)) return "Pending";

  if ([
    "in transit", "in_transit", "shipped",
    "dispatched", "out for delivery"
  ].includes(s)) return "In Transit";

  if (s === "delivered") return "Delivered";

  return value || "Pending";
}

function normalizeBooking(b) {
  const clientId = b.clientId ?? b.client_id;

  return {
    id: String(b.id),
    awb: b.awb || b.bookingId || "",
    date: dateOnly(
      b.bookingDate || b.booking_date ||
      b.createdAt || b.created_at
    ),
    sender: b.senderName || b.sender_name || "",
    receiver: b.receiverName || b.receiver_name || "",
    origin: b.senderCity || b.sender_city || "",
    destination: b.receiverCity || b.receiver_city ||
      b.destination_city || "",
    courier: b.courierPartner || b.courier_partner ||
      "Unassigned",
    client: clientId != null
      ? `${b.companyName || b.company_name || "Client"} (#${clientId})`
      : "Not Linked",
    status: statusName(b.status),
    weight: number(b.weight),
    charge: number(
      b.shippingCharge ?? b.shipping_charge ?? b.amount
    ),
    cod: number(b.codAmount ?? b.cod_amount),
    payment: b.paymentMode || b.payment_mode || ""
  };
}

function normalizeExpense(e) {
  return {
    id: String(e.id),
    date: dateOnly(
      e.date || e.expenseDate || e.expense_date || e.created_at
    ),
    title: e.title || e.description || "",
    category: e.category || "Other",
    payment: e.paymentMode || e.payment_mode || "",
    amount: number(e.amount)
  };
}

async function fetchList(path, key, signal) {
  const token = sessionStorage.getItem("me_token");

  if (!token) {
    throw new Error("Admin login required. Please login again.");
  }

  const response = await fetch(`${API_URL}${path}`, {
    signal,
    cache: "no-store",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`
    }
  });

  const data = await response.json();

  if (!response.ok || data.success === false) {
    throw new Error(data.message || "Unable to load reports");
  }

  const rows = Array.isArray(data)
    ? data
    : data[key] ?? data.data;

  if (!Array.isArray(rows)) {
    throw new Error(`Invalid ${key} response`);
  }

  return rows;
}

function exportCSV(filename, headers, rows) {
  const escape = (value) => {
    let text = String(value ?? "");

    if (/^[\s]*[=+\-@]/.test(text)) {
      text = "'" + text;
    }

    return `"${text.replace(/"/g, '""')}"`;
  };

  const csv = [headers, ...rows]
    .map(row => row.map(escape).join(","))
    .join("\r\n");

  const url = URL.createObjectURL(
    new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8"
    })
  );

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function groupRows(rows, key) {
  const map = new Map();

  rows.forEach(row => {
    const name = row[key] || "Unknown";

    const item = map.get(name) || {
      name, total: 0, delivered: 0, charge: 0, cod: 0
    };

    item.total += 1;
    item.delivered += row.status === "Delivered" ? 1 : 0;
    item.charge += row.charge;
    item.cod += row.cod;

    map.set(name, item);
  });

  return [...map.values()].sort((a, b) => b.total - a.total);
}

function Bars({ title, description, rows, format = String }) {
  const max = Math.max(1, ...rows.map(r => r.value));

  return (
    <section className="me-reports-card">
      <h3>{title}</h3>
      <p>{description}</p>

      {!rows.length && (
        <div className="me-reports-no-data">
          No records found.
        </div>
      )}

      {rows.map(row => (
        <div className="me-reports-bar-item" key={row.name}>
          <div className="me-reports-bar-label">
            <span>{row.name}</span>
            <strong>{format(row.value)}</strong>
          </div>

          <div className="me-reports-bar-track">
            <div style={{
              width: `${Math.max(0, row.value / max * 100)}%`,
              background: row.color || "#a66bff"
            }} />
          </div>
        </div>
      ))}
    </section>
  );
}

export default function Reports() {
  const [bookings, setBookings] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [type, setType] = useState("overview");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState(localDate());
  const [courier, setCourier] = useState("");
  const [client, setClient] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [groupBy, setGroupBy] = useState("month");
  const [page, setPage] = useState(1);

  const pageSize = 15;

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError("");

    Promise.all([
      fetchList("/api/bookings", "bookings", controller.signal),
      fetchList("/api/expenses", "expenses", controller.signal)
    ])
      .then(([b, e]) => {
        if (controller.signal.aborted) return;

        setBookings(b.map(normalizeBooking));
        setExpenses(e.map(normalizeExpense));
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setError(err.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [refreshKey]);

  useEffect(() => {
    const refresh = () => setRefreshKey(v => v + 1);

    window.addEventListener("bookingsUpdated", refresh);
    window.addEventListener("expensesUpdated", refresh);

    return () => {
      window.removeEventListener("bookingsUpdated", refresh);
      window.removeEventListener("expensesUpdated", refresh);
    };
  }, []);

  useEffect(() => {
    setPage(1);
  }, [type, from, to, courier, client, status, search, refreshKey]);

  const couriers = [...new Set(bookings.map(b => b.courier))].sort();
  const clients = [...new Set(bookings.map(b => b.client))].sort();
  const statuses = [...new Set(bookings.map(b => b.status))].sort();

  const invalidDates = Boolean(from && to && from > to);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return bookings.filter(b =>
      b.date &&
      (!from || b.date >= from) &&
      (!to || b.date <= to) &&
      (!courier || b.courier === courier) &&
      (!client || b.client === client) &&
      (!status || b.status === status) &&
      (!q || [
        b.awb, b.sender, b.receiver, b.origin,
        b.destination, b.client, b.courier
      ].join(" ").toLowerCase().includes(q))
    );
  }, [bookings, from, to, courier, client, status, search]);

  const expenseRows = useMemo(() =>
    expenses.filter(e =>
      e.date &&
      (!from || e.date >= from) &&
      (!to || e.date <= to)
    ).sort((a, b) => b.date.localeCompare(a.date)),
    [expenses, from, to]
  );

  const scoped = Boolean(courier || client || status || search.trim());

  const stats = useMemo(() => {
    const total = filtered.length;
    const delivered = filtered.filter(b => b.status === "Delivered").length;

    return {
      total,
      delivered,
      pending: filtered.filter(b => b.status === "Pending").length,
      transit: filtered.filter(b => b.status === "In Transit").length,
      charges: filtered.reduce((s, b) => s + b.charge, 0),
      expenses: expenseRows.reduce((s, e) => s + e.amount, 0),
      cod: filtered.reduce((s, b) => s + b.cod, 0),
      rate: total ? (delivered / total * 100).toFixed(1) : "0.0"
    };
  }, [filtered, expenseRows]);

  const statusRows = statuses.map(name => ({
    name,
    value: filtered.filter(b => b.status === name).length,
    color: name === "Delivered" ? "#34d399" :
      name === "In Transit" ? "#60a5fa" : "#f5b942"
  }));

  const expenseCategories = useMemo(() => {
    const map = new Map();

    expenseRows.forEach(e =>
      map.set(e.category, (map.get(e.category) || 0) + e.amount)
    );

    return [...map].map(([name, value]) => ({
      name, value, color: "#f5b942"
    })).sort((a, b) => b.value - a.value);
  }, [expenseRows]);

  const trends = useMemo(() => {
    const map = new Map();

    function period(value) {
      if (groupBy === "day") return value;
      if (groupBy === "year") return value.slice(0, 4);

      if (groupBy === "week") {
        const d = new Date(value + "T00:00:00Z");
        d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
        return d.toISOString().slice(0, 10);
      }

      return value.slice(0, 7);
    }

    filtered.forEach(b => {
      const name = period(b.date);
      map.set(name, (map.get(name) || 0) + 1);
    });

    return [...map].sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, value]) => ({ name, value }));
  }, [filtered, groupBy]);

  const courierRows = groupRows(filtered, "courier");
  const clientRows = groupRows(filtered, "client");

  const reportRows = filtered.filter(b =>
    type === "delivery" ? b.status === "Delivered" :
    type === "cod" ? b.cod > 0 || b.payment.toLowerCase() === "cod" :
    true
  ).sort((a, b) => b.date.localeCompare(a.date));

  const isGroup = type === "courier" || type === "client";

  const detailRows = type === "expenses" ? expenseRows :
    type === "courier" ? courierRows :
    type === "client" ? clientRows : reportRows;

  const pages = Math.max(1, Math.ceil(detailRows.length / pageSize));
  const currentPage = Math.min(page, pages);

  const visible = detailRows.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  function setPeriod(period) {
    const now = new Date();
    const start = new Date(now);

    if (period === "all") {
      setFrom("");
      setTo(localDate(now));
      return;
    }

    if (period === "week") {
      start.setDate(now.getDate() - (now.getDay() + 6) % 7);
    }

    if (period === "month") start.setDate(1);
    if (period === "year") start.setMonth(0, 1);

    setFrom(localDate(start));
    setTo(localDate(now));
  }

  function reset() {
    setFrom("");
    setTo(localDate());
    setCourier("");
    setClient("");
    setStatus("");
    setSearch("");
    setType("overview");
    setGroupBy("month");
  }

  function download() {
    if (loading || error || invalidDates) return;

    const filename = `mumbai-express-${type}-report.csv`;

    if (type === "overview") {
      exportCSV(filename, ["Metric", "Value"], [
        ["From", from || "All dates"],
        ["To", to || "All dates"],
        ["Courier", courier || "All"],
        ["Client", client || "All"],
        ["Status", status || "All"],
        ["Search", search],
        ["Bookings", stats.total],
        ["Pending", stats.pending],
        ["In Transit", stats.transit],
        ["Delivered", stats.delivered],
        ["Delivery Rate (%)", stats.rate],
        ["Recorded Shipping Charges", stats.charges],
        ["All Period Expenses", stats.expenses],
        ["Charges Minus Expenses", scoped ? "Not applicable" : stats.charges - stats.expenses],
        ["Declared COD", stats.cod]
      ]);
      return;
    }

    if (type === "expenses") {
      exportCSV(filename,
        ["Date", "Title", "Category", "Payment", "Amount"],
        expenseRows.map(e => [
          e.date, e.title, e.category, e.payment, e.amount
        ])
      );
      return;
    }

    if (isGroup) {
      exportCSV(filename,
        ["Name", "Bookings", "Delivered", "Shipping Charges", "Declared COD"],
        detailRows.map(r => [
          r.name, r.total, r.delivered, r.charge, r.cod
        ])
      );
      return;
    }

    exportCSV(filename,
      [
        "AWB", "Date", "Client", "Courier", "Sender",
        "Receiver", "Origin", "Destination", "Status",
        "Weight", "Shipping Charge", "Payment Mode", "Declared COD"
      ],
      reportRows.map(b => [
        b.awb, b.date, b.client, b.courier, b.sender,
        b.receiver, b.origin, b.destination, b.status,
        b.weight, b.charge, b.payment, b.cod
      ])
    );
  }

  const cards = [
    ["Total Bookings", stats.total, Package],
    ["Pending", stats.pending, CalendarDays],
    ["In Transit", stats.transit, Truck],
    ["Delivered", stats.delivered, CheckCircle2],
    ["Shipping Charges", money(stats.charges), IndianRupee],
    ["All Period Expenses", money(stats.expenses), Wallet],
    ["Charges - Expenses", scoped ? "N/A" : money(stats.charges - stats.expenses), BarChart3],
    ["Declared COD", money(stats.cod), Wallet],
    ["Delivery Rate", stats.rate + "%", CheckCircle2]
  ];

  return (
    <div className="me-reports-page me-advanced-reports">

      <div className="me-reports-heading">
        <div>
          <span className="me-rp-eyebrow">BUSINESS INTELLIGENCE</span>
          <h2>Reports & Analytics</h2>
          <p>Mumbai Express shipment and financial insights</p>
        </div>

        <div className="me-rp-actions">
          <button className="me-reports-reset"
            disabled={loading || !!error || invalidDates}
            onClick={() => window.print()}>
            <Printer size={17} /> Print / PDF
          </button>

          <button className="me-reports-primary"
            disabled={loading || !!error || invalidDates}
            onClick={download}>
            <Download size={17} /> Export CSV
          </button>
        </div>
      </div>

      <div className="me-reports-filter-card">
        <div className="me-reports-filter-title">
          <CalendarDays size={19} /> Advanced Report Filters
        </div>

        <div className="me-rp-actions me-rp-periods">
          {[
            ["all", "All Time"], ["today", "Today"],
            ["week", "This Week"], ["month", "This Month"],
            ["year", "This Year"]
          ].map(([value, label]) => (
            <button key={value}
              className="me-reports-reset"
              onClick={() => setPeriod(value)}>
              {label}
            </button>
          ))}
        </div>

        <div className="me-reports-filters">
          <label>
            Report Type
            <select value={type} onChange={e => setType(e.target.value)}>
              <option value="overview">Business Overview</option>
              <option value="bookings">Booking Report</option>
              <option value="delivery">Delivery Report</option>
              <option value="courier">Courier Report</option>
              <option value="client">Client Report</option>
              <option value="expenses">Expense Report</option>
              <option value="cod">COD Shipment Report</option>
            </select>
          </label>

          <label>
            From Date
            <input type="date" value={from}
              max={to || undefined}
              onChange={e => setFrom(e.target.value)} />
          </label>

          <label>
            To Date
            <input type="date" value={to}
              min={from || undefined}
              onChange={e => setTo(e.target.value)} />
          </label>

          <label>
            Courier Partner
            <select value={courier} onChange={e => setCourier(e.target.value)}>
              <option value="">All Couriers</option>
              {couriers.map(c => <option key={c}>{c}</option>)}
            </select>
          </label>

          <label>
            Client
            <select value={client} onChange={e => setClient(e.target.value)}>
              <option value="">All Clients</option>
              {clients.map(c => <option key={c}>{c}</option>)}
            </select>
          </label>

          <label>
            Shipment Status
            <select value={status} onChange={e => setStatus(e.target.value)}>
              <option value="">All Statuses</option>
              {statuses.map(s => <option key={s}>{s}</option>)}
            </select>
          </label>

          <label>
            Search Shipments
            <input value={search}
              placeholder="AWB, client, receiver..."
              onChange={e => setSearch(e.target.value)} />
          </label>

          <button className="me-reports-reset" onClick={reset}>
            <RotateCcw size={16} /> Reset
          </button>

          <button className="me-reports-reset" disabled={loading}
            onClick={() => setRefreshKey(v => v + 1)}>
            <RefreshCcw size={16} /> Refresh
          </button>
        </div>
      </div>

      {loading && <p role="status">Loading reports...</p>}

      {error && (
        <div className="me-reports-error" role="alert">
          <strong>Unable to load reports</strong>
          <p>{error}</p>
          <button onClick={() => setRefreshKey(v => v + 1)}>
            Retry
          </button>
        </div>
      )}

      {invalidDates && (
        <div className="me-reports-error">
          From Date cannot be after To Date.
        </div>
      )}

      {!loading && !error && !invalidDates && (
        <>
          <p className="me-reports-disclaimer">
            Reporting period: {from || "All dates"} to {to || "All dates"}.
            Shipment filters apply to booking metrics.
            Expenses use date filters only.
          </p>

          <div className="me-reports-stats">
            {cards.map(([title, value, Icon]) => (
              <div className="me-reports-stat" key={title}>
                <div className="me-reports-stat-top">
                  <span>{title}</span>
                  <Icon size={20} />
                </div>
                <strong>{value}</strong>
              </div>
            ))}
          </div>

          <section className="me-reports-card me-rp-trend">
            <div className="me-rp-section-heading">
              <div>
                <h3>Booking Performance</h3>
                <p>Shipment volume by booking date</p>
              </div>

              <select value={groupBy}
                onChange={e => setGroupBy(e.target.value)}>
                <option value="day">Daily</option>
                <option value="week">Weekly</option>
                <option value="month">Monthly</option>
                <option value="year">Yearly</option>
              </select>
            </div>

            <div className="me-rp-chart-scroll">
              {!trends.length && <p>No booking data.</p>}

              {trends.map(item => (
                <div className="me-rp-chart-column" key={item.name}>
                  <strong>{item.value}</strong>
                  <div className="me-rp-chart-track">
                    <div style={{
                      height: `${item.value / Math.max(
                        1, ...trends.map(t => t.value)
                      ) * 100}%`
                    }} />
                  </div>
                  <small>{item.name}</small>
                </div>
              ))}
            </div>
          </section>

          <div className="me-reports-charts">
            <Bars title="Shipment Status"
              description="Current status of selected bookings"
              rows={statusRows} />

            <Bars title="Expense Breakdown"
              description="All recorded expenses in the selected period"
              rows={expenseCategories} format={money} />

            <Bars title="Courier Performance"
              description="Bookings by courier partner"
              rows={courierRows.map(r => ({
                name: r.name, value: r.total
              }))} />

            <Bars title="Client Performance"
              description="Bookings by client account"
              rows={clientRows.map(r => ({
                name: r.name, value: r.total, color: "#60a5fa"
              }))} />
          </div>

          <section className="me-reports-card me-reports-table-card">
            <div className="me-reports-table-heading">
              <div>
                <h3>{{
                  overview: "Booking Details",
                  bookings: "Booking Report",
                  delivery: "Delivered Shipments",
                  courier: "Courier Summary",
                  client: "Client Summary",
                  expenses: "Expense Records",
                  cod: "COD Shipments"
                }[type]}</h3>
                <p>{detailRows.length} matching records</p>
              </div>
            </div>

            <div className="me-reports-table-wrap">
              <table className="me-reports-table">
                <thead>
                  <tr>
                    {(type === "expenses"
                      ? ["Date", "Expense", "Category", "Payment", "Amount"]
                      : isGroup
                      ? ["Name", "Bookings", "Delivered", "Charges", "Declared COD"]
                      : ["AWB", "Date", "Client", "Courier", "Route", "Status", "Charge", "COD"]
                    ).map(h => <th key={h}>{h}</th>)}
                  </tr>
                </thead>

                <tbody>
                  {visible.map(r => (
                    <tr key={r.id || r.name}>
                      {type === "expenses" ? (
                        <>
                          <td>{r.date}</td>
                          <td>{r.title}</td>
                          <td>{r.category}</td>
                          <td>{r.payment}</td>
                          <td>{money(r.amount)}</td>
                        </>
                      ) : isGroup ? (
                        <>
                          <td>{r.name}</td>
                          <td>{r.total}</td>
                          <td>{r.delivered}</td>
                          <td>{money(r.charge)}</td>
                          <td>{money(r.cod)}</td>
                        </>
                      ) : (
                        <>
                          <td><strong>{r.awb}</strong></td>
                          <td>{r.date}</td>
                          <td>{r.client}</td>
                          <td>{r.courier}</td>
                          <td>{r.origin || "-"} to {r.destination || "-"}</td>
                          <td>
                            <span className="me-reports-status">{r.status}</span>
                          </td>
                          <td>{money(r.charge)}</td>
                          <td>{money(r.cod)}</td>
                        </>
                      )}
                    </tr>
                  ))}

                  {!visible.length && (
                    <tr>
                      <td colSpan={type === "expenses" || isGroup ? 5 : 8}
                        className="me-reports-empty">
                        No matching records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="me-rp-pagination">
              <button className="me-reports-reset"
                disabled={currentPage <= 1}
                onClick={() => setPage(currentPage - 1)}>
                Previous
              </button>

              <span>Page {currentPage} of {pages}</span>

              <button className="me-reports-reset"
                disabled={currentPage >= pages}
                onClick={() => setPage(currentPage + 1)}>
                Next
              </button>
            </div>
          </section>

          <p className="me-reports-disclaimer">
            Shipping charges are recorded booking charges, not verified
            payments. Charges minus expenses is not accounting profit.
            Declared COD is not collected or remitted COD.
            Delivery reports use booking dates and current shipment status.
            Print includes the currently displayed table page;
            CSV includes all matching records.
          </p>
        </>
      )}
    </div>
  );
}
