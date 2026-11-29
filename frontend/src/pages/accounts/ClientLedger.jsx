import { useCallback, useEffect, useMemo, useState } from "react";

import {
  BookOpen,
  Wallet,
  IndianRupee,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  Download,
  Printer,
  Users
} from "lucide-react";

import { Link } from "react-router-dom";

import {
  getAccounts,
  addTransaction,
  getAccountBalance
} from "../../utils/accountStorage";

import "./accountPages.css";

const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2
  });

export default function ClientLedger() {
  const [accounts, setAccounts] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
// ADVANCED_LEDGER_UPDATE

  const [search, setSearch] = useState("");
  const [transactionType, setTransactionType] = useState("");
  const [entry, setEntry] = useState(null);
  const [saving, setSaving] = useState(false);
  const [entryError, setEntryError] = useState("");
  const [success, setSuccess] = useState("");


  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await getAccounts();

      setAccounts(
        Array.isArray(result) ? result : []
      );
    } catch (err) {
      setError(err.message || "Unable to load ledger.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();

    window.addEventListener(
      "accountsUpdated",
      load
    );

    return () =>
      window.removeEventListener(
        "accountsUpdated",
        load
      );
  }, [load]);

  const account = accounts.find(
    (item) =>
      String(item.id) === String(selectedId)
  );

  const transactions = useMemo(() => {
    if (!account) return [];

    return [...(account.transactions || [])]
      .sort((a, b) =>
        String(a.date).localeCompare(String(b.date))
      );
  }, [account]);

  const openingBalance = Number(
    account?.openingBalance || 0
  );

  const rows = useMemo(() => {
    let balance = openingBalance;

    return transactions.map((transaction) => {
      const amount = Number(
        transaction.amount || 0
      );

      const credit =
        transaction.type === "Credit"
          ? amount
          : 0;

      const debit =
        transaction.type === "Debit"
          ? amount
          : 0;

      balance += debit - credit;

      return {
        ...transaction,
        debit,
        credit,
        balance
      };
    });
  }, [transactions, openingBalance]);

  const invalidRange = Boolean(
    from && to && from > to
  );

  const filtered = rows.filter((row) => {
    if (invalidRange) return false;

    const date = String(row.date).slice(0, 10);

    if (from && date < from) return false;
    if (to && date > to) return false;

    return true;
  });

  const totalDebit = filtered.reduce(
    (sum, row) => sum + row.debit,
    0
  );

  const totalCredit = filtered.reduce(
    (sum, row) => sum + row.credit,
    0
  );

  const periodOpening = rows
    .filter(
      (row) =>
        from &&
        String(row.date).slice(0, 10) < from
    )
    .reduce(
      (sum, row) =>
        sum + row.debit - row.credit,
      openingBalance
    );

  const currentBalance = account
    ? Number(getAccountBalance(account) || 0)
    : 0;


  const closingBalance =
    periodOpening + totalDebit - totalCredit;

  const outstanding = Math.max(0, currentBalance);
  const advance = Math.max(0, -currentBalance);

  const visibleRows = filtered.filter(row => {
    const query = search.trim().toLowerCase();

    return (
      (!transactionType ||
        row.type === transactionType) &&
      [
        row.date,
        row.reference,
        row.remarks,
        row.paymentMode,
        row.type
      ].some(value =>
        String(value || "").toLowerCase().includes(query)
      )
    );
  });

  function openEntry(type) {
    if (!account || saving || loading || error) return;

    const date = new Date();

    const today = new Date(
      date.getTime() -
      date.getTimezoneOffset() * 60000
    ).toISOString().slice(0, 10);

    setEntryError("");
    setSuccess("");

    setEntry({
      accountId: account.id,
      customerName: account.customerName,
      type,
      date: today,
      amount: "",
      paymentMode: "Cash",
      reference: "",
      remarks: ""
    });
  }

  function updateEntry(e) {
    const { name, value } = e.target;

    setEntry(previous => ({
      ...previous,
      [name]: value
    }));
  }

  async function saveEntry(e) {
    e.preventDefault();

    if (!entry || saving) return;

    setEntryError("");

    const amount = Number(entry.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setEntryError("Enter a valid amount.");
      return;
    }

    if (!/^\d+(\.\d{1,2})?$/.test(entry.amount)) {
      setEntryError("Use up to two decimal places.");
      return;
    }

    if (!entry.date) {
      setEntryError("Select transaction date.");
      return;
    }

    if (
      entry.type === "Credit" &&
      entry.paymentMode !== "Cash" &&
      !entry.reference.trim()
    ) {
      setEntryError("Enter payment reference number.");
      return;
    }

    if (!window.confirm(
      `Record ${entry.type} of ${money(amount)} for ${entry.customerName}?`
    )) return;

    try {
      setSaving(true);

      await addTransaction(entry.accountId, {
        date: entry.date,
        type: entry.type,
        amount,
        paymentMode: entry.paymentMode,
        reference: entry.reference.trim(),
        remarks: entry.remarks.trim()
      });

      setEntry(null);
      setSuccess("Transaction recorded successfully.");
      await load();
    } catch (err) {
      setEntryError(
        err.message || "Unable to save transaction."
      );
    } finally {
      setSaving(false);
    }
  }
  function exportLedger() {
    if (!account || invalidRange) return;

    const cell = (value) => {
      let text = String(value ?? "");

      if (/^\s*[=+\-@]/.test(text)) {
        text = "'" + text;
      }

      return `"${text.replace(/"/g, '""')}"`;
    };

    const data = [
      [
        "Date",
        "Description",
        "Reference",
        "Payment Mode",
        "Debit",
        "Credit",
        "Balance"
      ],
      [
        from || "",
        "Opening Balance",
        "",
        "",
        "",
        "",
        periodOpening
      ],
      ...filtered.map((row) => [
        row.date,
        row.remarks || row.type,
        row.reference,
        row.paymentMode,
        row.debit,
        row.credit,
        row.balance
      ])
    ];

    const csv = data
      .map((row) => row.map(cell).join(","))
      .join("\r\n");

    const url = URL.createObjectURL(
      new Blob(["\uFEFF", csv], {
        type: "text/csv;charset=utf-8"
      })
    );

    const link = document.createElement("a");

    link.href = url;
    link.download = `ledger-${account.accountNo}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function printLedger() {
    if (!account || invalidRange) return;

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
      alert("Please allow pop-ups.");
      return;
    }

    win.document.write(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title>Client Ledger</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            padding: 30px;
            color: #222;
          }

          h1 {
            color: #7544bc;
            margin-bottom: 5px;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 25px;
          }

          th, td {
            border: 1px solid #ddd;
            padding: 12px;
            text-align: left;
            font-size: 12px;
          }

          th {
            background: #eee5f8;
          }

          @page {
            size: A4;
            margin: 15mm;
          }
        </style>
      </head>
      <body>
        <h1>MUMBAI EXPRESS</h1>
        <p>Courier & Logistics</p>
        <hr>
        <h2>Client Ledger Statement</h2>

        <p>
          Client:
          ${escape(account.customerName)}
        </p>

        <p>
          Account:
          ${escape(account.accountNo)}
        </p>

        <p>
          Period:
          ${escape(from || "Beginning")}
          to
          ${escape(to || "Latest")}
        </p>

        <p>
          Opening Balance:
          ${escape(money(periodOpening))}
        </p>

        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Description</th>
              <th>Reference</th>
              <th>Debit</th>
              <th>Credit</th>
              <th>Balance</th>
            </tr>
          </thead>

          <tbody>
            ${filtered.map((row) => `
              <tr>
                <td>${escape(row.date)}</td>
                <td>${escape(row.remarks || row.type)}</td>
                <td>${escape(row.reference || "—")}</td>
                <td>${escape(money(row.debit))}</td>
                <td>${escape(money(row.credit))}</td>
                <td>${escape(money(row.balance))}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>

        <h3>
          Closing Balance:
          ${escape(
            money(
              periodOpening +
              totalDebit -
              totalCredit
            )
          )}
        </h3>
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
            ACCOUNTS / CLIENT LEDGER
          </span>

          <h1>Client Ledger</h1>

          <p>
            Track client transactions and balances.
          </p>
        </div>

        <Link
          to="/accounts"
          className="map-primary"
        >
          <Wallet size={18} />
          Manage Accounts
        </Link>
      </header>

      <div className="map-stats">

        <div className="map-stat">
          <div className="map-stat-icon purple">
            <BookOpen size={23} />
          </div>
          <span>Opening Balance</span>
          <strong>{money(periodOpening)}</strong>
        </div>

        <div className="map-stat">
          <div className="map-stat-icon orange">
            <ArrowUpRight size={23} />
          </div>
          <span>Total Debit</span>
          <strong>{money(totalDebit)}</strong>
        </div>

        <div className="map-stat">
          <div className="map-stat-icon green">
            <ArrowDownLeft size={23} />
          </div>
          <span>Total Credits</span>
          <strong>{money(totalCredit)}</strong>
        </div>

        <div className="map-stat">
          <div className="map-stat-icon blue">
            <IndianRupee size={23} />
          </div>
          <span>Period Closing Balance</span>
          <strong>{money(closingBalance)}</strong>
        </div>

      </div>

      {error && (
        <div className="map-error" role="alert">
          {error}
        </div>
      )}


      {success && (
        <div className="ml-success" role="status">
          {success}
        </div>
      )}

      {account && !loading && !error && (
        <div className="ml-summary">
          <div>
            <span>Client Account</span>
            <strong>{account.customerName}</strong>
            <small>{account.accountNo}</small>
          </div>

          <div>
            <span>Outstanding Amount</span>
            <strong className="ml-due">
              {money(outstanding)}
            </strong>
          </div>

          <div>
            <span>Advance Balance</span>
            <strong className="ml-paid">
              {money(advance)}
            </strong>
          </div>

          <div className="ml-actions">
            <button
              type="button"
              className="map-primary"
              disabled={saving}
              onClick={() => openEntry("Credit")}
            >
              <ArrowDownLeft size={17} />
              Record Payment
            </button>

            <button
              type="button"
              className="map-outline"
              disabled={saving}
              onClick={() => openEntry("Debit")}
            >
              <ArrowUpRight size={17} />
              Add Debit
            </button>
          </div>
        </div>
      )}
<section className="map-card map-filter-card">

        <h2>Ledger Filters</h2>

        <div className="map-filter-grid">

          <label>
            Select Client Account

            <select
              value={selectedId}
              onChange={(e) =>
                setSelectedId(e.target.value)
              }
              disabled={loading}
            >
              <option value="">
                Select Client
              </option>

              {accounts.map((item) => (
                <option
                  key={item.id}
                  value={item.id}
                >
                  {item.customerName} — {item.accountNo}
                </option>
              ))}
            </select>
          </label>

          <label>
            From Date

            <input
              type="date"
              value={from}
              onChange={(e) =>
                setFrom(e.target.value)
              }
            />
          </label>

          <label>
            To Date

            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) =>
                setTo(e.target.value)
              }
            />
          </label>

          <button
            className="map-outline"
            onClick={() => {
              setFrom("");
              setTo("");
            }}
          >
            Clear Filters
          </button>

        </div>

        {invalidRange && (
          <p className="map-error">
            To Date must not be before From Date.
          </p>
        )}

      </section>

      <section className="map-card">

        <div className="map-toolbar">
          <div>
            <h2>Client Ledger Statement</h2>

            <p>
              {account
                ? account.customerName
                : "Select a client account"}
            </p>
          </div>

          <div className="map-tools">

            <button
              className="map-outline"
              onClick={load}
              disabled={loading}
            >
              <RefreshCw size={17} />
              Refresh
            </button>

            <button
              className="map-outline"
              onClick={exportLedger}
              disabled={
                !account || invalidRange ||
                loading || Boolean(error)
              }
            >
              <Download size={17} />
              Export
            </button>

            <button
              className="map-primary"
              onClick={printLedger}
              disabled={
                !account || invalidRange ||
                loading || Boolean(error)
              }
            >
              <Printer size={17} />
              Print Ledger
            </button>

          </div>
        </div>


        <div className="ml-filters">

          <label>
            Search Transactions

            <input
              placeholder="Reference, remarks or payment mode..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </label>

          <label>
            Transaction Type

            <select
              value={transactionType}
              onChange={e =>
                setTransactionType(e.target.value)
              }
            >
              <option value="">All Transactions</option>
              <option value="Credit">Credit</option>
              <option value="Debit">Debit</option>
            </select>
          </label>

          <button
            type="button"
            className="map-outline"
            onClick={() => {
              setSearch("");
              setTransactionType("");
            }}
          >
            Reset Search
          </button>

        </div>

        <p className="ml-note">
          Showing {visibleRows.length} of {filtered.length}
          {" "}transactions in the selected period.
          Balances, totals, print and CSV include the
          complete selected date period.
        </p>
