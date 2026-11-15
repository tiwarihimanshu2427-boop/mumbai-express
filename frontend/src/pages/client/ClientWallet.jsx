
import { useCallback, useEffect, useState } from "react";
import {
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  RefreshCw,
  Search,
  IndianRupee,
  Clock3,
  X,
  ReceiptText
} from "lucide-react";

import "./clientWallet.css";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR"
  }).format(Number(value) || 0);

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-IN");
};

const initialRecharge = {
  amount: "",
  payment_reference: "",
  remarks: ""
};

export default function ClientWallet() {
  const [wallet, setWallet] = useState({
    balance: 0,
    total_credit: 0,
    total_debit: 0
  });

  const [transactions, setTransactions] = useState([]);
  const [recharges, setRecharges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showRecharge, setShowRecharge] = useState(false);
  const [recharge, setRecharge] = useState(initialRecharge);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const token = () =>
    sessionStorage.getItem("me_client_token");

  const loadWallet = useCallback(async (signal) => {
    setLoading(true);
    setError("");

    try {
      if (!token()) {
        throw new Error("Client login required.");
      }

      const response = await fetch(
        `${API}/api/client/wallet`,
        {
          headers: {
            Authorization: `Bearer ${token()}`
          },
          signal
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to load wallet."
        );
      }

      if (!signal?.aborted) {
        setWallet({
          balance: Number(data.wallet?.balance || 0),
          total_credit: Number(
            data.wallet?.total_credit || 0
          ),
          total_debit: Number(
            data.wallet?.total_debit || 0
          )
        });

        setTransactions(
          Array.isArray(data.transactions)
            ? data.transactions
            : []
        );

        setRecharges(
          Array.isArray(data.recharges)
            ? data.recharges
            : []
        );
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(err.message || "Unable to load wallet.");
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    loadWallet(controller.signal);

    return () => controller.abort();
  }, [loadWallet]);

  async function submitRecharge(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const amount = Number(recharge.amount);

      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error("Enter a valid amount.");
      }

      if (!recharge.payment_reference.trim()) {
        throw new Error("Payment reference is required.");
      }

      const response = await fetch(
        `${API}/api/client/wallet/recharge-requests`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token()}`
          },
          body: JSON.stringify({
            amount,
            payment_reference:
              recharge.payment_reference.trim(),
            remarks: recharge.remarks.trim()
          })
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Recharge request failed."
        );
      }

      setMessage(
        "Recharge request submitted. Balance will update after payment verification and admin approval."
      );

      setRecharge(initialRecharge);
      setShowRecharge(false);

      await loadWallet();
    } catch (err) {
      setError(err.message || "Unable to submit request.");
    } finally {
      setSaving(false);
    }
  }

  const filtered = transactions.filter((transaction) => {
    const keyword = search.trim().toLowerCase();

    const matchesSearch = [
      transaction.reference,
      transaction.description,
      transaction.type,
      transaction.id
    ].some((value) =>
      String(value ?? "").toLowerCase().includes(keyword)
    );

    const matchesFilter =
      filter === "All" ||
      String(transaction.type || "").toLowerCase() ===
        filter.toLowerCase();

    return matchesSearch && matchesFilter;
  });

  return (
    <div className="cw-page">
      <div className="cw-header">
        <div>
          <h1>My Wallet</h1>
          <p>
            Manage your Mumbai Express wallet and
            transaction history.
          </p>
        </div>

        <div className="cw-header-actions">
          <button
            className="cw-refresh"
            onClick={() => loadWallet()}
            disabled={loading}
          >
            <RefreshCw size={17} />
            Refresh
          </button>

          <button
            className="cw-primary"
            onClick={() => setShowRecharge((value) => !value)}
          >
            {showRecharge
              ? <X size={17} />
              : <Plus size={17} />}
            {showRecharge
              ? "Close"
              : "Recharge Request"}
          </button>
        </div>
      </div>

      {error && (
        <div className="cw-error" role="alert">{error}</div>
      )}

      {message && (
        <div className="cw-success">{message}</div>
      )}

      <div className="cw-balance-card">
        <div className="cw-balance-top">
          <span>Available Wallet Balance</span>
          <Wallet size={27} />
        </div>

        <h2>{money(wallet.balance)}</h2>

        <p>
          Wallet funds are updated only after
          verified transactions.
        </p>
      </div>

      <div className="cw-stats">
        <div className="cw-stat">
          <ArrowDownLeft size={23} />
          <span>Total Credit</span>
          <strong>{money(wallet.total_credit)}</strong>
        </div>

        <div className="cw-stat">
          <ArrowUpRight size={23} />
          <span>Total Debit</span>
          <strong>{money(wallet.total_debit)}</strong>
        </div>

        <div className="cw-stat">
          <ReceiptText size={23} />
          <span>Total Transactions</span>
          <strong>{transactions.length}</strong>
        </div>

        <div className="cw-stat">
          <Clock3 size={23} />
          <span>Pending Recharge Requests</span>
          <strong>
            {recharges.filter(
              (item) => item.status === "Pending"
            ).length}
          </strong>
        </div>
      </div>

      {showRecharge && (
        <form
          className="cw-panel cw-recharge"
          onSubmit={submitRecharge}
        >
          <h2>Submit Recharge Request</h2>

          <p className="cw-note">
            Submit a reference for a payment already
            made through an authorized Mumbai Express
            payment channel. This form does not process
            payments or automatically credit your wallet.
          </p>

          <div className="cw-form-grid">
            <label>
              Amount (₹)
              <input
                type="number"
                min="1"
                max="10000000"
                step="0.01"
                required
                value={recharge.amount}
                onChange={(event) =>
                  setRecharge((previous) => ({
                    ...previous,
                    amount: event.target.value
                  }))
                }
                placeholder="Enter amount"
              />
            </label>

            <label>
              Payment Reference / UTR
              <input
                required
                maxLength={100}
                value={recharge.payment_reference}
                onChange={(event) =>
                  setRecharge((previous) => ({
                    ...previous,
                    payment_reference: event.target.value
                  }))
                }
                placeholder="Enter transaction reference"
              />
            </label>

            <label className="cw-wide">
              Remarks (Optional)
              <textarea
                rows={3}
                maxLength={1000}
                value={recharge.remarks}
                onChange={(event) =>
                  setRecharge((previous) => ({
                    ...previous,
                    remarks: event.target.value
                  }))
                }
                placeholder="Additional information"
              />
            </label>
          </div>

          <button
            type="submit"
            className="cw-primary"
            disabled={saving}
          >
            {saving ? "Submitting..." : "Submit Request"}
          </button>
        </form>
      )}

      <section className="cw-panel">
        <div className="cw-section-header">
          <h2>Transaction History</h2>

          <div className="cw-filters">
            <div className="cw-search">
              <Search size={17} />
              <input
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search transactions..."
              />
            </div>

            <select
              value={filter}
              onChange={(event) =>
                setFilter(event.target.value)
              }
            >
              <option>All</option>
              <option>Credit</option>
              <option>Debit</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="cw-empty">
            Loading wallet transactions...
          </div>
        ) : filtered.length === 0 ? (
          <div className="cw-empty">
            <IndianRupee size={36} />
            <h3>No transactions found</h3>
            <p>
              Your verified wallet transactions
              will appear here.
            </p>
          </div>
        ) : (
          <div className="cw-table-wrap">
            <table className="cw-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Reference</th>
                  <th>Description</th>
                  <th>Type</th>
                  <th>Amount</th>
                </tr>
              </thead>

              <tbody>
                {filtered.map((transaction) => {
                  const isCredit =
                    String(transaction.type).toLowerCase() ===
                    "credit";

                  return (
                    <tr key={transaction.id}>
                      <td>
                        {formatDate(transaction.created_at)}
                      </td>

                      <td>
                        {transaction.reference || "—"}
                      </td>

                      <td>
                        {transaction.description || "—"}
                      </td>

                      <td>
                        <span
                          className={
                            isCredit
                              ? "cw-type-credit"
                              : "cw-type-debit"
                          }
                        >
                          {transaction.type}
                        </span>
                      </td>

                      <td
                        className={
                          isCredit
                            ? "cw-amount-credit"
                            : "cw-amount-debit"
                        }
                      >
                        {isCredit ? "+" : "−"}
                        {money(transaction.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="cw-panel">
        <h2>Recharge Request History</h2>

        {recharges.length === 0 ? (
          <div className="cw-empty">
            No recharge requests yet.
          </div>
        ) : (
          <div className="cw-table-wrap">
            <table className="cw-table">
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Date</th>
                  <th>Reference</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {recharges.map((item) => (
                  <tr key={item.id}>
                    <td>#{item.id}</td>
                    <td>{formatDate(item.created_at)}</td>
                    <td>{item.payment_reference}</td>
                    <td>{money(item.amount)}</td>
                    <td>
                      <span className={`cw-status cw-${String(
                        item.status || ""
                      ).toLowerCase()}`}>
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
