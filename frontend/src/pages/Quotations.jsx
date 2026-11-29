import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FileText, Plus, Search, Pencil, Trash2, Printer,
  X, Save, CheckCircle2, Clock3, RefreshCcw,
  Send, Download, Copy, FilterX
} from "lucide-react";

import {
  getQuotations,
  createQuotation,
  updateQuotation,
  deleteQuotation
} from "../utils/quotationStorage";

import "./quotations.css";
import QuotationRateCards from "./QuotationRateCards";

const statuses = ["Draft", "Sent", "Accepted", "Rejected"];

function today() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString().slice(0, 10);
}

const emptyForm = () => ({
  date: today(),
  validUntil: "",
  customerName: "",
  customerPhone: "",
  customerEmail: "",
  origin: "",
  destination: "",
  serviceType: "Surface",
  packageType: "Parcel",
  weight: "",
  pieces: "1",
  rate: "",
  packingCharge: "0",
  otherCharge: "0",
  discount: "0",
  taxRate: "0",
  remarks: "",
  status: "Draft"
});

const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR"
  });

function formatDate(value) {
  const date = String(value || "").slice(0, 10);
  return date ? date.split("-").reverse().join("/") : "â€”";
}

function calculate(q) {
  const freight = Number(q.weight || 0) * Number(q.rate || 0);
  const subtotal = freight +
    Number(q.packingCharge || 0) +
    Number(q.otherCharge || 0);

  const taxable = Math.max(0, subtotal - Number(q.discount || 0));
  const tax = taxable * Number(q.taxRate || 0) / 100;

  return {
    freight,
    subtotal,
    taxable,
    tax,
    total: taxable + tax
  };
}