<div className="map-table-wrap">
          <table className="map-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Reference</th>
                <th>Payment Mode</th>
                <th>Debit</th>
                <th>Credit</th>
                <th>Balance</th>
              </tr>
            </thead>

            <tbody>
              {account && !invalidRange &&
                !loading && !error && (
                  <tr>
                    <td>{from || "—"}</td>
                    <td>Opening Balance</td>
                    <td>—</td>
                    <td>—</td>
                    <td>—</td>
                    <td>—</td>
                    <td>
                      <strong>
                        {money(periodOpening)}
                      </strong>
                    </td>
                  </tr>
                )}

              {!loading && !error &&
                visibleRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.date}</td>

                    <td>
                      {row.remarks ||
                        (row.type === "Credit"
                          ? "Payment Received"
                          : "Charge / Debit")}
                    </td>

                    <td>{row.reference || "—"}</td>

                    <td>{row.paymentMode || "—"}</td>

                    <td className="map-debit">
                      {money(row.debit)}
                    </td>

                    <td className="map-credit">
                      {money(row.credit)}
                    </td>

                    <td>
                      <strong>
                        {money(row.balance)}
                      </strong>
                    </td>
                  </tr>
                ))}

              {(!account || loading || error ||
                invalidRange ||
                visibleRows.length === 0) && (
                <tr>
                  <td
                    colSpan={7}
                    className="map-empty"
                  >
                    <Users size={35} />

                    <p>
                      {loading
                        ? "Loading accounts..."
                        : error
                        ? "Unable to load ledger."
                        : invalidRange
                        ? "Invalid date range."
                        : !account
                        ? "Select a client to view ledger"
                        : "No matching transactions"}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>

            {account && !invalidRange &&
              !loading && !error && (
                <tfoot>
                  <tr>
                    <td colSpan={4}>
                      Closing Balance
                    </td>

                    <td>{money(totalDebit)}</td>
                    <td>{money(totalCredit)}</td>

                    <td>
                      {money(
                        periodOpening +
                        totalDebit -
                        totalCredit
                      )}
                    </td>
                  </tr>
                </tfoot>
              )}

          </table>
        </div>

      </section>

      {entry && (
        <div className="ml-overlay">
          <section
            className="ml-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Ledger Transaction"
          >
            <header>
              <div>
                <h2>
                  {entry.type === "Credit"
                    ? "Record Payment"
                    : "Add Debit Charge"}
                </h2>

                <p>{entry.customerName}</p>
              </div>

              <button
                type="button"
                className="map-outline"
                disabled={saving}
                onClick={() => setEntry(null)}
              >
                Close
              </button>
            </header>

            {entryError && (
              <div className="map-error" role="alert">
                {entryError}
              </div>
            )}

            <form onSubmit={saveEntry}>
              <fieldset disabled={saving}>
                <div className="ml-form-grid">

                  <label>
                    Transaction Date *
                    <input
                      type="date"
                      name="date"
                      value={entry.date}
                      onChange={updateEntry}
                      required
                    />
                  </label>

                  <label>
                    Amount (INR) *
                    <input
                      type="number"
                      name="amount"
                      min="0.01"
                      step="0.01"
                      value={entry.amount}
                      onChange={updateEntry}
                      required
                    />
                  </label>

                  <label>
                    Transaction Type
                    <input
                      value={entry.type}
                      readOnly
                    />
                  </label>

                  <label>
                    Payment Mode
                    <select
                      name="paymentMode"
                      value={entry.paymentMode}
                      onChange={updateEntry}
                    >
                      <option>Cash</option>
                      <option>UPI</option>
                      <option>Bank Transfer</option>
                      <option>Card</option>
                      <option>Other</option>
                    </select>
                  </label>

                  <label className="ml-full">
                    Reference Number
                    <input
                      name="reference"
                      value={entry.reference}
                      onChange={updateEntry}
                      placeholder="Invoice or payment reference"
                    />
                  </label>

                  <label className="ml-full">
                    Remarks
                    <textarea
                      name="remarks"
                      rows={3}
                      value={entry.remarks}
                      onChange={updateEntry}
                    />
                  </label>

                </div>
              </fieldset>

              <div className="ml-preview">
                <span>Transaction Amount</span>
                <strong>{money(entry.amount)}</strong>
              </div>

              <p className="ml-note">
                This records a ledger transaction only.
                It does not automatically update invoice
                payment status or transfer money.
              </p>

              <div className="ml-actions">
                <button
                  type="button"
                  className="map-outline"
                  disabled={saving}
                  onClick={() => setEntry(null)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="map-primary"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : "Save Transaction"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
</div>
  );
}
