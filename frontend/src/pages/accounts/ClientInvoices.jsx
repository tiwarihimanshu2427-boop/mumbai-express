import {
  useState,
  useEffect,
  useCallback,
  useMemo
} from "react";

import {
  Receipt,
  Plus,
  Search,
  RefreshCw,
  CheckCircle2,
  Clock3,
  IndianRupee,
  Printer,
  Eye,
  X,
  Save,
  FileText,
  Calculator
} from "lucide-react";

import { fetchBookings } from "../../services/bookingApi";
import "./accountPages.css";

const API = (
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000"
).replace(/\/+$/, "");

const ENDPOINT = "/api/administration/invoices";

const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR"
  });

function today() {
  const date = new Date();

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

function emptyForm() {
  return {
    client_id: "",
    awb: "",
    description: "Courier Service Charges",
    subtotal: "",
    tax_rate: "0",
    invoice_date: today(),
    due_date: ""
  };
}

function formatDate(value) {
  if (!value) return "â€”";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "â€”"
    : date.toLocaleDateString("en-IN");
}

async function request(path, options = {}) {
  const token = sessionStorage.getItem("me_token");

  if (!token) {
    throw new Error("Please login as Administrator.");
  }

  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || !data.success) {
    throw new Error(
      data.message || "Unable to complete request."
    );
  }

  return data;
}