function escapeHTML(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function Field({
  label, name, form, update,
  type = "text", required = false,
  options, min, max, step, full = false
}) {
  return (
    <label className={full ? "full" : ""}>
      <span>{label}{required && <b> *</b>}</span>

      {options ? (
        <select
          name={name}
          value={form[name] ?? ""}
          onChange={update}
          required={required}
        >
          {options.map(option => (
            <option key={option}>{option}</option>
          ))}
        </select>
      ) : (
        <input
          name={name}
          type={type}
          value={form[name] ?? ""}
          onChange={update}
          required={required}
          min={min}
          max={max}
          step={step}
        />
      )}
    </label>
  );
}

export default function Quotations() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const load = useCallback(async (manual = false) => {
    manual ? setRefreshing(true) : setLoading(true);

    try {
      const data = await getQuotations();
      setItems(Array.isArray(data) ? data : []);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load quotations");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!showForm) return;

    function handleEscape(event) {
      if (event.key === "Escape" && !saving) {
        setShowForm(false);
        setEditingId(null);
        setForm(emptyForm());
      }
    }

    window.addEventListener("keydown", handleEscape);

    return () =>
      window.removeEventListener("keydown", handleEscape);
  }, [showForm, saving]);

  const counts = useMemo(() => ({
    All: items.length,
    Draft: items.filter(q => q.status === "Draft").length,
    Sent: items.filter(q => q.status === "Sent").length,
    Accepted: items.filter(q => q.status === "Accepted").length,
    Rejected: items.filter(q => q.status === "Rejected").length
  }), [items]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();

    return items.filter(item => {
      const matches = [
        item.quotationNo,
        item.customerName,
        item.customerPhone,
        item.customerEmail,
        item.origin,
        item.destination
      ].some(value =>
        String(value || "").toLowerCase().includes(term)
      );

      return matches && (
        statusFilter === "All" ||
        item.status === statusFilter
      );
    });
  }, [items, search, statusFilter]);

  const totals = calculate(form);

  function update(event) {
    const { name, value } = event.target;
    setForm(old => ({ ...old, [name]: value }));
  }

  function openNew() {
    setEditingId(null);
    setForm(emptyForm());
    setShowForm(true);
  }

  function openEdit(item) {
    setEditingId(item.id);

    setForm({
      ...emptyForm(),
      ...item,
      date: String(item.date || today()).slice(0, 10),
      validUntil: String(item.validUntil || "").slice(0, 10)
    });

    setShowForm(true);
  }

  function duplicate(item) {
    setEditingId(null);

    setForm({
      ...emptyForm(),
      ...item,
      date: today(),
      validUntil: "",
      status: "Draft"
    });

    setShowForm(true);
  }

  function closeForm() {
    if (saving) return;

    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm());
  }

  async function save(event) {
    event.preventDefault();

    if (saving) return;

    if (!form.customerName.trim()) {
      alert("Enter recipient name.");
      return;
    }

    if (!/^\d{10}$/.test(form.customerPhone.trim())) {
      alert("Enter valid 10-digit mobile number.");
      return;
    }

    if (!form.origin.trim() || !form.destination.trim()) {
      alert("Enter origin and destination.");
      return;
    }

    if (form.validUntil && form.validUntil < form.date) {
      alert("Validity date cannot be before quotation date.");
      return;
    }

    const numericFields = [
      "weight", "pieces", "rate", "packingCharge",
      "otherCharge", "discount", "taxRate"
    ];

    if (
      numericFields.some(key =>
        !Number.isFinite(Number(form[key])) ||
        Number(form[key]) < 0
      ) ||
      Number(form.weight) <= 0 ||
      !Number.isInteger(Number(form.pieces)) ||
      Number(form.pieces) < 1 ||
      String(form.rate).trim() === "" ||
      Number(form.taxRate) > 100
    ) {
      alert("Enter valid shipment and rate details.");
      return;
    }

    const payload = {
      date: form.date,
      validUntil: form.validUntil || null,
      customerName: form.customerName.trim(),
      customerPhone: form.customerPhone.trim(),
      customerEmail: form.customerEmail.trim(),
      origin: form.origin.trim(),
      destination: form.destination.trim(),
      serviceType: form.serviceType,
      packageType: form.packageType,
      weight: Number(form.weight),
      pieces: Number(form.pieces),
      rate: Number(form.rate),
      packingCharge: Number(form.packingCharge),
      otherCharge: Number(form.otherCharge),
      discount: Number(form.discount),
      taxRate: Number(form.taxRate),
      remarks: form.remarks.trim(),
      status: form.status
    };

    setSaving(true);

    try {
      if (editingId !== null) {
        const updated = await updateQuotation(editingId, payload);

        setItems(old => old.map(item =>
          String(item.id) === String(editingId)
            ? updated : item
        ));
      } else {
        const created = await createQuotation(payload);
        setItems(old => [created, ...old]);
      }

      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm());
      setError("");
    } catch (err) {
      alert(err.message || "Unable to save quotation.");
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(item, status) {
    if (busyId !== null) return;

    setBusyId(item.id);

    try {
      const updated = await updateQuotation(item.id, { status });

      setItems(old => old.map(q =>
        String(q.id) === String(item.id) ? updated : q
      ));
    } catch (err) {
      alert(err.message || "Unable to update status.");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(item) {
    if (busyId !== null) return;

    if (!window.confirm(`Delete ${item.quotationNo}?`)) return;

    setBusyId(item.id);

    try {
      await deleteQuotation(item.id);

      setItems(old => old.filter(q =>
        String(q.id) !== String(item.id)
      ));
    } catch (err) {
      alert(err.message || "Unable to delete quotation.");
    } finally {
      setBusyId(null);
    }
  }

  function exportCSV() {
    const escapeCSV = value => {
      let text = String(value ?? "");

      if (/^[\s]*[=+\-@]/.test(text)) {
        text = "'" + text;
      }

      return `"${text.replace(/"/g, '""')}"`;
    };

    const rows = [
      [
        "Quotation No", "Recipient", "Phone", "Email",
        "Date", "Valid Until", "Origin", "Destination",
        "Weight", "Rate", "Amount", "Status"
      ],
      ...filtered.map(q => [
        q.quotationNo, q.customerName, q.customerPhone,
        q.customerEmail, q.date, q.validUntil,
        q.origin, q.destination, q.weight, q.rate,
        calculate(q).total.toFixed(2), q.status
      ])
    ];

    const csv = "\uFEFF" + rows.map(row =>
      row.map(escapeCSV).join(",")
    ).join("\r\n");

    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8;" })
    );

    const link = document.createElement("a");
    link.href = url;
    link.download = "mumbai-express-quotations.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function printQuotation(item) {
    const amount = calculate(item);
    const esc = escapeHTML;

    const customCards = (item.rateCards || []).map(card => `
      <div class="section-title">${esc(card.title)}</div>
      <table>
        <thead>
          <tr>
            ${card.columns.map(column =>
              `<th>${esc(column)}</th>`
            ).join("")}
          </tr>
        </thead>
        <tbody>
          ${card.rows.map(row => `
            <tr>
              ${row.map(cell =>
                `<td>${esc(cell)}</td>`
              ).join("")}
            </tr>
          `).join("")}
        </tbody>
      </table>
    `).join("");

const html = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title>Quotation - ${esc(item.quotationNo)}</title>
        <style>
          * { box-sizing: border-box; }
          body {
            margin: 0;
            padding: 30px;
            font-family: Arial, sans-serif;
            font-size: 12px;
            color: #18252b;
            background: white;
          }
          .document {
            max-width: 850px;
            margin: auto;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #075e61;
            padding-bottom: 20px;
          }
          .brand {
            color: #075e61;
            font-size: 25px;
            font-weight: 900;
          }
          h1 {
            color: #075e61;
            margin: 0 0 8px;
            font-size: 27px;
          }
          .right { text-align: right; }
          .parties {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 25px;
            margin: 24px 0;
            line-height: 1.8;
          }
          .meta {
            padding: 15px 0;
            border-bottom: 1px solid #ddd;
            line-height: 1.8;
          }
          .section-title {
            background: #edf7f4;
            border-left: 4px solid #075e61;
            padding: 12px;
            margin: 25px 0 8px;
            color: #075e61;
            font-weight: bold;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 18px;
          }
          th {
            background: #075e61;
            color: white;
            padding: 12px;
          }
          td {
            padding: 12px;
            border-bottom: 1px solid #e4e9eb;
            text-align: center;
          }
          .charges td:first-child { text-align: left; }
          .charges td:last-child { text-align: right; }
          .total {
            font-weight: bold;
            background: #edf7f4;
            color: #075e61;
          }
          .remarks {
            white-space: pre-wrap;
            overflow-wrap: anywhere;
            line-height: 1.7;
          }
          .footer {
            margin-top: 35px;
            border-top: 1px solid #ddd;
            padding-top: 18px;
            color: #64748b;
            font-size: 11px;
          }
          @page { size: A4; margin: 15mm; }
          @media print {
            body {
              padding: 0;
              print-color-adjust: exact;
              -webkit-print-color-adjust: exact;
            }
            tr { break-inside: avoid; }
          }
        </style>
      </head>
      <body>
        <div class="document">
          <div class="header">
            <div>
              <div class="brand">MUMBAI EXPRESS</div>
              <p>Courier & Logistics</p>
            </div>
            <div class="right">
              <h1>QUOTATION</h1>
              <strong>#${esc(item.quotationNo)}</strong>
            </div>
          </div>

          <div class="parties">
            <div>
              <b>From:</b><br>
              <strong>Mumbai Express</strong><br>
              Courier & Logistics
            </div>
            <div class="right">
              <b>To:</b><br>
              <strong>${esc(item.customerName)}</strong><br>
              ${esc(item.customerPhone)}<br>
              ${esc(item.customerEmail)}
              ${item.gstin ? `<br>GSTIN: ${esc(item.gstin)}` : ""}
              ${item.customerAddress
                ? `<br>${esc(item.customerAddress)}`
                : ""}
            </div>
          </div>

          <div class="meta">
            <b>Date:</b> ${formatDate(item.date)}<br>
            <b>Valid Until:</b> ${formatDate(item.validUntil)}<br>
            <b>Subject:</b> ${item.rateCardPreview
              ? "Commercial rate proposal"
              : "Shipment rate quotation"}
          </div>

          ${item.rateCardPreview ? customCards : `
          <div class="section-title">SHIPMENT RATE CARD</div>

          <table>
            <thead>
              <tr>
                <th>Origin</th>
                <th>Destination</th>
                <th>Service</th>
                <th>Weight (kg)</th>
                <th>Base Rate/kg</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>${esc(item.origin)}</td>
                <td>${esc(item.destination)}</td>
                <td>${esc(item.serviceType)}</td>
                <td>${esc(item.weight)}</td>
                <td>${money(item.rate)}</td>
              </tr>
            </tbody>
          </table>

          <p>
            <b>Package:</b> ${esc(item.packageType)}
            &nbsp; | &nbsp;
            <b>Pieces:</b> ${esc(item.pieces)}
          </p>

          <div class="section-title">SERVICE CHARGES</div>

          <table class="charges">
            <thead>
              <tr><th>Description</th><th>Amount</th></tr>
            </thead>
            <tbody>
              <tr><td>Freight</td><td>${money(amount.freight)}</td></tr>
              <tr><td>Packing Charges</td><td>${money(item.packingCharge)}</td></tr>
              <tr><td>Other Charges</td><td>${money(item.otherCharge)}</td></tr>
              <tr><td>Subtotal</td><td>${money(amount.subtotal)}</td></tr>
              <tr><td>Discount</td><td>${money(item.discount)}</td></tr>
              <tr><td>Taxable Amount</td><td>${money(amount.taxable)}</td></tr>
              <tr><td>Tax (${esc(item.taxRate)}%)</td><td>${money(amount.tax)}</td></tr>
              <tr class="total">
                <td>GRAND TOTAL</td>
                <td>${money(amount.total)}</td>
              </tr>
            </tbody>
          </table>

          `}
          <div class="section-title">REMARKS</div>
          <div class="remarks">${esc(item.remarks || "â€”")}</div>

          <div class="footer">
            Thank you for choosing Mumbai Express.<br>
            This quotation is an estimate, not a tax invoice
            or payment receipt.
          </div>
        </div>
      </body>
      </html>
    `;

    const win = window.open("", "_blank");

    if (!win) {
      alert("Please allow pop-ups to print.");
      return;
    }

    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    win.print();
  }

  const stats = [
    {
      label: "Total Quotations",
      value: counts.All,
      icon: FileText,
      desc: "All commercial quotations",
      color: "purple",
      filter: "All"
    },
    {
      label: "Sent to Clients",
      value: counts.Sent,
      icon: Send,
      desc: "Marked as sent",
      color: "blue",
      filter: "Sent"
    },
    {
      label: "Accepted Deals",
      value: counts.Accepted,
      icon: CheckCircle2,
      desc: "Approved rate quotations",
      color: "green",
      filter: "Accepted"
    },
    {
      label: "Drafts",
      value: counts.Draft,
      icon: Clock3,
      desc: "In-progress quotations",
      color: "orange",
      filter: "Draft"
    }
  ];

  return (
    <div className="me-quote-page">

      <header className="mq-header">
        <div className="mq-header-left">
          <div className="mq-header-icon">
            <FileText size={24} />
          </div>

          <div>
            <div className="mq-title">
              <h2>Shipment Quotations</h2>
              <span className="mq-live">ACTIVE QUOTES</span>
            </div>
            <p>
              View, generate and manage client rate cards
              and freight proposals.
            </p>
          </div>
        </div>

        <button className="mq-primary" onClick={openNew}>
          <Plus size={18} />
          New Quotation
        </button>
      </header>

      {!showForm && (
        <>
          <div className="mq-stats">
            {stats.map(stat => {
              const Icon = stat.icon;

              return (
                <button
                  type="button"
                  key={stat.label}
                  className={`mq-stat ${stat.color} ${
                    statusFilter === stat.filter ? "selected" : ""
                  }`}
                  onClick={() => setStatusFilter(stat.filter)}
                >
                  <span className="mq-stat-label">{stat.label}</span>

                  <div className="mq-stat-body">
                    <div className="mq-stat-icon">
                      <Icon size={22} />
                    </div>
                    <div>
                      <strong>{stat.value}</strong>
                      <small>{stat.desc}</small>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {error && (
            <div className="mq-error" role="alert">
              {error}
              <button onClick={() => load(true)}>Retry</button>
            </div>
          )}

          <section className="mq-records">
            <div className="mq-toolbar">
              <div className="mq-tabs">
                {["All", "Sent", "Accepted", "Draft", "Rejected"]
                  .map(status => (
                    <button
                      key={status}
                      className={statusFilter === status ? "active" : ""}
                      onClick={() => setStatusFilter(status)}
                    >
                      {status}
                      <span>{counts[status]}</span>
                    </button>
                  ))}
              </div>

              <div className="mq-tools">
                <button
                  className="mq-secondary"
                  onClick={exportCSV}
                  disabled={!filtered.length || loading}
                >
                  <Download size={15} /> Export
                </button>

                <button
                  className="mq-secondary"
                  onClick={() => load(true)}
                  disabled={refreshing || loading}
                >
                  <RefreshCcw
                    size={15}
                    className={refreshing ? "mq-spin" : ""}
                  />
                  Refresh
                </button>

                <div className="mq-search">
                  <Search size={17} />
                  <input
                    type="search"
                    placeholder="Search quotations..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                </div>

                {(search || statusFilter !== "All") && (
                  <button
                    className="mq-secondary"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("All");
                    }}
                  >
                    <FilterX size={16} />
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="mq-table-wrap">
              <table className="mq-table">
                <thead>
                  <tr>
                    <th>QTN #</th>
                    <th>Recipient</th>
                    <th>Date</th>
                    <th>Valid Until</th>
                    <th>Rate Card</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="mq-empty">
                        Loading quotations...
                      </td>
                    </tr>
                  ) : filtered.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="mq-empty">
                        <FileText size={35} />
                        <h3>No quotations found</h3>
                        <p>Create a quotation or change your filters.</p>
                        <button className="mq-primary" onClick={openNew}>
                          <Plus size={16} /> New Quotation
                        </button>
                      </td>
                    </tr>
                  ) : filtered.map(item => (
                    <tr key={item.id}>
                      <td>
                        <strong className="mq-number">
                          {item.quotationNo}
                        </strong>
                      </td>

                      <td>
                        <strong>{item.customerName}</strong>
                        <small>
                          {item.customerEmail || item.customerPhone}
                        </small>
                      </td>

                      <td>{formatDate(item.date)}</td>
                      <td>{formatDate(item.validUntil)}</td>

                      <td>
                        <span className="mq-rate-badge">Shipment rate</span>
                        <small>{item.origin} â†’ {item.destination}</small>
                      </td>

                      <td className="mq-amount">
                        {money(calculate(item).total)}
                      </td>

                      <td>
                        <select
                          aria-label={`Status of ${item.quotationNo}`}
                          className={`mq-status ${String(item.status || "Draft").toLowerCase()}`}
                          value={item.status || "Draft"}
                          disabled={busyId !== null}
                          onChange={e => changeStatus(item, e.target.value)}
                        >
                          {statuses.map(status => (
                            <option key={status}>{status}</option>
                          ))}
                        </select>
                      </td>

                      <td>
                        <div className="mq-actions">
                          <button
                            title="Print / Save PDF"
                            aria-label="Print quotation"
                            onClick={() => printQuotation(item)}
                          >
                            <Printer size={16} />
                          </button>

                          <button
                            className="edit"
                            title="Edit quotation"
                            aria-label="Edit quotation"
                            disabled={busyId !== null}
                            onClick={() => openEdit(item)}
                          >
                            <Pencil size={16} />
                          </button>

                          <button
                            className="copy"
                            title="Duplicate quotation"
                            aria-label="Duplicate quotation"
                            onClick={() => duplicate(item)}
                          >
                            <Copy size={16} />
                          </button>

                          <button
                            className="danger"
                            title="Delete quotation"
                            aria-label="Delete quotation"
                            disabled={busyId !== null}
                            onClick={() => remove(item)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <footer className="mq-table-footer">
              <span>
                Showing {filtered.length} of {items.length} entries
              </span>
              <strong>
                Total: {money(filtered.reduce(
                  (sum, item) => sum + calculate(item).total, 0
                ))}
              </strong>
            </footer>
          </section>
        </>
      )}

      {showForm && (
        <form className="mq-editor" onSubmit={save}>
          <div className="mq-editor-main">

            <div className="mq-section">
              <div className="mq-section-head">
                <div>
                  <h3>
                    {editingId !== null
                      ? "Edit Quotation"
                      : "Create Quotation"}
                  </h3>
                  <p>Enter recipient and commercial details.</p>
                </div>

                <button
                  type="button"
                  className="mq-close"
                  onClick={closeForm}
                  disabled={saving}
                >
                  <X size={20} />
                </button>
              </div>

              <div className="mq-grid">
                <Field
                  label="Recipient Name"
                  name="customerName"
                  form={form}
                  update={update}
                  required
                />
                <Field
                  label="Email"
                  name="customerEmail"
                  type="email"
                  form={form}
                  update={update}
                />
                <Field
                  label="Phone"
                  name="customerPhone"
                  type="tel"
                  form={form}
                  update={update}
                  required
                />
                <Field
                  label="Origin"
                  name="origin"
                  form={form}
                  update={update}
                  required
                />
                <Field
                  label="Destination"
                  name="destination"
                  form={form}
                  update={update}
                  required
                />
                <Field
                  label="Service Type"
                  name="serviceType"
                  form={form}
                  update={update}
                  options={["Surface", "Air", "Express", "Standard"]}
                />
                <Field
                  label="Package Type"
                  name="packageType"
                  form={form}
                  update={update}
                  options={["Parcel", "Document", "Box", "Envelope"]}
                />
                <Field
                  label="Pieces"
                  name="pieces"
                  type="number"
                  min="1"
                  step="1"
                  form={form}
                  update={update}
                  required
                />
              </div>
            </div>

            <section className="mq-section">
              <div className="mq-rate-heading">
                <span>Rate Card</span>
                <h3>SHIPMENT RATE</h3>
              </div>

              <div className="mq-rate-table">
                <div className="mq-rate-columns">
                  <strong>Weight (kg)</strong>
                  <strong>Base Rate / kg</strong>
                  <strong>Freight Amount</strong>
                </div>

                <div className="mq-rate-values">
                  <input
                    aria-label="Weight in kilograms"
                    name="weight"
                    type="number"
                    min="0.001"
                    step="0.001"
                    value={form.weight}
                    onChange={update}
                    required
                  />

                  <input
                    aria-label="Base rate per kilogram"
                    name="rate"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.rate}
                    onChange={update}
                    required
                  />

                  <div className="mq-calculated">
                    {money(totals.freight)}
                  </div>
                </div>
              </div>
            </section>

            <section className="mq-section">
              <div className="mq-rate-heading">
                <span>Rate Card</span>
                <h3>SERVICE & HANDLING CHARGES</h3>
              </div>

              <div className="mq-grid">
                {[
                  ["Packing Charges", "packingCharge"],
                  ["Other Charges", "otherCharge"],
                  ["Discount", "discount"],
                  ["Tax (%)", "taxRate"]
                ].map(([label, name]) => (
                  <Field
                    key={name}
                    label={label}
                    name={name}
                    type="number"
                    min="0"
                    max={name === "taxRate" ? "100" : undefined}
                    step="0.01"
                    form={form}
                    update={update}
                  />
                ))}
              </div>
            </section>

            <QuotationRateCards
                key={editingId ?? "new"}
                form={form}
                items={items}
                setForm={setForm}
                onPrint={printQuotation}
              />

<section className="mq-section">
              <h3>Additional Remarks</h3>
              <textarea
                name="remarks"
                placeholder="Enter quotation terms or remarks..."
                value={form.remarks}
                onChange={update}
              />
            </section>
          </div>

          <aside className="mq-editor-side">
            <section className="mq-section mq-summary">
              <h3>Quotation Details</h3>

              <div className="mq-grid single">
                <Field
                  label="Quotation Date"
                  name="date"
                  type="date"
                  form={form}
                  update={update}
                  required
                />

                <Field
                  label="Valid Until"
                  name="validUntil"
                  type="date"
                  form={form}
                  update={update}
                />

                <Field
                  label="Status"
                  name="status"
                  form={form}
                  update={update}
                  options={statuses}
                />
              </div>

              <div className="mq-breakdown">
                <div>
                  <span>Freight</span>
                  <strong>{money(totals.freight)}</strong>
                </div>
                <div>
                  <span>Subtotal</span>
                  <strong>{money(totals.subtotal)}</strong>
                </div>
                <div>
                  <span>Discount</span>
                  <strong>{money(form.discount)}</strong>
                </div>
                <div>
                  <span>Taxable Amount</span>
                  <strong>{money(totals.taxable)}</strong>
                </div>
                <div>
                  <span>Tax</span>
                  <strong>{money(totals.tax)}</strong>
                </div>
              </div>

              <div className="mq-grand-total">
                <span>Grand Total</span>
                <strong>{money(totals.total)}</strong>
              </div>

              <button
                type="submit"
                className="mq-primary mq-wide"
                disabled={saving}
              >
                <Save size={17} />
                {saving
                  ? "Saving..."
                  : editingId !== null
                    ? "Update Quotation"
                    : "Save Quotation"}
              </button>

              <button
                type="button"
                className="mq-secondary mq-wide"
                onClick={closeForm}
                disabled={saving}
              >
                Cancel
              </button>
            </section>
          </aside>
        </form>
      )}
    </div>
  );
}
