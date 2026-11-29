
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Landmark, Plus, Search, Pencil, Trash2, Wallet,
  IndianRupee, Users, Download, X, Save,
  ArrowDownLeft, ArrowUpRight, History,
  RefreshCw, Printer, FileText
} from "lucide-react";

import {
  getAccounts,
  createAccount,
  updateAccount,
  deleteAccount,
  addTransaction,
  deleteTransaction,
  getAccountBalance
} from "../utils/accountStorage";

import "./accounts.css";

const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString().slice(0, 10);
};

const emptyAccount = () => ({
  customerName: "",
  phone: "",
  email: "",
  address: "",
  openingBalance: "0",
  remarks: ""
});

const emptyTransaction = () => ({
  date: today(),
  type: "Credit",
  amount: "",
  paymentMode: "Cash",
  reference: "",
  remarks: ""
});

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

const balanceOf = (account) =>
  Number(getAccountBalance(account) || 0);

function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]
  );
}

function downloadCSV(filename, headers, rows) {
  const cell = (value) => {
    let text = String(value ?? "");
    if (/^\s*[=+\-@]/.test(text)) text = "'" + text;
    return `"${text.replace(/"/g, '""')}"`;
  };

  const csv = [headers, ...rows]
    .map((row) => row.map(cell).join(","))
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

function printDocument({
  title,
  account,
  transactions = [],
  balance = 0,
  receipt = null
}) {
  const win = window.open("", "_blank");

  if (!win) {
    alert("Please allow pop-ups to print.");
    return;
  }

  const rows = transactions.map((t) => `
    <tr>
      <td>${escapeHTML(t.date)}</td>
      <td>${escapeHTML(t.type)}</td>
      <td>${escapeHTML(t.paymentMode)}</td>
      <td>${escapeHTML(t.reference || "—")}</td>
      <td>${escapeHTML(money(t.amount))}</td>
    </tr>
  `).join("");

  const content = receipt ? `
    <h2>Payment Receipt</h2>
    <p><b>Transaction ID:</b> ${escapeHTML(receipt.id)}</p>
    <p><b>Date:</b> ${escapeHTML(receipt.date)}</p>
    <p><b>Payment Mode:</b> ${escapeHTML(receipt.paymentMode)}</p>
    <p><b>Reference:</b> ${escapeHTML(receipt.reference || "—")}</p>
    <div class="total">
      <span>Amount Received</span>
      <strong>${escapeHTML(money(receipt.amount))}</strong>
    </div>
    <p><b>Remarks:</b> ${escapeHTML(receipt.remarks || "—")}</p>
  ` : `
    <h2>${escapeHTML(title)}</h2>
    <p><b>Opening Balance:</b>
      ${escapeHTML(money(account.openingBalance))}
    </p>
    <p><b>Total Transactions:</b> ${transactions.length}</p>
    <table>
      <thead>
        <tr>
          <th>Date</th>
          <th>Type</th>
          <th>Payment Mode</th>
          <th>Reference</th>
          <th>Amount</th>
        </tr>
      </thead>
      <tbody>
        ${rows || '<tr><td colspan="5">No transactions</td></tr>'}
      </tbody>
    </table>
    <div class="total">
      <span>Current Balance</span>
      <strong>${escapeHTML(money(balance))}</strong>
    </div>
    <p class="note">
      Positive balance indicates dues;
      negative balance indicates advance.
    </p>
  `;

  win.document.write(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>${escapeHTML(title)}</title>
      <style>
        * { box-sizing: border-box; }
        body {
          margin: 0;
          padding: 30px;
          color: #252039;
          font-family: Arial, sans-serif;
        }
        header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 20px;
          border-bottom: 3px solid #7544bc;
          padding-bottom: 18px;
        }
        h1 { color: #7544bc; margin: 0; font-size: 26px; }
        h2 { margin-top: 28px; font-size: 20px; }
        p { font-size: 13px; line-height: 1.7; }
        .customer {
          margin-top: 20px;
          padding: 18px;
          background: #f5f0fb;
          border-radius: 8px;
        }
        .customer strong { font-size: 17px; }
        table {
          width: 100%;
          margin-top: 20px;
          border-collapse: collapse;
        }
        th, td {
          padding: 11px;
          border: 1px solid #ddd4e9;
          text-align: left;
          font-size: 12px;
        }
        th { background: #eee5f8; }
        .total {
          display: flex;
          justify-content: space-between;
          gap: 20px;
          margin-top: 24px;
          padding: 18px;
          background: #f5f0fb;
          font-weight: bold;
        }
        .note, footer { color: #777; font-size: 11px; }
        footer {
          margin-top: 50px;
          border-top: 1px solid #ddd;
          padding-top: 14px;
        }
        @page { size: A4; margin: 15mm; }
        @media print { body { padding: 0; } }
      </style>
    </head>
    <body>
      <header>
        <div>
          <h1>MUMBAI EXPRESS</h1>
          <p>Courier & Logistics</p>
        </div>
        <strong>${escapeHTML(title)}</strong>
      </header>

      <div class="customer">
        <strong>${escapeHTML(account.customerName)}</strong>
        <p>
          Account: ${escapeHTML(account.accountNo)}<br>
          Mobile: ${escapeHTML(account.phone)}<br>
          Email: ${escapeHTML(account.email || "—")}<br>
          Address: ${escapeHTML(account.address || "—")}
        </p>
      </div>

      ${content}

      <footer>Generated by Mumbai Express Accounts Management</footer>
    </body>
    </html>
  `);

  win.document.close();
  win.focus();
  win.print();
}

export default function Accounts() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [showAccountForm, setShowAccountForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyAccount);

  const [selectedId, setSelectedId] = useState(null);
  const [showTransactionForm, setShowTransactionForm] = useState(false);
  const [transactionForm, setTransactionForm] = useState(emptyTransaction);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getAccounts();
      setAccounts(Array.isArray(result) ? result : []);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load accounts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
    window.addEventListener("accountsUpdated", loadAccounts);
    return () =>
      window.removeEventListener("accountsUpdated", loadAccounts);
  }, [loadAccounts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((a) =>
      [a.accountNo, a.customerName, a.phone, a.email]
        .some((value) =>
          String(value || "").toLowerCase().includes(q)
        )
    );
  }, [accounts, search]);

  const selectedAccount = accounts.find(
    (a) => String(a.id) === String(selectedId)
  );

  const outstanding = accounts.reduce(
    (sum, a) => sum + Math.max(0, balanceOf(a)), 0
  );

  const advances = accounts.reduce(
    (sum, a) => sum + Math.max(0, -balanceOf(a)), 0
  );

  const paymentsReceived = accounts.reduce(
    (sum, a) => sum + (a.transactions || [])
      .filter((t) => t.type === "Credit")
      .reduce((total, t) => total + Number(t.amount || 0), 0),
    0
  );

  function openNewAccount() {
    setEditingId(null);
    setForm(emptyAccount());
    setShowAccountForm(true);
  }

  function openEditAccount(account) {
    setEditingId(account.id);
    setForm({
      customerName: account.customerName || "",
      phone: account.phone || "",
      email: account.email || "",
      address: account.address || "",
      openingBalance: String(account.openingBalance ?? 0),
      remarks: account.remarks || ""
    });
    setShowAccountForm(true);
  }

  function changeForm(e) {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  }

  function changeTransaction(e) {
    setTransactionForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  }

  async function saveAccount(e) {
    e.preventDefault();
    if (saving) return;

    if (!form.customerName.trim()) {
      alert("Enter customer name.");
      return;
    }

    if (!/^[0-9]{10}$/.test(form.phone.trim())) {
      alert("Enter a valid 10-digit mobile number.");
      return;
    }

    if (
      form.openingBalance === "" ||
      !Number.isFinite(Number(form.openingBalance))
    ) {
      alert("Enter a valid opening balance.");
      return;
    }

    const payload = {
      ...form,
      customerName: form.customerName.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      openingBalance: Number(form.openingBalance)
    };

    try {
      setSaving(true);
      if (editingId !== null) {
        await updateAccount(editingId, payload);
      } else {
        await createAccount(payload);
      }
      await loadAccounts();
      setShowAccountForm(false);
      setEditingId(null);
      setForm(emptyAccount());
    } catch (err) {
      alert(err.message || "Unable to save account.");
    } finally {
      setSaving(false);
    }
  }

  async function removeAccount(account) {
    if (saving) return;

    if ((account.transactions || []).length > 0) {
      alert("Delete the account's transactions first.");
      return;
    }

    if (!window.confirm(
      `Delete account for ${account.customerName}?`
    )) return;

    try {
      setSaving(true);
      await deleteAccount(account.id);
      if (String(selectedId) === String(account.id)) {
        setSelectedId(null);
      }
      await loadAccounts();
    } catch (err) {
      alert(err.message || "Unable to delete account.");
    } finally {
      setSaving(false);
    }
  }

  async function saveTransaction(e) {
    e.preventDefault();
    if (!selectedAccount || saving) return;

    const amount = Number(transactionForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      alert("Enter a valid transaction amount.");
      return;
    }

    if (!transactionForm.date) {
      alert("Select a date.");
      return;
    }

    try {
      setSaving(true);
      await addTransaction(selectedAccount.id, {
        ...transactionForm,
        amount
      });
      await loadAccounts();
      setTransactionForm(emptyTransaction());
      setShowTransactionForm(false);
    } catch (err) {
      alert(err.message || "Unable to save transaction.");
    } finally {
      setSaving(false);
    }
  }

  async function removeTransaction(transaction) {
    if (!selectedAccount || saving) return;
    if (!window.confirm("Delete this transaction?")) return;

    try {
      setSaving(true);
      await deleteTransaction(selectedAccount.id, transaction.id);
      await loadAccounts();
    } catch (err) {
      alert(err.message || "Unable to delete transaction.");
    } finally {
      setSaving(false);
    }
  }

  function exportAccounts() {
    downloadCSV(
      "mumbai-express-accounts.csv",
      [
        "Account No", "Customer", "Phone", "Email",
        "Opening Balance", "Current Balance"
      ],
      filtered.map((a) => [
        a.accountNo, a.customerName, a.phone, a.email,
        a.openingBalance, balanceOf(a)
      ])
    );
  }

  function exportLedger() {
    if (!selectedAccount) return;
    downloadCSV(
      `ledger-${selectedAccount.accountNo}.csv`,
      [
        "Date", "Type", "Amount",
        "Payment Mode", "Reference", "Remarks"
      ],
      (selectedAccount.transactions || []).map((t) => [
        t.date, t.type, t.amount, t.paymentMode,
        t.reference, t.remarks
      ])
    );
  }

  function printLedger() {
    if (!selectedAccount) return;
    printDocument({
      title: "Customer Ledger",
      account: selectedAccount,
      transactions: selectedAccount.transactions || [],
      balance: balanceOf(selectedAccount)
    });
  }

  function printStatement() {
    if (!selectedAccount) return;
    printDocument({
      title: "Customer Account Statement",
      account: selectedAccount,
      transactions: selectedAccount.transactions || [],
      balance: balanceOf(selectedAccount)
    });
  }

  function printReceipt(transaction) {
    if (!selectedAccount || transaction.type !== "Credit") return;
    printDocument({
      title: "Payment Receipt",
      account: selectedAccount,
      receipt: transaction
    });
  }

  return (
    <div className="me-accounts-page">

      <div className="me-accounts-heading">
        <div className="me-accounts-heading-text">
          <h2>Accounts Management</h2>
          <p>Customer ledgers, payments and outstanding balances</p>
        </div>

        <button
          type="button"
          className="me-accounts-primary me-add-account-btn"
          onClick={openNewAccount}
          disabled={saving}
        >
          <Plus size={18} />
          <span>Add Customer Account</span>
        </button>
      </div>

      {error && (
        <div className="me-accounts-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="me-accounts-outline"
            onClick={loadAccounts}
          >
            <RefreshCw size={16} /> Retry
          </button>
        </div>
      )}

      <div className="me-accounts-stats">
        <div className="me-stat-card">
          <Users size={23} />
          <span>Total Accounts</span>
          <strong>{accounts.length}</strong>
        </div>

        <div className="me-stat-card">
          <Wallet size={23} />
          <span>Outstanding Balance</span>
          <strong>{money(outstanding)}</strong>
        </div>

        <div className="me-stat-card">
          <IndianRupee size={23} />
          <span>Payments Received</span>
          <strong>{money(paymentsReceived)}</strong>
        </div>

        <div className="me-stat-card">
          <Landmark size={23} />
          <span>Customer Advances</span>
          <strong>{money(advances)}</strong>
        </div>
      </div>

      <section className="me-accounts-card">
        <div className="me-accounts-toolbar">
          <div className="me-toolbar-info">
            <h3>Customer Accounts</h3>
            <p>
              {loading
                ? "Loading accounts..."
                : `${filtered.length} accounts found`}
            </p>
          </div>

          <div className="me-accounts-tools">
            <label className="me-accounts-search">
              <Search size={17} />
              <input
                aria-label="Search accounts"
                placeholder="Search customer, phone or account..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>

            <button
              type="button"
              className="me-accounts-outline"
              onClick={loadAccounts}
              disabled={loading}
            >
              <RefreshCw size={17} /> Refresh
            </button>

            <button
              type="button"
              className="me-accounts-outline"
              onClick={exportAccounts}
              disabled={loading}
            >
              <Download size={17} /> Export CSV
            </button>
          </div>
        </div>

        <div className="me-accounts-table-wrap">
          <table className="me-accounts-table">
            <thead>
              <tr>
                <th>Account No.</th>
                <th>Customer</th>
                <th>Mobile</th>
                <th>Opening Balance</th>
                <th>Current Balance</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {!loading && filtered.map((account) => {
                const balance = balanceOf(account);

                return (
                  <tr key={account.id}>
                    <td>
                      <strong>{account.accountNo}</strong>
                    </td>
                    <td>{account.customerName}</td>
                    <td>{account.phone}</td>
                    <td>{money(account.openingBalance)}</td>
                    <td>
                      <span className={
                        balance > 0
                          ? "me-accounts-due"
                          : "me-accounts-paid"
                      }>
                        {money(Math.abs(balance))}
                        {balance < 0 ? " Advance" : ""}
                      </span>
                    </td>
                    <td>
                      <div className="me-accounts-actions">
                        <button
                          type="button"
                          title="View Ledger"
                          aria-label="View Ledger"
                          onClick={() => setSelectedId(account.id)}
                        >
                          <History size={16} />
                        </button>
                        <button
                          type="button"
                          title="Edit Account"
                          aria-label="Edit Account"
                          disabled={saving}
                          onClick={() => openEditAccount(account)}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          className="danger"
                          title="Delete Account"
                          aria-label="Delete Account"
                          disabled={saving}
                          onClick={() => removeAccount(account)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {loading && (
                <tr>
                  <td colSpan={6} className="me-accounts-empty">
                    Loading customer accounts...
                  </td>
                </tr>
              )}

              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="me-accounts-empty">
                    <Users size={35} />
                    <p>No customer accounts found</p>
                    <button type="button" onClick={openNewAccount}>
                      Add First Customer
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedAccount && (
        <section className="me-accounts-card me-ledger-card">
          <div className="me-accounts-toolbar">
            <div className="me-toolbar-info">
              <h3>{selectedAccount.customerName} — Ledger</h3>
              <p>{selectedAccount.accountNo}</p>
              <strong>
                Balance: {money(balanceOf(selectedAccount))}
              </strong>
            </div>

            <div className="me-accounts-tools">
              <button
                type="button"
                className="me-accounts-outline"
                onClick={exportLedger}
              >
                <Download size={17} /> Export Ledger
              </button>

              <button
                type="button"
                className="me-accounts-outline"
                onClick={printLedger}
              >
                <Printer size={17} /> Print Ledger
              </button>

              <button
                type="button"
                className="me-accounts-outline"
                onClick={printStatement}
              >
                <FileText size={17} /> Account Statement
              </button>

              <button
                type="button"
                className="me-accounts-primary"
                disabled={saving}
                onClick={() => {
                  setTransactionForm(emptyTransaction());
                  setShowTransactionForm(true);
                }}
              >
                <Plus size={17} /> Add Transaction
              </button>

              <button
                type="button"
                className="me-accounts-outline"
                onClick={() => setSelectedId(null)}
                aria-label="Close Ledger"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          <div className="me-accounts-table-wrap">
            <table className="me-accounts-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Payment Mode</th>
                  <th>Reference</th>
                  <th>Amount</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {[...(selectedAccount.transactions || [])]
                  .reverse()
                  .map((t) => (
                    <tr key={t.id}>
                      <td>{t.date}</td>
                      <td>
                        <span className="me-ledger-type">
                          {t.type === "Credit"
                            ? <ArrowDownLeft size={15} />
                            : <ArrowUpRight size={15} />}
                          {t.type === "Credit"
                            ? "Payment Received"
                            : "Charge / Debit"}
                        </span>
                      </td>
                      <td>{t.paymentMode}</td>
                      <td>{t.reference || "—"}</td>
                      <td>{money(t.amount)}</td>
                      <td>
                        <div className="me-accounts-actions">
                          {t.type === "Credit" && (
                            <button
                              type="button"
                              title="Print Payment Receipt"
                              aria-label="Print Payment Receipt"
                              onClick={() => printReceipt(t)}
                            >
                              <Printer size={16} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="danger"
                            title="Delete Transaction"
                            aria-label="Delete Transaction"
                            disabled={saving}
                            onClick={() => removeTransaction(t)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                {(selectedAccount.transactions || []).length === 0 && (
                  <tr>
                    <td colSpan={6} className="me-accounts-empty">
                      No transactions recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {showAccountForm && (
        <div className="me-accounts-overlay">
          <div
            className="me-accounts-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Customer Account Form"
          >
            <div className="me-accounts-modal-head">
              <h3>
                {editingId !== null
                  ? "Edit Customer Account"
                  : "New Customer Account"}
              </h3>
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowAccountForm(false)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveAccount}>
              <div className="me-accounts-form-grid">
                <label>
                  Customer Name *
                  <input
                    name="customerName"
                    value={form.customerName}
                    onChange={changeForm}
                    required
                  />
                </label>

                <label>
                  Mobile Number *
                  <input
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={form.phone}
                    onChange={changeForm}
                    required
                  />
                </label>

                <label>
                  Email
                  <input
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={changeForm}
                  />
                </label>

                <label>
                  Opening Balance (₹) *
                  <input
                    name="openingBalance"
                    type="number"
                    step="0.01"
                    value={form.openingBalance}
                    onChange={changeForm}
                    required
                  />
                </label>

                <label className="full">
                  Address
                  <textarea
                    name="address"
                    rows={2}
                    value={form.address}
                    onChange={changeForm}
                  />
                </label>

                <label className="full">
                  Remarks
                  <textarea
                    name="remarks"
                    rows={2}
                    value={form.remarks}
                    onChange={changeForm}
                  />
                </label>
              </div>

              <div className="me-accounts-modal-actions">
                <button
                  type="button"
                  className="me-accounts-outline"
                  disabled={saving}
                  onClick={() => setShowAccountForm(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="me-accounts-primary"
                  disabled={saving}
                >
                  <Save size={17} />
                  {saving
                    ? "Saving..."
                    : editingId !== null
                      ? "Update Account"
                      : "Save Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showTransactionForm && selectedAccount && (
        <div className="me-accounts-overlay">
          <div
            className="me-accounts-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Add Ledger Transaction"
          >
            <div className="me-accounts-modal-head">
              <h3>Add Ledger Transaction</h3>
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowTransactionForm(false)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveTransaction}>
              <div className="me-accounts-form-grid">
                <label>
                  Date *
                  <input
                    type="date"
                    name="date"
                    value={transactionForm.date}
                    onChange={changeTransaction}
                    required
                  />
                </label>

                <label>
                  Transaction Type *
                  <select
                    name="type"
                    value={transactionForm.type}
                    onChange={changeTransaction}
                  >
                    <option value="Credit">Payment Received</option>
                    <option value="Debit">Charge / Debit</option>
                  </select>
                </label>

                <label>
                  Amount (₹) *
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    name="amount"
                    value={transactionForm.amount}
                    onChange={changeTransaction}
                    required
                  />
                </label>

                <label>
                  Payment Mode
                  <select
                    name="paymentMode"
                    value={transactionForm.paymentMode}
                    onChange={changeTransaction}
                  >
                    <option>Cash</option>
                    <option>UPI</option>
                    <option>Bank Transfer</option>
                    <option>Card</option>
                    <option>Other</option>
                  </select>
                </label>

                <label className="full">
                  Reference Number
                  <input
                    name="reference"
                    value={transactionForm.reference}
                    onChange={changeTransaction}
                  />
                </label>

                <label className="full">
                  Remarks
                  <textarea
                    name="remarks"
                    rows={3}
                    value={transactionForm.remarks}
                    onChange={changeTransaction}
                  />
                </label>
              </div>

              <div className="me-accounts-modal-actions">
                <button
                  type="button"
                  className="me-accounts-outline"
                  disabled={saving}
                  onClick={() => setShowTransactionForm(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="me-accounts-primary"
                  disabled={saving}
                >
                  <Save size={17} />
                  {saving ? "Saving..." : "Save Transaction"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
