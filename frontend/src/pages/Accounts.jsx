
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Landmark,
  Plus,
  Search,
  Pencil,
  Trash2,
  Wallet,
  IndianRupee,
  Users,
  Download,
  X,
  Save,
  ArrowDownLeft,
  ArrowUpRight,
  History,
  RefreshCw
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
  const date = new Date();

  return new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  )
    .toISOString()
    .slice(0, 10);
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

function downloadCSV(filename, headers, rows) {
  const escape = (value) => {
    let text = String(value ?? "");

    if (/^\s*[=+\-@]/.test(text)) {
      text = "'" + text;
    }

    return `"${text.replace(/"/g, '""')}"`;
  };

  const csv = [headers, ...rows]
    .map((row) => row.map(escape).join(","))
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

  const [showTransactionForm, setShowTransactionForm] =
    useState(false);

  const [transactionForm, setTransactionForm] =
    useState(emptyTransaction);

  // LOAD ACCOUNTS FROM POSTGRESQL API

  const loadAccounts = useCallback(async () => {
    try {
      setError("");

      const data = await getAccounts();

      setAccounts(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("LOAD ACCOUNTS ERROR:", err);

      setError(
        err.message || "Unable to load customer accounts."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();

    window.addEventListener("accountsUpdated", loadAccounts);

    return () => {
      window.removeEventListener(
        "accountsUpdated",
        loadAccounts
      );
    };
  }, [loadAccounts]);

  // SEARCH

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();

    return accounts.filter((account) =>
      [
        account.accountNo,
        account.customerName,
        account.phone,
        account.email
      ].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(q)
      )
    );
  }, [accounts, search]);

  // SELECTED ACCOUNT

  const selectedAccount = accounts.find(
    (account) => account.id === selectedId
  );

  // DASHBOARD TOTALS

  const outstanding = accounts.reduce(
    (sum, account) =>
      sum + Math.max(0, getAccountBalance(account)),
    0
  );

  const advances = accounts.reduce(
    (sum, account) =>
      sum + Math.max(0, -getAccountBalance(account)),
    0
  );

  const paymentsReceived = accounts.reduce(
    (sum, account) =>
      sum +
      (account.transactions || [])
        .filter((transaction) => transaction.type === "Credit")
        .reduce(
          (total, transaction) =>
            total + Number(transaction.amount || 0),
          0
        ),
    0
  );

  // FORM HANDLERS

  function updateForm(e) {
    const { name, value } = e.target;

    setForm((old) => ({
      ...old,
      [name]: value
    }));
  }

  function updateTransactionForm(e) {
    const { name, value } = e.target;

    setTransactionForm((old) => ({
      ...old,
      [name]: value
    }));
  }

  // OPEN NEW ACCOUNT

  function openNewAccount() {
    setEditingId(null);
    setForm(emptyAccount());
    setShowAccountForm(true);
  }

  // EDIT ACCOUNT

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

  // CREATE / UPDATE ACCOUNT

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

    const data = {
      ...form,
      customerName: form.customerName.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      openingBalance: Number(form.openingBalance)
    };

    try {
      setSaving(true);

      if (editingId !== null) {
        await updateAccount(editingId, data);
      } else {
        await createAccount(data);
      }

      await loadAccounts();

      setShowAccountForm(false);
      setEditingId(null);
      setForm(emptyAccount());
    } catch (err) {
      console.error("SAVE ACCOUNT ERROR:", err);

      alert(err.message || "Unable to save account.");
    } finally {
      setSaving(false);
    }
  }

  // DELETE ACCOUNT

  async function removeAccount(account) {
    if (saving) return;

    if ((account.transactions || []).length > 0) {
      alert(
        "This account has transactions. Delete its transactions first."
      );
      return;
    }

    const confirmed = window.confirm(
      `Delete account for ${account.customerName}?`
    );

    if (!confirmed) return;

    try {
      setSaving(true);

      await deleteAccount(account.id);

      if (selectedId === account.id) {
        setSelectedId(null);
      }

      await loadAccounts();
    } catch (err) {
      console.error("DELETE ACCOUNT ERROR:", err);

      alert(err.message || "Unable to delete account.");
    } finally {
      setSaving(false);
    }
  }

  // ADD TRANSACTION

  async function saveTransaction(e) {
    e.preventDefault();

    if (!selectedAccount || saving) return;

    const amount = Number(transactionForm.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      alert("Enter a valid amount.");
      return;
    }

    if (!transactionForm.date) {
      alert("Select transaction date.");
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
      console.error("SAVE TRANSACTION ERROR:", err);

      alert(err.message || "Unable to save transaction.");
    } finally {
      setSaving(false);
    }
  }

  // DELETE TRANSACTION

  async function removeTransaction(transaction) {
    if (!selectedAccount || saving) return;

    const confirmed = window.confirm(
      "Delete this transaction?"
    );

    if (!confirmed) return;

    try {
      setSaving(true);

      await deleteTransaction(
        selectedAccount.id,
        transaction.id
      );

      await loadAccounts();
    } catch (err) {
      console.error("DELETE TRANSACTION ERROR:", err);

      alert(err.message || "Unable to delete transaction.");
    } finally {
      setSaving(false);
    }
  }

  // EXPORT ACCOUNTS CSV

  function exportAccounts() {
    downloadCSV(
      "mumbai-express-accounts.csv",
      [
        "Account No",
        "Customer",
        "Phone",
        "Email",
        "Opening Balance",
        "Current Balance"
      ],
      filtered.map((account) => [
        account.accountNo,
        account.customerName,
        account.phone,
        account.email,
        account.openingBalance,
        getAccountBalance(account)
      ])
    );
  }

  // EXPORT LEDGER CSV

  function exportLedger() {
    if (!selectedAccount) return;

    downloadCSV(
      `ledger-${selectedAccount.accountNo}.csv`,
      [
        "Date",
        "Type",
        "Amount",
        "Payment Mode",
        "Reference",
        "Remarks"
      ],
      (selectedAccount.transactions || []).map(
        (transaction) => [
          transaction.date,
          transaction.type,
          transaction.amount,
          transaction.paymentMode,
          transaction.reference,
          transaction.remarks
        ]
      )
    );
  }

  return (
    <div className="me-accounts-page">

      {/* PAGE HEADING */}

      <div className="me-accounts-heading">
        <div>
          <h2>Accounts Management</h2>
          <p>
            Customer ledgers, payments and outstanding balances
          </p>
        </div>

        <button
          className="me-accounts-primary"
          onClick={openNewAccount}
          disabled={saving}
        >
          <Plus size={18} />
          Add Customer Account
        </button>
      </div>

      {/* ERROR MESSAGE */}

      {error && (
        <div
          role="alert"
          style={{
            padding: "14px 18px",
            marginBottom: 16,
            borderRadius: 10,
            border: "1px solid #fecaca",
            background: "#fff1f2",
            color: "#991b1b"
          }}
        >
          <p>{error}</p>

          <button
            type="button"
            onClick={loadAccounts}
            className="me-accounts-outline"
          >
            <RefreshCw size={16} />
            Retry
          </button>
        </div>
      )}

      {/* STATS */}

      <div className="me-accounts-stats">
        <div>
          <Users size={23} />
          <span>Total Accounts</span>
          <strong>{accounts.length}</strong>
        </div>

        <div>
          <Wallet size={23} />
          <span>Outstanding Balance</span>
          <strong>{money(outstanding)}</strong>
        </div>

        <div>
          <IndianRupee size={23} />
          <span>Payments Received</span>
          <strong>{money(paymentsReceived)}</strong>
        </div>

        <div>
          <Landmark size={23} />
          <span>Customer Advances</span>
          <strong>{money(advances)}</strong>
        </div>
      </div>

      {/* CUSTOMER ACCOUNTS */}

      <div className="me-accounts-card">
        <div className="me-accounts-toolbar">
          <div>
            <h3>Customer Accounts</h3>

            <p>
              {loading
                ? "Loading accounts..."
                : `${filtered.length} accounts found`}
            </p>
          </div>

          <div className="me-accounts-tools">
            <div className="me-accounts-search">
              <Search size={17} />

              <input
                placeholder="Search customer, phone or account..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <button
              className="me-accounts-outline"
              onClick={loadAccounts}
              disabled={loading}
              title="Refresh Accounts"
            >
              <RefreshCw size={17} />
              Refresh
            </button>

            <button
              className="me-accounts-outline"
              onClick={exportAccounts}
              disabled={loading}
            >
              <Download size={17} />
              Export CSV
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
              {filtered.map((account) => {
                const balance = getAccountBalance(account);

                return (
                  <tr key={account.id}>
                    <td>
                      <strong>{account.accountNo}</strong>
                    </td>

                    <td>{account.customerName}</td>

                    <td>{account.phone}</td>

                    <td>{money(account.openingBalance)}</td>

                    <td>
                      <span
                        className={
                          balance > 0
                            ? "me-accounts-due"
                            : "me-accounts-paid"
                        }
                      >
                        {money(Math.abs(balance))}
                        {balance < 0 ? " Advance" : ""}
                      </span>
                    </td>

                    <td>
                      <div className="me-accounts-actions">
                        <button
                          title="View Ledger"
                          onClick={() =>
                            setSelectedId(account.id)
                          }
                        >
                          <History size={16} />
                        </button>

                        <button
                          title="Edit"
                          onClick={() =>
                            openEditAccount(account)
                          }
                          disabled={saving}
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          title="Delete"
                          className="danger"
                          onClick={() =>
                            removeAccount(account)
                          }
                          disabled={saving}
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
                  <td
                    colSpan={6}
                    className="me-accounts-empty"
                  >
                    Loading customer accounts...
                  </td>
                </tr>
              )}

              {!loading && filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="me-accounts-empty"
                  >
                    <Users size={38} />

                    <p>No customer accounts found</p>

                    <button onClick={openNewAccount}>
                      Add First Customer
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CUSTOMER LEDGER */}

      {selectedAccount && (
        <div className="me-accounts-card me-ledger-card">
          <div className="me-accounts-toolbar">
            <div>
              <h3>
                {selectedAccount.customerName} — Ledger
              </h3>

              <p>{selectedAccount.accountNo}</p>

              <strong>
                Balance:{" "}
                {money(getAccountBalance(selectedAccount))}
              </strong>
            </div>

            <div className="me-accounts-tools">
              <button
                className="me-accounts-outline"
                onClick={exportLedger}
              >
                <Download size={17} />
                Export Ledger
              </button>

              <button
                className="me-accounts-primary"
                disabled={saving}
                onClick={() => {
                  setTransactionForm(emptyTransaction());
                  setShowTransactionForm(true);
                }}
              >
                <Plus size={17} />
                Add Transaction
              </button>

              <button
                className="me-accounts-outline"
                onClick={() => setSelectedId(null)}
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
                  .map((transaction) => (
                    <tr key={transaction.id}>
                      <td>{transaction.date}</td>

                      <td>
                        <span className="me-ledger-type">
                          {transaction.type === "Credit" ? (
                            <ArrowDownLeft size={15} />
                          ) : (
                            <ArrowUpRight size={15} />
                          )}

                          {transaction.type === "Credit"
                            ? "Payment Received"
                            : "Charge / Debit"}
                        </span>
                      </td>

                      <td>{transaction.paymentMode}</td>

                      <td>
                        {transaction.reference || "—"}
                      </td>

                      <td>{money(transaction.amount)}</td>

                      <td>
                        <button
                          className="me-ledger-delete"
                          disabled={saving}
                          title="Delete Transaction"
                          onClick={() =>
                            removeTransaction(transaction)
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}

                {(selectedAccount.transactions || []).length ===
                  0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="me-accounts-empty"
                    >
                      No transactions recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ADD / EDIT ACCOUNT MODAL */}

      {showAccountForm && (
        <div className="me-accounts-overlay">
          <div className="me-accounts-modal">
            <div className="me-accounts-modal-head">
              <h3>
                {editingId !== null
                  ? "Edit Customer Account"
                  : "New Customer Account"}
              </h3>

              <button
                type="button"
                onClick={() =>
                  setShowAccountForm(false)
                }
                disabled={saving}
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
                    onChange={updateForm}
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
                    onChange={updateForm}
                    required
                  />
                </label>

                <label>
                  Email

                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={updateForm}
                  />
                </label>

                <label>
                  Opening Balance (₹)

                  <input
                    type="number"
                    step="0.01"
                    name="openingBalance"
                    value={form.openingBalance}
                    onChange={updateForm}
                    required
                  />
                </label>

                <label className="full">
                  Address

                  <textarea
                    name="address"
                    rows={2}
                    value={form.address}
                    onChange={updateForm}
                  />
                </label>

                <label className="full">
                  Remarks

                  <textarea
                    name="remarks"
                    rows={2}
                    value={form.remarks}
                    onChange={updateForm}
                  />
                </label>
              </div>

              <div className="me-accounts-modal-actions">
                <button
                  type="button"
                  className="me-accounts-outline"
                  disabled={saving}
                  onClick={() =>
                    setShowAccountForm(false)
                  }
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

      {/* ADD TRANSACTION MODAL */}

      {showTransactionForm && selectedAccount && (
        <div className="me-accounts-overlay">
          <div className="me-accounts-modal">
            <div className="me-accounts-modal-head">
              <h3>Add Ledger Transaction</h3>

              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  setShowTransactionForm(false)
                }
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
                    onChange={updateTransactionForm}
                    required
                  />
                </label>

                <label>
                  Transaction Type *

                  <select
                    name="type"
                    value={transactionForm.type}
                    onChange={updateTransactionForm}
                  >
                    <option value="Credit">
                      Payment Received
                    </option>

                    <option value="Debit">
                      Charge / Debit
                    </option>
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
                    onChange={updateTransactionForm}
                    required
                  />
                </label>

                <label>
                  Payment Mode

                  <select
                    name="paymentMode"
                    value={transactionForm.paymentMode}
                    onChange={updateTransactionForm}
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
                    onChange={updateTransactionForm}
                  />
                </label>

                <label className="full">
                  Remarks

                  <textarea
                    name="remarks"
                    rows={3}
                    value={transactionForm.remarks}
                    onChange={updateTransactionForm}
                  />
                </label>
              </div>

              <div className="me-accounts-modal-actions">
                <button
                  type="button"
                  className="me-accounts-outline"
                  disabled={saving}
                  onClick={() =>
                    setShowTransactionForm(false)
                  }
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
                    : "Save Transaction"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
