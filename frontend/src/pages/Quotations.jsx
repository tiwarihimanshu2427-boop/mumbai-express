
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FileText,
  Plus,
  Search,
  Pencil,
  Trash2,
  Printer,
  X,
  Save,
  IndianRupee,
  CheckCircle2,
  Clock3,
  RefreshCcw
} from "lucide-react";

import {
  getQuotations,
  createQuotation,
  updateQuotation,
  deleteQuotation
} from "../utils/quotationStorage";

import "./quotations.css";

const today = () => {
  const d = new Date();
  const offset = d.getTimezoneOffset() * 60000;

  return new Date(d.getTime() - offset)
    .toISOString()
    .slice(0, 10);
};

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
  remarks: ""
});

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

function calculate(q) {
  const weight = Math.max(0, Number(q.weight) || 0);
  const rate = Math.max(0, Number(q.rate) || 0);
  const packing = Math.max(0, Number(q.packingCharge) || 0);
  const other = Math.max(0, Number(q.otherCharge) || 0);
  const discount = Math.max(0, Number(q.discount) || 0);

  const taxRate = Math.min(
    100,
    Math.max(0, Number(q.taxRate) || 0)
  );

  const freight = weight * rate;
  const subtotal = freight + packing + other;
  const taxable = Math.max(0, subtotal - discount);
  const tax = (taxable * taxRate) / 100;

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

export default function Quotations() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  const loadQuotations = useCallback(async (manual = false) => {
    if (manual) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const data = await getQuotations();

      setItems(Array.isArray(data) ? data : []);
      setError("");
    } catch (err) {
      console.error("LOAD QUOTATIONS ERROR:", err);
      setError(err.message || "Unable to load quotations");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadQuotations();
  }, [loadQuotations]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();

    return items.filter((item) => {
      const matchesSearch = [
        item.quotationNo,
        item.customerName,
        item.customerPhone,
        item.origin,
        item.destination
      ].some((value) =>
        String(value || "").toLowerCase().includes(q)
      );

      return (
        matchesSearch &&
        (statusFilter === "All" ||
          item.status === statusFilter)
      );
    });
  }, [items, search, statusFilter]);

  const totalValue = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + calculate(item).total,
        0
      ),
    [items]
  );

  const accepted = items.filter(
    (item) => item.status === "Accepted"
  ).length;

  const draft = items.filter(
    (item) => item.status === "Draft"
  ).length;

  const totals = calculate(form);

  function update(e) {
    const { name, value } = e.target;

    setForm((old) => ({
      ...old,
      [name]: value
    }));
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
      validUntil: String(item.validUntil || "").slice(0, 10),
      weight: String(item.weight ?? ""),
      pieces: String(item.pieces ?? 1),
      rate: String(item.rate ?? ""),
      packingCharge: String(item.packingCharge ?? 0),
      otherCharge: String(item.otherCharge ?? 0),
      discount: String(item.discount ?? 0),
      taxRate: String(item.taxRate ?? 0)
    });

    setShowForm(true);
  }

  function closeForm() {
    if (saving) return;

    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm());
  }

  async function save(e) {
    e.preventDefault();

    if (saving) return;

    if (!form.customerName.trim()) {
      alert("Enter customer name.");
      return;
    }

    if (!/^[0-9]{10}$/.test(form.customerPhone)) {
      alert("Enter a valid 10-digit mobile number.");
      return;
    }

    if (
      !form.origin.trim() ||
      !form.destination.trim()
    ) {
      alert("Enter origin and destination.");
      return;
    }

    if (
      !Number.isFinite(Number(form.weight)) ||
      Number(form.weight) <= 0 ||
      !Number.isInteger(Number(form.pieces)) ||
      Number(form.pieces) < 1 ||
      form.rate === "" ||
      !Number.isFinite(Number(form.rate)) ||
      Number(form.rate) < 0
    ) {
      alert("Enter valid shipment details.");
      return;
    }

    if (
      [
        "rate",
        "packingCharge",
        "otherCharge",
        "discount",
        "taxRate"
      ].some(
        (key) =>
          !Number.isFinite(Number(form[key])) ||
          Number(form[key]) < 0
      ) ||
      Number(form.taxRate) > 100
    ) {
      alert("Enter valid charges and tax rate.");
      return;
    }

    if (form.validUntil && form.validUntil < form.date) {
      alert(
        "Validity date cannot be before quotation date."
      );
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
      remarks: form.remarks.trim()
    };

    setSaving(true);

    try {
      if (editingId !== null) {
        const updated = await updateQuotation(
          editingId,
          payload
        );

        setItems((previous) =>
          previous.map((item) =>
            String(item.id) === String(editingId)
              ? updated
              : item
          )
        );
      } else {
        const created = await createQuotation(payload);

        setItems((previous) => [
          created,
          ...previous
        ]);
      }

      setError("");
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm());
    } catch (err) {
      console.error("SAVE QUOTATION ERROR:", err);

      alert(
        err.message || "Unable to save quotation."
      );
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(item, status) {
    if (busyId !== null) return;

    setBusyId(item.id);

    try {
      const updated = await updateQuotation(
        item.id,
        { status }
      );

      setItems((previous) =>
        previous.map((q) =>
          String(q.id) === String(item.id)
            ? updated
            : q
        )
      );

      setError("");
    } catch (err) {
      console.error("UPDATE STATUS ERROR:", err);

      alert(
        err.message || "Unable to update status."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function remove(item) {
    if (busyId !== null) return;

    const confirmed = window.confirm(
      `Delete quotation ${item.quotationNo}?`
    );

    if (!confirmed) return;

    setBusyId(item.id);

    try {
      await deleteQuotation(item.id);

      setItems((previous) =>
        previous.filter(
          (q) => String(q.id) !== String(item.id)
        )
      );

      setError("");
    } catch (err) {
      console.error("DELETE QUOTATION ERROR:", err);

      alert(
        err.message || "Unable to delete quotation."
      );
    } finally {
      setBusyId(null);
    }
  }

  function printQuotation(item) {
    const amount = calculate(item);

    const html = `
      <!doctype html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Quotation ${escapeHTML(item.quotationNo)}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            color: #193d35;
            padding: 35px;
          }

          header {
            display: flex;
            justify-content: space-between;
            border-bottom: 3px solid #087d69;
            padding-bottom: 20px;
          }

          h1 {
            color: #087d69;
            margin: 0;
          }

          h2 {
            margin-top: 35px;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 25px;
          }

          th, td {
            border: 1px solid #dce7e2;
            padding: 13px;
            text-align: left;
          }

          th {
            background: #edf8f3;
          }

          .total {
            font-size: 22px;
            color: #087d69;
            font-weight: bold;
          }

          footer {
            margin-top: 60px;
            border-top: 1px solid #ddd;
            padding-top: 15px;
            font-size: 12px;
          }

          @media print {
            button {
              display: none;
            }
          }
        </style>
      </head>

      <body>
        <header>
          <div>
            <h1>MUMBAI EXPRESS</h1>
            <p>Courier & Logistics</p>
          </div>

          <div>
            <h2>QUOTATION</h2>
            <p>${escapeHTML(item.quotationNo)}</p>
            <p>Date: ${escapeHTML(item.date)}</p>
            <p>
              Valid Until:
              ${escapeHTML(
                item.validUntil || "Not specified"
              )}
            </p>
          </div>
        </header>

        <h2>Customer Details</h2>

        <p>
          <b>Name:</b>
          ${escapeHTML(item.customerName)}
        </p>

        <p>
          <b>Mobile:</b>
          ${escapeHTML(item.customerPhone)}
        </p>

        <p>
          <b>Email:</b>
          ${escapeHTML(item.customerEmail || "—")}
        </p>

        <h2>Shipment Details</h2>

        <p>
          <b>From:</b>
          ${escapeHTML(item.origin)}
          &nbsp;&nbsp;
          <b>To:</b>
          ${escapeHTML(item.destination)}
        </p>

        <p>
          <b>Service:</b>
          ${escapeHTML(item.serviceType)}
          &nbsp;&nbsp;
          <b>Package:</b>
          ${escapeHTML(item.packageType)}
        </p>

        <p>
          <b>Weight:</b>
          ${escapeHTML(item.weight)} kg
          &nbsp;&nbsp;
          <b>Pieces:</b>
          ${escapeHTML(item.pieces)}
        </p>

        <table>
          <tr>
            <th>Description</th>
            <th>Amount</th>
          </tr>

          <tr>
            <td>Freight Charges</td>
            <td>${money(amount.freight)}</td>
          </tr>

          <tr>
            <td>Packing Charges</td>
            <td>${money(item.packingCharge)}</td>
          </tr>

          <tr>
            <td>Other Charges</td>
            <td>${money(item.otherCharge)}</td>
          </tr>

          <tr>
            <td>Discount</td>
            <td>-${money(item.discount)}</td>
          </tr>

          <tr>
            <td>Tax (${escapeHTML(item.taxRate)}%)</td>
            <td>${money(amount.tax)}</td>
          </tr>

          <tr>
            <td><b>Grand Total</b></td>
            <td class="total">
              ${money(amount.total)}
            </td>
          </tr>
        </table>

        <h2>Remarks</h2>

        <p>
          ${escapeHTML(
            item.remarks || "No additional remarks."
          )}
        </p>

        <footer>
          <p>
            Thank you for choosing Mumbai Express.
          </p>
          <p>
            This quotation is not a payment receipt
            or tax invoice.
          </p>
        </footer>
      </body>
      </html>
    `;

    const win = window.open("", "_blank");

    if (!win) {
      alert(
        "Please allow pop-ups to print quotation."
      );
      return;
    }

    win.document.open();
    win.document.write(html);
    win.document.close();

    win.focus();
    win.print();
  }

  return (
    <div className="me-quote-page">
      <div className="me-quote-heading">
        <div>
          <h2>Quotations Management</h2>
          <p>
            Create and manage customer shipping quotations
          </p>
        </div>

        <button
          type="button"
          className="me-quote-primary"
          onClick={openNew}
        >
          <Plus size={18} />
          Create Quotation
        </button>
      </div>

      <div className="me-quote-stats">
        <div>
          <FileText size={23} />
          <span>Total Quotations</span>
          <strong>{items.length}</strong>
        </div>

        <div>
          <Clock3 size={23} />
          <span>Draft Quotations</span>
          <strong>{draft}</strong>
        </div>

        <div>
          <CheckCircle2 size={23} />
          <span>Accepted</span>
          <strong>{accepted}</strong>
        </div>

        <div>
          <IndianRupee size={23} />
          <span>Total Quoted Value</span>
          <strong>{money(totalValue)}</strong>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: 15,
            marginBottom: 18,
            borderRadius: 10,
            background: "#fff1f0",
            color: "#b42318"
          }}
        >
          <strong>Quotation API Error</strong>
          <p>{error}</p>

          <button
            type="button"
            onClick={() => loadQuotations(true)}
          >
            Retry
          </button>
        </div>
      )}

      <div className="me-quote-card">
        <div className="me-quote-toolbar">
          <div>
            <h3>All Quotations</h3>
            <p>
              {loading
                ? "Loading quotations..."
                : `${filtered.length} records found`}
            </p>
          </div>

          <div className="me-quote-filters">
            <div className="me-quote-search">
              <Search size={17} />

              <input
                placeholder="Search quotation or customer..."
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value)
              }
            >
              <option>All</option>
              <option>Draft</option>
              <option>Sent</option>
              <option>Accepted</option>
              <option>Rejected</option>
            </select>

            <button
              type="button"
              onClick={() => loadQuotations(true)}
              disabled={loading || refreshing}
              title="Refresh quotations"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "10px 14px",
                borderRadius: 9,
                border: "1px solid #dce7e2",
                background: "#fff",
                cursor: "pointer"
              }}
            >
              <RefreshCcw size={17} />
              Refresh
            </button>
          </div>
        </div>

        <div className="me-quote-table-wrap">
          <table className="me-quote-table">
            <thead>
              <tr>
                <th>Quotation No.</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Route</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.quotationNo}</strong>
                  </td>

                  <td>{item.date}</td>

                  <td>
                    {item.customerName}
                    <small>{item.customerPhone}</small>
                  </td>

                  <td>
                    {item.origin} → {item.destination}
                  </td>

                  <td className="me-quote-amount">
                    {money(calculate(item).total)}
                  </td>

                  <td>
                    <select
                      className="me-quote-status"
                      value={item.status}
                      disabled={busyId !== null}
                      onChange={(e) =>
                        changeStatus(
                          item,
                          e.target.value
                        )
                      }
                    >
                      <option>Draft</option>
                      <option>Sent</option>
                      <option>Accepted</option>
                      <option>Rejected</option>
                    </select>
                  </td>

                  <td>
                    <div className="me-quote-actions">
                      <button
                        type="button"
                        title="Edit"
                        disabled={busyId !== null}
                        onClick={() => openEdit(item)}
                      >
                        <Pencil size={16} />
                      </button>

                      <button
                        type="button"
                        title="Print / Save PDF"
                        onClick={() =>
                          printQuotation(item)
                        }
                      >
                        <Printer size={16} />
                      </button>

                      <button
                        type="button"
                        className="danger"
                        title="Delete"
                        disabled={busyId !== null}
                        onClick={() => remove(item)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {loading && (
                <tr>
                  <td
                    colSpan={7}
                    className="me-quote-empty"
                  >
                    Loading quotations...
                  </td>
                </tr>
              )}

              {!loading && filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="me-quote-empty"
                  >
                    <FileText size={38} />

                    <p>
                      {error
                        ? "Unable to load quotations."
                        : "No quotations found"}
                    </p>

                    {!error && (
                      <button
                        type="button"
                        onClick={openNew}
                      >
                        Create First Quotation
                      </button>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="me-quote-overlay">
          <div
            className="me-quote-modal"
            role="dialog"
            aria-modal="true"
            aria-label={
              editingId !== null
                ? "Edit Quotation"
                : "Create Quotation"
            }
          >
            <div className="me-quote-modal-head">
              <div>
                <h3>
                  {editingId !== null
                    ? "Edit Quotation"
                    : "Create Quotation"}
                </h3>

                <p>
                  Customer and shipment quotation details
                </p>
              </div>

              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={save}>
              <div className="me-quote-form-grid">
                <label>
                  Quotation Date *
                  <input
                    type="date"
                    name="date"
                    value={form.date}
                    onChange={update}
                    required
                  />
                </label>

                <label>
                  Valid Until
                  <input
                    type="date"
                    name="validUntil"
                    value={form.validUntil}
                    min={form.date}
                    onChange={update}
                  />
                </label>

                <label>
                  Customer Name *
                  <input
                    name="customerName"
                    value={form.customerName}
                    onChange={update}
                    required
                  />
                </label>

                <label>
                  Mobile Number *
                  <input
                    type="tel"
                    name="customerPhone"
                    value={form.customerPhone}
                    onChange={update}
                    maxLength={10}
                    pattern="[0-9]{10}"
                    required
                  />
                </label>

                <label className="full">
                  Customer Email
                  <input
                    type="email"
                    name="customerEmail"
                    value={form.customerEmail}
                    onChange={update}
                  />
                </label>

                <label>
                  Origin *
                  <input
                    name="origin"
                    value={form.origin}
                    onChange={update}
                    required
                  />
                </label>

                <label>
                  Destination *
                  <input
                    name="destination"
                    value={form.destination}
                    onChange={update}
                    required
                  />
                </label>

                <label>
                  Service Type
                  <select
                    name="serviceType"
                    value={form.serviceType}
                    onChange={update}
                  >
                    <option>Surface</option>
                    <option>Air</option>
                    <option>Express</option>
                    <option>Same Day</option>
                  </select>
                </label>

                <label>
                  Package Type
                  <select
                    name="packageType"
                    value={form.packageType}
                    onChange={update}
                  >
                    <option>Parcel</option>
                    <option>Document</option>
                    <option>Box</option>
                  </select>
                </label>

                <label>
                  Weight (kg) *
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    name="weight"
                    value={form.weight}
                    onChange={update}
                    required
                  />
                </label>

                <label>
                  Pieces *
                  <input
                    type="number"
                    min="1"
                    step="1"
                    name="pieces"
                    value={form.pieces}
                    onChange={update}
                    required
                  />
                </label>

                <label>
                  Rate Per Kg (₹) *
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    name="rate"
                    value={form.rate}
                    onChange={update}
                    required
                  />
                </label>

                <label>
                  Packing Charges (₹)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    name="packingCharge"
                    value={form.packingCharge}
                    onChange={update}
                  />
                </label>

                <label>
                  Other Charges (₹)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    name="otherCharge"
                    value={form.otherCharge}
                    onChange={update}
                  />
                </label>

                <label>
                  Discount (₹)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    name="discount"
                    value={form.discount}
                    onChange={update}
                  />
                </label>

                <label>
                  Tax Rate (%)
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    name="taxRate"
                    value={form.taxRate}
                    onChange={update}
                  />
                </label>

                <label className="full">
                  Remarks
                  <textarea
                    name="remarks"
                    rows={3}
                    value={form.remarks}
                    onChange={update}
                  />
                </label>
              </div>

              <div className="me-quote-total-box">
                <span>Quotation Grand Total</span>
                <strong>
                  {money(totals.total)}
                </strong>
              </div>

              <div className="me-quote-modal-actions">
                <button
                  type="button"
                  className="me-quote-cancel"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="me-quote-primary"
                  disabled={saving}
                >
                  <Save size={17} />

                  {saving
                    ? "Saving..."
                    : editingId !== null
                      ? "Update Quotation"
                      : "Save Quotation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