export default function ClientInvoices() {
  const [invoices, setInvoices] = useState([]);
  const [clients, setClients] = useState([]);
  const [bookings, setBookings] = useState([]);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [clientFilter, setClientFilter] = useState("");

  const [form, setForm] = useState(emptyForm);
// ADVANCED_INVOICE_FILTERS

  const [courierFilter, setCourierFilter] = useState("");
  const [shipmentFrom, setShipmentFrom] = useState("");
  const [shipmentTo, setShipmentTo] = useState("");

  const [invoiceFrom, setInvoiceFrom] = useState("");
  const [invoiceTo, setInvoiceTo] = useState("");

  const [gstType, setGstType] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [invoiceData, clientData, bookingData] =
        await Promise.all([
          request(ENDPOINT),
          request("/api/administration/clients"),
          fetchBookings()
        ]);

      setInvoices(
        Array.isArray(invoiceData.invoices)
          ? invoiceData.invoices
          : []
      );

      setClients(
        Array.isArray(clientData.clients)
          ? clientData.clients
          : []
      );

      setBookings(
        Array.isArray(bookingData)
          ? bookingData
          : []
      );

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const activeClients = clients.filter(
    (client) => client.status === "active"
  );

  const clientBookings = useMemo(() => {
    if (!form.client_id) return [];

    return bookings.filter((booking) => {
      const clientId =
        booking.clientId ?? booking.client_id;

      const awb = booking.awb || booking.bookingId;

      const alreadyInvoiced = invoices.some(
        (invoice) =>
          String(invoice.client_id) ===
            String(form.client_id) &&
          invoice.awb === awb &&
          invoice.status !== "Cancelled"
      );

      return (
        String(clientId) === String(form.client_id) &&
        !alreadyInvoiced
      );
    });
  }, [bookings, invoices, form.client_id]);


  const courierName = booking =>
    booking.courierPartner ||
    booking.courier_partner ||
    "";

  const shipmentDate = booking =>
    String(
      booking.bookingDate ||
      booking.booking_date ||
      booking.createdAt ||
      booking.created_at ||
      ""
    ).slice(0, 10);

  const courierOptions = [
    ...new Set(
      clientBookings.map(courierName).filter(Boolean)
    )
  ].sort();

  const eligibleBookings = clientBookings.filter(booking => {
    const date = shipmentDate(booking);

    if (
      shipmentFrom &&
      shipmentTo &&
      shipmentFrom > shipmentTo
    ) return false;

    return (
      (!courierFilter ||
        courierName(booking) === courierFilter) &&
      (!shipmentFrom ||
        (date && date >= shipmentFrom)) &&
      (!shipmentTo ||
        (date && date <= shipmentTo))
    );
  });

  function resetShipmentSelection() {
    setForm(previous => ({
      ...previous,
      awb: "",
      subtotal: "",
      description: "Courier Service Charges"
    }));
  }
const subtotal = Number(form.subtotal || 0);

  const taxAmount =
    Math.round(
      subtotal * Number(form.tax_rate || 0)
    ) / 100;

  const totalAmount = subtotal + taxAmount;

  const paidCount = invoices.filter(
    (invoice) => invoice.status === "Paid"
  ).length;

  const unpaidCount = invoices.filter(
    (invoice) => invoice.status === "Unpaid"
  ).length;

  const totalInvoiced = invoices
    .filter((invoice) => invoice.status !== "Cancelled")
    .reduce(
      (sum, invoice) =>
        sum + Number(invoice.total_amount || 0),
      0
    );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return invoices.filter((invoice) => {
      const matchesSearch = [
        invoice.invoice_number,
        invoice.company_name,
        invoice.customer_name,
        invoice.awb
      ].some((value) =>
        String(value || "").toLowerCase().includes(q)
      );

      const matchesStatus =
        filter === "All" ||
        invoice.status === filter;

      const invoiceDate = String(
        invoice.invoice_date || ""
      ).slice(0, 10);

      const matchesDate =
        (!invoiceFrom ||
          (invoiceDate && invoiceDate >= invoiceFrom)) &&
        (!invoiceTo ||
          (invoiceDate && invoiceDate <= invoiceTo));

      const matchesClient =
        !clientFilter ||
        String(invoice.client_id) === clientFilter;

      return (
        matchesDate && matchesSearch &&
        matchesStatus &&
        matchesClient
      );
    });
  }, [invoices, search, filter, clientFilter, invoiceFrom, invoiceTo]);

  function updateForm(e) {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value
    }));
  }

  function changeClient(e) {
    setCourierFilter("");
    setShipmentFrom("");
    setShipmentTo("");
    setForm((previous) => ({
      ...previous,
      client_id: e.target.value,
      awb: "",
      subtotal: ""
    }));
  }

  function changeBooking(e) {
    const awb = e.target.value;

    const booking = clientBookings.find(
      (item) =>
        (item.awb || item.bookingId) === awb
    );

    setForm((previous) => ({
      ...previous,
      awb,
      subtotal: booking
        ? String(
            booking.shippingCharge ??
            booking.amount ??
            ""
          )
        : "",
      description: awb
        ? `Courier Service Charges - ${awb}`
        : "Courier Service Charges"
    }));
  }

  function openForm() {
    setCourierFilter("");
    setShipmentFrom("");
    setShipmentTo("");
    setGstType("");
    setForm(emptyForm());
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  async function generateInvoice(e) {
    e.preventDefault();

    if (saving) return;

    setError("");
    setSuccess("");

    if (!form.client_id) {
      setError("Please select a client.");
      return;
    }

    if (
      !Number.isFinite(subtotal) ||
      subtotal < 0.01
    ) {
      setError("Enter a valid invoice amount.");
      return;
    }

    if (
      form.due_date &&
      form.due_date < form.invoice_date
    ) {
      setError(
        "Due date cannot be before invoice date."
      );
      return;
    }

    setSaving(true);

    try {
      const data = await request(ENDPOINT, {
        method: "POST",
        body: JSON.stringify({
          ...form,
          client_id: Number(form.client_id),
          subtotal,
          tax_rate: Number(form.tax_rate || 0),
          due_date: form.due_date || null
        })
      });

      setShowForm(false);
      setForm(emptyForm());

      setSuccess(
        `${data.invoice.invoice_number} generated successfully.`
      );

      await load();

    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function exportInvoiceCSV() {
    const cell = value => {
      let text = String(value ?? "");

      if (/^\s*[=+\-@]/.test(text) ||
          /^[\t\r\n]/.test(text)) {
        text = "'" + text;
      }

      return '"' + text.replace(/"/g, '""') + '"';
    };

    const rows = [
      [
        "Invoice Number",
        "Client",
        "AWB",
        "Invoice Date",
        "Due Date",
        "Subtotal",
        "Tax",
        "Total",
        "Status"
      ],
      ...filtered.map(invoice => [
        invoice.invoice_number,
        invoice.company_name || invoice.customer_name,
        invoice.awb,
        String(invoice.invoice_date || "").slice(0, 10),
        String(invoice.due_date || "").slice(0, 10),
        invoice.subtotal,
        invoice.tax_amount,
        invoice.total_amount,
        invoice.status
      ])
    ];

    const csv = rows.map(row =>
      row.map(cell).join(",")
    ).join("\r\n");

    const blob = new Blob(
      ["\uFEFF", csv],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "mumbai-express-invoices.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function printInvoice(invoice) {
    const escape = (value) =>
      String(value ?? "").replace(
        /[&<>"']/g,
        (char) => ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;"
        })[char]
      );

    const win = window.open("", "_blank");

    if (!win) {
      alert("Please allow browser pop-ups.");
      return;
    }

    win.document.write(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title>${escape(invoice.invoice_number)}</title>

        <style>
          body {
            font-family: Arial, sans-serif;
            color: #20252b;
            padding: 30px;
          }

          .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 3px solid #087f83;
            padding-bottom: 25px;
          }

          h1 {
            color: #087f83;
            font-size: 26px;
            margin: 0;
          }

          .info {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 25px;
            margin: 30px 0;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 25px;
          }

          th {
            background: #087f83;
            color: white;
          }

          th, td {
            border: 1px solid #ddd;
            padding: 15px;
            text-align: left;
            font-size: 13px;
          }

          .total {
            background: #edf6f6;
            font-weight: bold;
          }

          .footer {
            margin-top: 60px;
            border-top: 1px solid #ddd;
            padding-top: 20px;
            font-size: 12px;
            color: #555;
          }

          @page {
            size: A4;
            margin: 15mm;
          }
        </style>
      </head>

      <body>
        <div class="header">
          <div>
            <h1>MUMBAI EXPRESS</h1>
            <p>Courier & Logistics Services</p>
          </div>

          <div>
            <h2>INVOICE</h2>
            <strong>
              ${escape(invoice.invoice_number)}
            </strong>
          </div>
        </div>

        <div class="info">
          <div>
            <strong>BILL TO</strong>
            <h3>
              ${escape(
                invoice.company_name ||
                invoice.customer_name
              )}
            </h3>

            <p>${escape(invoice.client_email || "")}</p>
            <p>${escape(invoice.client_phone || "")}</p>
          </div>

          <div>
            <p>
              Invoice Date:
              ${escape(formatDate(invoice.invoice_date))}
            </p>

            <p>
              Due Date:
              ${escape(formatDate(invoice.due_date))}
            </p>

            <p>
              AWB:
              ${escape(invoice.awb || "â€”")}
            </p>

            <p>
              Status:
              ${escape(invoice.status)}
            </p>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Description</th>
              <th>Amount</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td>
                ${escape(
                  invoice.description ||
                  "Courier Service Charges"
                )}
              </td>
              <td>${escape(money(invoice.subtotal))}</td>
            </tr>

            <tr>
              <td>Tax Amount</td>
              <td>${escape(money(invoice.tax_amount))}</td>
            </tr>

            <tr class="total">
              <td>Total Amount</td>
              <td>
                ${escape(money(invoice.total_amount))}
              </td>
            </tr>
          </tbody>
        </table>

        <div class="footer">
          Thank you for choosing Mumbai Express.
        </div>
      </body>
      </html>
    `);

    win.document.close();
    win.focus();
    win.print();
  }

  return (
    <div className="map-page">

      <header className="map-header">
        <div>
          <span className="map-eyebrow">
            ACCOUNTS / BILLING
          </span>

          <h1>Client Invoices</h1>

          <p>
            Generate and manage client billing records.
          </p>
        </div>

        <button
          className="map-primary"
          onClick={openForm}
          disabled={loading}
        >
          <Plus size={18} />
          Generate Invoice
        </button>
      </header>

      <div className="map-stats">
        {[
          {
            label: "Total Invoices",
            value: invoices.length,
            icon: Receipt,
            color: "purple"
          },
          {
            label: "Paid Invoices",
            value: paidCount,
            icon: CheckCircle2,
            color: "green"
          },
          {
            label: "Unpaid Invoices",
            value: unpaidCount,
            icon: Clock3,
            color: "orange"
          },
          {
            label: "Total Invoiced",
            value: money(totalInvoiced),
            icon: IndianRupee,
            color: "blue"
          }
        ].map(({ label, value, icon: Icon, color }) => (
          <div className="map-stat" key={label}>
            <div className={`map-stat-icon ${color}`}>
              <Icon size={23} />
            </div>

            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      {error && (
        <div className="map-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="mai-success" role="status">
          <CheckCircle2 size={19} />
          {success}
        </div>
      )}

      {/* GENERATE INVOICE */}

      {showForm && (
        <section className="map-card mai-form-card">

          <div className="map-toolbar">
            <div>
              <h2>Generate Client Invoice</h2>
              <p>Create a new billing record.</p>
            </div>

            <button
              className="map-outline"
              onClick={() => setShowForm(false)}
              disabled={saving}
            >
              <X size={18} />
              Close
            </button>
          </div>

          <form
            className="mai-form"
            onSubmit={generateInvoice}
          >
            <div className="mai-form-grid">

              <label>
                Select Client *

                <select
                  name="client_id"
                  value={form.client_id}
                  onChange={changeClient}
                  required
                >
                  <option value="">Select Client</option>

                  {activeClients.map((client) => (
                    <option
                      key={client.id}
                      value={client.id}
                    >
                      {client.company_name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Courier Partner
                <select
                  value={courierFilter}
                  disabled={!form.client_id || saving}
                  onChange={e => {
                    setCourierFilter(e.target.value);
                    resetShipmentSelection();
                  }}
                >
                  <option value="">All Couriers</option>

                  {courierOptions.map(name => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Shipment From Date
                <input
                  type="date"
                  value={shipmentFrom}
                  disabled={saving}
                  onChange={e => {
                    setShipmentFrom(e.target.value);
                    resetShipmentSelection();
                  }}
                />
              </label>

              <label>
                Shipment To Date
                <input
                  type="date"
                  value={shipmentTo}
                  min={shipmentFrom || undefined}
                  disabled={saving}
                  onChange={e => {
                    setShipmentTo(e.target.value);
                    resetShipmentSelection();
                  }}
                />
              </label>

              <div className="mai-eligible mai-full">
                <strong>
                  {eligibleBookings.length} eligible shipments
                </strong>
                <small>
                  Select an AWB below to generate its invoice.
                  Previously invoiced shipments are excluded.
                </small>
              </div>

              <label>
                Shipment / AWB

                <select
                  value={form.awb}
                  onChange={changeBooking}
                  disabled={!form.client_id}
                >
                  <option value="">
                    Manual Service Invoice
                  </option>

                  {eligibleBookings.map((booking) => (
                    <option
                      key={booking.id}
                      value={booking.awb || booking.bookingId}
                    >
                      {booking.awb || booking.bookingId}
                      {" â€” "}
                      {booking.receiverName || "Shipment"}
                    </option>
                  ))}
                </select>

                {form.client_id &&
                  eligibleBookings.length === 0 && (
                    <small>
                      No linked uninvoiced shipments found.
                    </small>
                  )}
              </label>

              <label>
                Invoice Date *

                <input
                  type="date"
                  name="invoice_date"
                  value={form.invoice_date}
                  onChange={updateForm}
                  required
                />
              </label>

              <label>
                Due Date

                <input
                  type="date"
                  name="due_date"
                  min={form.invoice_date}
                  value={form.due_date}
                  onChange={updateForm}
                />
              </label>

              <label>
                Subtotal (â‚¹) *

                <input
                  type="number"
                  name="subtotal"
                  min="0.01"
                  max="100000000"
                  step="0.01"
                  placeholder="Enter amount"
                  value={form.subtotal}
                  onChange={updateForm}
                  required
                />
              </label>

              <label>
                Tax Rate (%)

                <select
                  name="tax_rate"
                  value={form.tax_rate}
                  onChange={updateForm}
                >
                  <option value="0">0%</option>
                  <option value="5">5%</option>
                  <option value="12">12%</option>
                  <option value="18">18%</option>
                  <option value="28">28%</option>
                </select>
              </label>

              <label>
                GST Type (Preview Only)

                <select
                  value={gstType}
                  onChange={e => setGstType(e.target.value)}
                >
                  <option value="">Combined Tax</option>
                  <option value="intra">
                    Intra-State - CGST + SGST
                  </option>
                  <option value="inter">
                    Inter-State - IGST
                  </option>
                </select>

                <small>
                  Select according to applicable place-of-supply rules.
                  Only combined tax is saved.
                </small>
              </label>

              <label className="mai-full">
                Description

                <textarea
                  name="description"
                  value={form.description}
                  onChange={updateForm}
                  rows={3}
                  maxLength={2000}
                />
              </label>

            </div>

            <div className="mai-summary">

              <div className="mai-summary-title">
                <Calculator size={20} />
                Invoice Summary
              </div>

              <div>
                <span>Subtotal</span>
                <strong>{money(subtotal)}</strong>
              </div>

              <div>
                <span>Tax ({form.tax_rate}%)</span>
                <strong>{money(taxAmount)}</strong>
              </div>

              {gstType === "intra" && (
                <>
                  <div>
                    <span>CGST ({Number(form.tax_rate) / 2}%)</span>
                    <strong>
                      {money(Math.round(taxAmount * 50) / 100)}
                    </strong>
                  </div>

                  <div>
                    <span>SGST ({Number(form.tax_rate) / 2}%)</span>
                    <strong>
                      {money(
                        taxAmount -
                        Math.round(taxAmount * 50) / 100
                      )}
                    </strong>
                  </div>
                </>
              )}

              {gstType === "inter" && (
                <div>
                  <span>IGST ({form.tax_rate}%)</span>
                  <strong>{money(taxAmount)}</strong>
                </div>
              )}

              <div className="mai-total">
                <span>Total Amount</span>
                <strong>{money(totalAmount)}</strong>
              </div>

            </div>

            <div className="mai-form-actions">
              <button
                type="button"
                className="map-outline"
                onClick={() => setShowForm(false)}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="map-primary"
                disabled={saving}
              >
                <Save size={18} />

                {saving
                  ? "Generating..."
                  : "Generate Invoice"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* INVOICE LIST */}

      <section className="map-card">

        <div className="map-toolbar">
          <div>
            <h2>Invoice Records</h2>
            <p>{filtered.length} invoices found</p>
          </div>

          <button
            className="map-outline"
            onClick={load}
            disabled={loading}
          >
            <RefreshCw size={17} />
            Refresh
          </button>
        </div>

        <div className="mai-filters">

          <div className="mai-date-filters">
            <label>
              Invoice From
              <input
                type="date"
                value={invoiceFrom}
                onChange={e => setInvoiceFrom(e.target.value)}
              />
            </label>

            <label>
              Invoice To
              <input
                type="date"
                value={invoiceTo}
                min={invoiceFrom || undefined}
                onChange={e => setInvoiceTo(e.target.value)}
              />
            </label>

            <button
              type="button"
              className="map-outline"
              onClick={() => {
                setInvoiceFrom("");
                setInvoiceTo("");
                setSearch("");
                setFilter("All");
                setClientFilter("");
              }}
            >
              Clear Filters
            </button>

            <button
              type="button"
              className="map-primary"
              disabled={loading || !filtered.length}
              onClick={exportInvoiceCSV}
            >
              Export CSV
            </button>
          </div>

          <label className="map-search">
            <Search size={18} />

            <input
              placeholder="Search invoice, client, AWB..."
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
            />
          </label>

          <select
            value={clientFilter}
            onChange={(e) =>
              setClientFilter(e.target.value)
            }
          >
            <option value="">All Clients</option>

            {clients.map((client) => (
              <option
                key={client.id}
                value={client.id}
              >
                {client.company_name}
              </option>
            ))}
          </select>

          <select
            value={filter}
            onChange={(e) =>
              setFilter(e.target.value)
            }
          >
            {[
              "All",
              "Paid",
              "Unpaid",
              "Cancelled"
            ].map((status) => (
              <option key={status} value={status}>
                {status === "All"
                  ? "All Status"
                  : status}
              </option>
            ))}
          </select>

        </div>

        <div className="map-table-wrap">
          <table className="map-table mai-table">

            <thead>
              <tr>
                <th>Invoice No.</th>
                <th>Client Name</th>
                <th>AWB</th>
                <th>Invoice Date</th>
                <th>Due Date</th>
                <th>Subtotal</th>
                <th>Tax</th>
                <th>Total</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {!loading &&
                filtered.map((invoice) => (
                  <tr key={invoice.id}>
                    <td>
                      <strong>
                        {invoice.invoice_number}
                      </strong>
                    </td>

                    <td>
                      {invoice.company_name ||
                        invoice.customer_name}
                    </td>

                    <td>{invoice.awb || "â€”"}</td>

                    <td>
                      {formatDate(invoice.invoice_date)}
                    </td>

                    <td>
                      {formatDate(invoice.due_date)}
                    </td>

                    <td>{money(invoice.subtotal)}</td>

                    <td>{money(invoice.tax_amount)}</td>

                    <td>
                      <strong>
                        {money(invoice.total_amount)}
                      </strong>
                    </td>

                    <td>
                      <span
                        className={`mai-status ${String(
                          invoice.status || ""
                        ).toLowerCase()}`}
                      >
                        {invoice.status}
                      </span>
                    </td>

                    <td>
                      <div className="mai-actions">

                        <button
                          className="mai-icon-btn"
                          title="View Invoice"
                          aria-label="View Invoice"
                          onClick={() =>
                            setSelected(invoice)
                          }
                        >
                          <Eye size={17} />
                        </button>

                        <button
                          className="mai-icon-btn"
                          title="Print Invoice"
                          aria-label="Print Invoice"
                          onClick={() =>
                            printInvoice(invoice)
                          }
                        >
                          <Printer size={17} />
                        </button>

                      </div>
                    </td>
                  </tr>
                ))}

              {(loading || filtered.length === 0) && (
                <tr>
                  <td colSpan={10} className="map-empty">
                    <FileText size={40} />

                    <h3>
                      {loading
                        ? "Loading invoices..."
                        : error
                        ? "Unable to load invoices"
                        : "No invoices found"}
                    </h3>

                    <p>
                      {!loading && !error &&
                        "Generated invoices will appear here."}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>

          </table>
        </div>
      </section>

      {/* INVOICE DETAILS MODAL */}

      {selected && (
        <div
          className="mai-overlay"
          onClick={() => setSelected(null)}
        >
          <div
            className="mai-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Invoice details"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="mai-modal-header">
              <div>
                <h2>Invoice Details</h2>
                <p>{selected.invoice_number}</p>
              </div>

              <button
                className="mai-icon-btn"
                aria-label="Close invoice details"
                onClick={() => setSelected(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="mai-paper">

              <div className="mai-paper-header">
                <div>
                  <h2>MUMBAI EXPRESS</h2>
                  <p>Courier & Logistics Services</p>
                </div>

                <strong>INVOICE</strong>
              </div>

              <div className="mai-paper-grid">

                <div>
                  <span>Bill To</span>
                  <strong>
                    {selected.company_name ||
                      selected.customer_name}
                  </strong>
                </div>

                <div>
                  <span>Invoice Number</span>
                  <strong>{selected.invoice_number}</strong>
                </div>

                <div>
                  <span>Invoice Date</span>
                  <strong>
                    {formatDate(selected.invoice_date)}
                  </strong>
                </div>

                <div>
                  <span>Due Date</span>
                  <strong>
                    {formatDate(selected.due_date)}
                  </strong>
                </div>

                <div>
                  <span>AWB Number</span>
                  <strong>{selected.awb || "â€”"}</strong>
                </div>

                <div>
                  <span>Payment Status</span>
                  <strong>{selected.status}</strong>
                </div>

              </div>

              <table>
                <thead>
                  <tr>
                    <th>Description</th>
                    <th>Amount</th>
                  </tr>
                </thead>

                <tbody>
                  <tr>
                    <td>
                      {selected.description ||
                        "Courier Service Charges"}
                    </td>

                    <td>{money(selected.subtotal)}</td>
                  </tr>

                  <tr>
                    <td>Tax Amount</td>
                    <td>{money(selected.tax_amount)}</td>
                  </tr>

                  <tr className="mai-paper-total">
                    <td>Total Amount</td>
                    <td>{money(selected.total_amount)}</td>
                  </tr>
                </tbody>
              </table>

              <p className="mai-paper-footer">
                Thank you for choosing Mumbai Express.
              </p>

            </div>

            <div className="mai-modal-footer">

              <button
                className="map-outline"
                onClick={() => setSelected(null)}
              >
                Close
              </button>

              <button
                className="map-primary"
                onClick={() => printInvoice(selected)}
              >
                <Printer size={18} />
                Print / Save PDF
              </button>

            </div>
          </div>
        </div>
      )}

    </div>
  );
}
