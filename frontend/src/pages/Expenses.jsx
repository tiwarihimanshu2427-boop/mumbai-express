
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
  RefreshCw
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

      setExpenses(Array.isArray(data) ? data : []);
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

  function update(event) {
    const { name, value } = event.target;

    setForm((prev) => ({
      ...prev,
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
      date: expense.date || localDate(),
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

    if (!Number.isFinite(amount) || amount <= 0) {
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
    } catch (err) {
      console.error("SAVE EXPENSE ERROR:", err);

      alert(err.message || "Unable to save expense.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(expense) {
    if (
      !window.confirm(`Delete expense "${expense.title}"?`)
    ) {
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
        expense.paymentMode
      ].some((value) =>
        String(value || "").toLowerCase().includes(q)
      );

      const matchesCategory =
        categoryFilter === "All" ||
        expense.category === categoryFilter;

      const matchesMonth =
        !monthFilter ||
        String(expense.date || "").startsWith(monthFilter);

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
      String(expense.date || "").startsWith(currentMonth)
    )
    .reduce(
      (sum, expense) => sum + Number(expense.amount || 0),
      0
    );

  const todayAmount = expenses
    .filter((expense) => expense.date === today)
    .reduce(
      (sum, expense) => sum + Number(expense.amount || 0),
      0
    );

  const filteredAmount = filtered.reduce(
    (sum, expense) => sum + Number(expense.amount || 0),
    0
  );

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
      expense.date,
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
      <div className="me-exp-heading">
        <div>
          <h2>Expense Management</h2>
          <p>Track and manage Mumbai Express business expenses</p>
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

      <div className="me-exp-stats">
        <div className="me-exp-stat">
          <div className="me-exp-stat-icon">
            <Wallet size={22} />
          </div>
          <span>Total Expenses</span>
          <strong>{money(totalAmount)}</strong>
          <small>All-time expenses</small>
        </div>

        <div className="me-exp-stat">
          <div className="me-exp-stat-icon">
            <CalendarDays size={22} />
          </div>
          <span>This Month</span>
          <strong>{money(monthlyAmount)}</strong>
          <small>Current month expenses</small>
        </div>

        <div className="me-exp-stat">
          <div className="me-exp-stat-icon">
            <ReceiptText size={22} />
          </div>
          <span>Today's Expenses</span>
          <strong>{money(todayAmount)}</strong>
          <small>Expenses recorded today</small>
        </div>

        <div className="me-exp-stat">
          <div className="me-exp-stat-icon">
            <Search size={22} />
          </div>
          <span>Filtered Total</span>
          <strong>{money(filteredAmount)}</strong>
          <small>{filtered.length} matching records</small>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: 14,
            marginBottom: 16,
            background: "#fff3f0",
            color: "#b42318",
            borderRadius: 10
          }}
        >
          {error}

          <button
            type="button"
            onClick={() => loadExpenses(true)}
            style={{ marginLeft: 12 }}
          >
            Retry
          </button>
        </div>
      )}

      <div className="me-exp-card">
        <div className="me-exp-toolbar">
          <div>
            <h3>Expense Records</h3>
            <p>
              {loading
                ? "Loading expenses..."
                : `${filtered.length} records found`}
            </p>
          </div>

          <div className="me-exp-filters">
            <div className="me-exp-search">
              <Search size={17} />

              <input
                placeholder="Search expenses..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value)
              }
            >
              <option value="All">All Categories</option>

              {categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>

            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              aria-label="Filter by month"
            />

            <button
              type="button"
              className="me-exp-outline"
              onClick={() => loadExpenses(true)}
              disabled={refreshing}
              title="Refresh expenses"
            >
              <RefreshCw size={17} />
            </button>

            <button
              type="button"
              className="me-exp-outline"
              onClick={exportCSV}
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
                    <strong>{expense.expenseId}</strong>
                  </td>

                  <td>{expense.date}</td>

                  <td>
                    <strong>{expense.title}</strong>
                    <small>{expense.reference || "—"}</small>
                  </td>

                  <td>
                    <span className="me-exp-category">
                      {expense.category}
                    </span>
                  </td>

                  <td>{expense.paymentMode}</td>

                  <td className="me-exp-amount">
                    {money(expense.amount)}
                  </td>

                  <td>
                    <div className="me-exp-row-actions">
                      <button
                        type="button"
                        title="Edit"
                        onClick={() => openEdit(expense)}
                      >
                        <Pencil size={16} />
                      </button>

                      <button
                        type="button"
                        title="Delete"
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
                      <ReceiptText size={40} />
                      <h3>No expenses found</h3>
                      <p>Add an expense or adjust your filters.</p>

                      <button type="button" onClick={openNew}>
                        Add First Expense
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
      </div>

      {showForm && (
        <div
          className="me-exp-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeForm();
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
                <h3>
                  {editingId !== null
                    ? "Edit Expense"
                    : "Add New Expense"}
                </h3>
                <p>Enter expense information</p>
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
                      <option key={category}>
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
                      <option key={mode}>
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
                    placeholder="Optional reference number"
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
