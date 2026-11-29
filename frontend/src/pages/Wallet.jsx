import AdvancedWallet from "./AdvancedWallet";

import { useEffect, useMemo, useState } from "react";
import {
  Wallet as WalletIcon,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  Search,
  Download,
  X,
  Save,
  IndianRupee,
  CreditCard,
  History
} from "lucide-react";
import {
  getWallet,
  getWalletBalance,
  addWalletTransaction
} from "../utils/walletStorage";
import "./wallet.css";

const today = () => {
  const date = new Date();
  return new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10);
};

const emptyForm = (type = "Credit") => ({
  type,
  date: today(),
  amount: "",
  paymentMode: "Cash",
  reference: "",
  description: ""
});

const money = (value) =>
  `â‚¹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

function downloadCSV(items) {
  const headers = [
    "Transaction ID",
    "Date",
    "Type",
    "Amount",
    "Payment Mode",
    "Reference",
    "Description"
  ];

  const rows = items.map((item) => [
    item.transactionId,
    item.date,
    item.type,
    item.amount,
    item.paymentMode,
    item.reference,
    item.description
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
  link.download = "mumbai-express-wallet-transactions.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Wallet() {
  const [wallet, setWallet] = useState(getWallet);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(() => emptyForm());

  useEffect(() => {
    const refresh = () => setWallet(getWallet());

    window.addEventListener("walletUpdated", refresh);
    window.addEventListener("storage", refresh);

    return () => {
      window.removeEventListener("walletUpdated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const transactions = wallet.transactions;

  const balance = transactions.reduce(
    (sum, item) =>
      sum +
      (item.type === "Credit"
        ? Number(item.amount)
        : -Number(item.amount)),
    0
  );

  const totalCredit = transactions
    .filter((item) => item.type === "Credit")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const totalDebit = transactions
    .filter((item) => item.type === "Debit")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();

    return transactions.filter((item) => {
      const matchesSearch = [
        item.transactionId,
        item.reference,
        item.description,
        item.paymentMode
      ].some((value) =>
        String(value || "").toLowerCase().includes(q)
      );

      return matchesSearch && (
        filter === "All" || item.type === filter
      );
    });
  }, [transactions, search, filter]);

  function openTransaction(type) {
    setForm(emptyForm(type));
    setShowForm(true);
  }

  function updateForm(e) {
    setForm((old) => ({
      ...old,
      [e.target.name]: e.target.value
    }));
  }

  function saveTransaction(e) {
    e.preventDefault();

    const amount = Number(form.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      alert("Enter a valid transaction amount.");
      return;
    }

    if (!form.date) {
      alert("Select a transaction date.");
      return;
    }

    try {
      addWalletTransaction({
        ...form,
        amount
      });

      setWallet(getWallet());
      setShowForm(false);
    } catch (error) {
      alert(error.message || "Unable to save transaction.");
    }
  }

  return (
    <div className="me-wallet-page">
      <div className="me-wallet-heading">
        <div>
          <h2>Wallet Management</h2>
          <p>Manage wallet balance and transaction history</p>
        </div>

        <span className="me-wallet-heading-tag">
          <WalletIcon size={17} />
          Mumbai Express Wallet
        </span>
      </div>

      {/* ADVANCED_WALLET_V2 */}
      <AdvancedWallet />
      <h2 className="maw-internal-heading">Internal Wallet Ledger</h2>
      <div className="me-wallet-balance-card">
        <div className="me-wallet-balance-content">
          <div className="me-wallet-balance-icon">
            <WalletIcon size={25} />
          </div>

          <span>Available Wallet Balance</span>
          <h2>{money(balance)}</h2>
          <p>Internal ledger balance Â· Not a bank account</p>
        </div>

        <div className="me-wallet-balance-actions">
          <button
            className="me-wallet-recharge"
            onClick={() => openTransaction("Credit")}
          >
            <Plus size={18} />
            Record Credit
          </button>

          <button
            className="me-wallet-debit"
            onClick={() => openTransaction("Debit")}
          >
            <ArrowUpRight size={18} />
            Record Debit
          </button>
        </div>
      </div>

      <div className="me-wallet-stats">
        <div>
          <ArrowDownLeft size={23} />
          <span>Total Credits</span>
          <strong>{money(totalCredit)}</strong>
        </div>

        <div>
          <ArrowUpRight size={23} />
          <span>Total Debits</span>
          <strong>{money(totalDebit)}</strong>
        </div>

        <div>
          <History size={23} />
          <span>Total Transactions</span>
          <strong>{transactions.length}</strong>
        </div>

        <div>
          <IndianRupee size={23} />
          <span>Current Balance</span>
          <strong>{money(balance)}</strong>
        </div>
      </div>

      <div className="me-wallet-card">
        <div className="me-wallet-toolbar">
          <div>
            <h3>Transaction History</h3>
            <p>{filtered.length} transactions found</p>
          </div>

          <div className="me-wallet-tools">
            <div className="me-wallet-search">
              <Search size={17} />
              <input
                placeholder="Search transactions..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option>All</option>
              <option>Credit</option>
              <option>Debit</option>
            </select>

            <button
              className="me-wallet-outline"
              onClick={() => downloadCSV(filtered)}
            >
              <Download size={17} />
              Export CSV
            </button>
          </div>
        </div>

        <div className="me-wallet-table-wrap">
          <table className="me-wallet-table">
            <thead>
              <tr>
                <th>Transaction ID</th>
                <th>Date</th>
                <th>Description</th>
                <th>Payment Mode</th>
                <th>Reference</th>
                <th>Type</th>
                <th>Amount</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map((item) => (
                <tr key={item.id}>
                  <td><strong>{item.transactionId}</strong></td>
                  <td>{item.date}</td>
                  <td>{item.description || "Wallet transaction"}</td>
                  <td>{item.paymentMode}</td>
                  <td>{item.reference || "â€”"}</td>

                  <td>
                    <span
                      className={`me-wallet-type ${item.type.toLowerCase()}`}
                    >
                      {item.type === "Credit" ? (
                        <ArrowDownLeft size={15} />
                      ) : (
                        <ArrowUpRight size={15} />
                      )}
                      {item.type}
                    </span>
                  </td>

                  <td>
                    <strong
                      className={
                        item.type === "Credit"
                          ? "me-wallet-positive"
                          : "me-wallet-negative"
                      }
                    >
                      {item.type === "Credit" ? "+" : "-"}
                      {money(item.amount)}
                    </strong>
                  </td>
                </tr>
              ))}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="me-wallet-empty">
                    <CreditCard size={38} />
                    <p>No wallet transactions found</p>
                    <button onClick={() => openTransaction("Credit")}>
                      Record First Credit
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="me-wallet-overlay">
          <div className="me-wallet-modal">
            <div className="me-wallet-modal-head">
              <div>
                <h3>
                  {form.type === "Credit"
                    ? "Record Wallet Credit"
                    : "Record Wallet Debit"}
                </h3>
                <p>Enter internal transaction details</p>
              </div>

              <button onClick={() => setShowForm(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveTransaction}>
              <div className="me-wallet-form-grid">
                <label>
                  Transaction Type
                  <select
                    name="type"
                    value={form.type}
                    onChange={updateForm}
                  >
                    <option value="Credit">Credit</option>
                    <option value="Debit">Debit</option>
                  </select>
                </label>

                <label>
                  Transaction Date *
                  <input
                    type="date"
                    name="date"
                    value={form.date}
                    onChange={updateForm}
                    required
                  />
                </label>

                <label>
                  Amount (â‚¹) *
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    name="amount"
                    value={form.amount}
                    onChange={updateForm}
                    required
                  />
                </label>

                <label>
                  Payment Mode
                  <select
                    name="paymentMode"
                    value={form.paymentMode}
                    onChange={updateForm}
                  >
                    <option>Cash</option>
                    <option>UPI</option>
                    <option>Bank Transfer</option>
                    <option>Card</option>
                    <option>Adjustment</option>
                    <option>Other</option>
                  </select>
                </label>

                <label className="full">
                  Reference Number
                  <input
                    name="reference"
                    value={form.reference}
                    onChange={updateForm}
                    placeholder="Transaction reference (optional)"
                  />
                </label>

                <label className="full">
                  Description
                  <textarea
                    name="description"
                    rows={3}
                    value={form.description}
                    onChange={updateForm}
                    placeholder="Enter transaction description"
                  />
                </label>
              </div>

              <div className="me-wallet-modal-actions">
                <button
                  type="button"
                  className="me-wallet-outline"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button type="submit" className="me-wallet-primary">
                  <Save size={17} />
                  Save Transaction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
