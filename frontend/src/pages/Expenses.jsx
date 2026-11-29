
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Wallet,
  Plus,
  Search,
  Download,
  Pencil,
  Trash2,
  X,
  Save,
  CalendarDays,
  ReceiptText,
  RefreshCw,
  TrendingUp,
  ArrowUpRight,
  FilterX
} from "lucide-react";

import {
  fetchExpenses,
  createExpenseAPI,
  updateExpenseAPI,
  deleteExpenseAPI
} from "../services/expenseApi";

import "./expenses.css";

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

function localDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function initialForm() {
  return {
    date: localDate(),
    category: "Fuel",
    title: "",
    amount: "",
    paymentMode: "Cash",
    reference: "",
    remarks: ""
  };
}

function money(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function dateOnly(value) {
  return String(value || "").slice(0, 10);
}

function formatDate(value) {
  const date = dateOnly(value);

  if (!date) return "—";

  const parts = date.split("-");

  if (parts.length !== 3) return date;

  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function normalizeExpenseResponse(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.expenses)) return data.expenses;
  return [];
}

export default function Expenses() {
  const [expenses, setExpenses] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [monthFilter, setMonthFilter] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");

  const loadExpenses = useCallback(async (manual = false) => {
    if (manual) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const data = await fetchExpenses();

      setExpenses(normalizeExpenseResponse(data));
      setError("");
    } catch (err) {
      console.error("LOAD EXPENSES ERROR:", err);
      setError(err.message || "Unable to load expenses");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  useEffect(() => {
    if (!showForm) return;

    function onEscape(event) {
      if (event.key === "Escape" && !saving) {
        setShowForm(false);
        setEditingId(null);
        setForm(initialForm());
      }
    }

    window.addEventListener("keydown", onEscape);

    return () => {
      window.removeEventListener("keydown", onEscape);
    };
  }, [showForm, saving]);

  function update(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value
    }));
  }

  function openNew() {
    setEditingId(null);
    setForm(initialForm());
    setShowForm(true);
  }

  function openEdit(expense) {
    setEditingId(expense.id);

    setForm({
      date: dateOnly(expense.date) || localDate(),
      category: expense.category || "Fuel",
      title: expense.title || "",
      amount: String(expense.amount ?? ""),
      paymentMode: expense.paymentMode || "Cash",
      reference: expense.reference || "",
      remarks: expense.remarks || ""
    });

    setShowForm(true);
  }

  function closeForm() {
    if (saving) return;

    setShowForm(false);
    setEditingId(null);
    setForm(initialForm());
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (saving) return;

    const amount = Number(form.amount);

    if (!form.title.trim()) {
      alert("Enter expense title.");
      return;
    }

    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 9999999999.99
    ) {
      alert("Enter a valid expense amount.");
      return;
    }

    const data = {
      ...form,
      title: form.title.trim(),
      reference: form.reference.trim(),
      remarks: form.remarks.trim(),
      amount
    };

    setSaving(true);

    try {
      if (editingId !== null) {
        const updated = await updateExpenseAPI(editingId, data);

        setExpenses((previous) =>
          previous.map((expense) =>
            String(expense.id) === String(editingId)
              ? updated
              : expense
          )
        );
      } else {
        const created = await createExpenseAPI(data);

        setExpenses((previous) => [created, ...previous]);
      }

      setError("");
      setShowForm(false);
      setEditingId(null);
      setForm(initialForm());

      // Reload to keep totals and records synced with backend.
      await loadExpenses(true);
    } catch (err) {
      console.error("SAVE EXPENSE ERROR:", err);
      alert(err.message || "Unable to save expense.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(expense) {
    if (!window.confirm(`Delete expense "${expense.title}"?`)) {
      return;
    }

    setDeletingId(expense.id);

    try {
      await deleteExpenseAPI(expense.id);

      setExpenses((previous) =>
        previous.filter(
          (item) => String(item.id) !== String(expense.id)
        )
      );

      setError("");
    } catch (err) {
      console.error("DELETE EXPENSE ERROR:", err);
      alert(err.message || "Unable to delete expense.");
    } finally {
      setDeletingId(null);
    }
  }

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();

    return expenses.filter((expense) => {
      const matchesSearch = [
        expense.expenseId,
        expense.title,
        expense.category,
        expense.reference,
        expense.paymentMode,
        expense.remarks
      ].some((value) =>
        String(value || "").toLowerCase().includes(q)
      );

      const matchesCategory =
        categoryFilter === "All" ||
        expense.category === categoryFilter;

      const matchesMonth =
        !monthFilter ||
        dateOnly(expense.date).startsWith(monthFilter);

      return matchesSearch && matchesCategory && matchesMonth;
    });
  }, [expenses, search, categoryFilter, monthFilter]);

  const today = localDate();
  const currentMonth = today.slice(0, 7);

  const totalAmount = expenses.reduce(
    (sum, expense) => sum + Number(expense.amount || 0),
    0
  );

  const monthlyAmount = expenses
    .filter((expense) =>
      dateOnly(expense.date).startsWith(currentMonth)
    )
    .reduce(
      (sum, expense) => sum + Number(expense.amount || 0),
      0
    );

  const todayAmount = expenses
    .filter((expense) => dateOnly(expense.date) === today)
    .reduce(
      (sum, expense) => sum + Number(expense.amount || 0),
      0
    );

  const filteredAmount = filtered.reduce(
    (sum, expense) => sum + Number(expense.amount || 0),
    0
  );

  const hasFilters =
    search.trim() !== "" ||
    categoryFilter !== "All" ||
    monthFilter !== "";

  function clearFilters() {
    setSearch("");
    setCategoryFilter("All");
    setMonthFilter("");
  }

  function exportCSV() {
    if (filtered.length === 0) {
      alert("No expenses to export.");
      return;
    }

    const headers = [
      "Expense ID",
      "Date",
      "Title",
      "Category",
      "Amount",
      "Payment Mode",
      "Reference",
      "Remarks"
    ];

    const rows = filtered.map((expense) => [
      expense.expenseId,
      dateOnly(expense.date),
      expense.title,
      expense.category,
      expense.amount,
      expense.paymentMode,
      expense.reference,
      expense.remarks
    ]);

    const escapeCSV = (value) => {
      let text = String(value ?? "");

      if (/^\s*[=+\-@]/.test(text)) {
        text = "'" + text;
      }

      return `"${text.replace(/"/g, '""')}"`;
    };

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCSV).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "mumbai-express-expenses.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="me-exp-page">
      {/* HEADER */}

      <div className="me-exp-heading">
        <div>
          <div className="me-exp-eyebrow">
            WORKSPACE / FINANCIAL MANAGEMENT
          </div>

          <h2>Expense Management</h2>

          <p>
            Track and manage Mumbai Express business expenses
          </p>
        </div>

        <button
          type="button"
          className="me-exp-primary"
          onClick={openNew}
        >
          <Plus size={18} />
          Add Expense
        </button>
      </div>

      {/* PREMIUM HERO */}

      <div className="me-exp-hero">
        <div>
          <span>EXPENSE CONTROL CENTER</span>

          <h3>
            Every expense. Complete financial clarity.
          </h3>

          <p>
            Monitor operational costs, organize payments and
            maintain accurate expense records.
          </p>
        </div>

        <div className="me-exp-hero-icon">
          <Wallet size={32} />
        </div>
      </div>

      {/* KPI CARDS */}

      <div className="me-exp-stats">
        <div className="me-exp-stat">
          <div className="me-exp-stat-top">
            <span>Total Expenses</span>

            <div className="me-exp-stat-icon">
              <Wallet size={21} />
            </div>
          </div>

          <strong>{money(totalAmount)}</strong>
          <small>All-time business expenses</small>
        </div>

        <div className="me-exp-stat">
          <div className="me-exp-stat-top">
            <span>This Month</span>

            <div className="me-exp-stat-icon">
              <CalendarDays size={21} />
            </div>
          </div>

          <strong>{money(monthlyAmount)}</strong>
          <small>Current month expenses</small>
        </div>

        <div className="me-exp-stat">
          <div className="me-exp-stat-top">
            <span>Today's Expenses</span>

            <div className="me-exp-stat-icon">
              <ReceiptText size={21} />
            </div>
          </div>

          <strong>{money(todayAmount)}</strong>
          <small>Expenses recorded today</small>
        </div>

        <div className="me-exp-stat">
          <div className="me-exp-stat-top">
            <span>Filtered Total</span>

            <div className="me-exp-stat-icon">
              <TrendingUp size={21} />
            </div>
          </div>

          <strong>{money(filteredAmount)}</strong>
          <small>{filtered.length} matching records</small>
        </div>
      </div>

      {/* ERROR */}

      {error && (
        <div className="me-exp-error" role="alert">
          <span>{error}</span>

          <button
            type="button"
            onClick={() => loadExpenses(true)}
            disabled={refreshing}
          >
            Retry
          </button>
        </div>
      )}

      {/* EXPENSE RECORDS */}

      <div className="me-exp-card">
        <div className="me-exp-toolbar">
          <div>
            <div className="me-exp-section-label">
              FINANCIAL RECORDS
            </div>

            <h3>Expense Records</h3>

            <p>
              {loading
                ? "Loading expenses..."
                : `${filtered.length} of ${expenses.length} records`}
            </p>
          </div>

          <div className="me-exp-filters">
            <div className="me-exp-search">
              <Search size={17} />

              <input
                type="search"
                placeholder="Search expenses..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search expenses"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value)
              }
              aria-label="Filter by category"
            >
              <option value="All">All Categories</option>

              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              aria-label="Filter by month"
            />

            {hasFilters && (
              <button
                type="button"
                className="me-exp-outline me-exp-icon-btn"
                title="Clear filters"
                aria-label="Clear filters"
                onClick={clearFilters}
              >
                <FilterX size={17} />
              </button>
            )}

            <button
              type="button"
              className="me-exp-outline me-exp-icon-btn"
              onClick={() => loadExpenses(true)}
              disabled={refreshing}
              title="Refresh expenses"
              aria-label="Refresh expenses"
            >
              <RefreshCw
                size={17}
                className={refreshing ? "me-exp-spin" : ""}
              />
            </button>

            <button
              type="button"
              className="me-exp-outline"
              onClick={exportCSV}
              disabled={filtered.length === 0}
            >
              <Download size={17} />
              Export CSV
            </button>
          </div>
        </div>

        <div className="me-exp-table-wrap">
          <table className="me-exp-table">
            <thead>
              <tr>
                <th>Expense ID</th>
                <th>Date</th>
                <th>Expense Details</th>
                <th>Category</th>
                <th>Payment Mode</th>
                <th>Amount</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map((expense) => (
                <tr key={expense.id}>
                  <td>
                    <strong>
                      {expense.expenseId || `#${expense.id}`}
                    </strong>
                  </td>

                  <td>{formatDate(expense.date)}</td>

                  <td>
                    <strong>{expense.title}</strong>

                    <small>
                      {expense.reference || "No reference"}
                    </small>
                  </td>

                  <td>
                    <span className="me-exp-category">
                      {expense.category}
                    </span>
                  </td>

                  <td>
                    <span className="me-exp-payment">
                      {expense.paymentMode || "—"}
                    </span>
                  </td>

                  <td className="me-exp-amount">
                    {money(expense.amount)}
                  </td>

                  <td>
                    <div className="me-exp-row-actions">
                      <button
                        type="button"
                        title="Edit expense"
                        aria-label={`Edit ${expense.title}`}
                        onClick={() => openEdit(expense)}
                      >
                        <Pencil size={16} />
                      </button>

                      <button
                        type="button"
                        title="Delete expense"
                        aria-label={`Delete ${expense.title}`}
                        className="danger"
                        disabled={deletingId !== null}
                        onClick={() => handleDelete(expense)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="me-exp-empty">
                      <ReceiptText size={42} />

                      <h3>No expenses found</h3>

                      <p>
                        {hasFilters
                          ? "No records match your filters."
                          : "Start by adding your first expense."}
                      </p>

                      <button
                        type="button"
                        onClick={hasFilters ? clearFilters : openNew}
                      >
                        {hasFilters
                          ? "Clear Filters"
                          : "Add First Expense"}

                        <ArrowUpRight size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              )}

              {loading && (
                <tr>
                  <td colSpan={7}>
                    <div className="me-exp-empty">
                      Loading expense records...
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="me-exp-table-footer">
          <span>
            Showing {filtered.length} expense records
          </span>

          <strong>
            Total: {money(filteredAmount)}
          </strong>
        </div>
      </div>

      {/* ADD / EDIT MODAL */}

      {showForm && (
        <div
          className="me-exp-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              closeForm();
            }
          }}
        >
          <div
            className="me-exp-modal"
            role="dialog"
            aria-modal="true"
            aria-label={
              editingId !== null
                ? "Edit Expense"
                : "Add Expense"
            }
          >
            <div className="me-exp-modal-heading">
              <div>
                <div className="me-exp-section-label">
                  EXPENSE MANAGEMENT
                </div>

                <h3>
                  {editingId !== null
                    ? "Edit Expense"
                    : "Add New Expense"}
                </h3>

                <p>
                  Enter and manage expense information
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

            <form onSubmit={handleSubmit}>
              <div className="me-exp-form-grid">
                <label>
                  Expense Date *

                  <input
                    type="date"
                    name="date"
                    value={form.date}
                    onChange={update}
                    required
                  />
                </label>

                <label>
                  Category *

                  <select
                    name="category"
                    value={form.category}
                    onChange={update}
                    required
                  >
                    {categories.map((category) => (
                      <option
                        key={category}
                        value={category}
                      >
                        {category}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="full">
                  Expense Title *

                  <input
                    name="title"
                    value={form.title}
                    onChange={update}
                    placeholder="e.g. Delivery vehicle fuel"
                    maxLength={200}
                    required
                  />
                </label>

                <label>
                  Amount (₹) *

                  <input
                    type="number"
                    name="amount"
                    min="0.01"
                    max="9999999999.99"
                    step="0.01"
                    value={form.amount}
                    onChange={update}
                    placeholder="0.00"
                    required
                  />
                </label>

                <label>
                  Payment Mode *

                  <select
                    name="paymentMode"
                    value={form.paymentMode}
                    onChange={update}
                    required
                  >
                    {paymentModes.map((mode) => (
                      <option key={mode} value={mode}>
                        {mode}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="full">
                  Reference / Transaction ID

                  <input
                    name="reference"
                    value={form.reference}
                    onChange={update}
                    placeholder="Optional transaction reference"
                    maxLength={200}
                  />
                </label>

                <label className="full">
                  Remarks

                  <textarea
                    name="remarks"
                    rows={3}
                    value={form.remarks}
                    onChange={update}
                    placeholder="Additional expense details"
                    maxLength={5000}
                  />
                </label>
              </div>

              <div className="me-exp-modal-actions">
                <button
                  type="button"
                  className="me-exp-outline"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="me-exp-primary"
                  disabled={saving}
                >
                  <Save size={17} />

                  {saving
                    ? "Saving..."
                    : editingId !== null
                    ? "Update Expense"
                    : "Save Expense"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
