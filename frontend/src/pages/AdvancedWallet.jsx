import { useCallback, useEffect, useState } from "react";
import {
  Wallet, RefreshCw, Search, Download,
  CheckCircle2, Clock3, XCircle, Users
} from "lucide-react";
import "./advancedWallet.css";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const BASE = `${API}/api/administration/wallet`;

const money = value =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR"
  }).format(Number(value || 0));

function dateKey(value) {
  const d = new Date(value);
  if (!value || Number.isNaN(d.getTime())) return "";
  return new Date(
    d.getTime() - d.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10);
}

async function request(path = "", options = {}) {
  const token = sessionStorage.getItem("me_token");

  if (!token) throw new Error("Admin login required.");

  const response = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    }
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Wallet request failed.");
  }

  return data;
}

function exportCSV(items) {
  const escape = value => {
    let text = String(value ?? "");
    if (/^\s*[=+\-@]/.test(text)) text = "'" + text;
    return `"${text.replace(/"/g, '""')}"`;
  };

  const rows = [
    ["Request ID", "Client", "Date", "Reference",
     "Amount", "Status", "Admin Remarks"],
    ...items.map(r => [
      r.id, r.company_name, dateKey(r.created_at),
      r.payment_reference, r.amount,
      r.status, r.admin_remarks
    ])
  ];

  const blob = new Blob([
    "\uFEFF",
    rows.map(row => row.map(escape).join(",")).join("\r\n")
  ], { type: "text/csv;charset=utf-8" });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "mumbai-express-recharges.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function AdvancedWallet() {
  const [wallets, setWallets] = useState([]);
  const [recharges, setRecharges] = useState([]);
  const [tab, setTab] = useState("recharges");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [review, setReview] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [verified, setVerified] = useState(false);

  const load = useCallback(async signal => {
    setLoading(true);
    setLoaded(false);
    setError("");

    try {
      const [w, r] = await Promise.all([
        request("", { signal }),
        request("/recharge-requests", { signal })
      ]);

      if (signal?.aborted) return;

      setWallets(Array.isArray(w.wallets) ? w.wallets : []);
      setRecharges(Array.isArray(r.recharges) ? r.recharges : []);
      setLoaded(true);
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const total = wallets.reduce(
    (sum, w) => sum + Number(w.balance || 0), 0
  );

  const pending = recharges.filter(r => r.status === "Pending");
  const approved = recharges.filter(r => r.status === "Approved");

  const q = search.trim().toLowerCase();

  const matches = values =>
    values.some(v => String(v ?? "").toLowerCase().includes(q));

  const visibleWallets = wallets.filter(w =>
    matches([w.client_id, w.company_name, w.email])
  );

  const visibleRecharges = recharges.filter(r => {
    const date = dateKey(r.created_at);

    return matches([
      r.id, r.company_name, r.client_email,
      r.payment_reference
    ]) &&
    (status === "All" || r.status === status) &&
    (!from || date >= from) &&
    (!to || date <= to);
  });

  function openReview(item, nextStatus) {
    setReview({ item, nextStatus });
    setRemarks("");
    setVerified(false);
    setError("");
    setMessage("");
  }

  async function submitReview(event) {
    event.preventDefault();

    if (!review || saving) return;

    if (
      review.nextStatus === "Approved" &&
      (!verified || !remarks.trim())
    ) {
      setError("Payment verification and remarks are required.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const data = await request(
        `/recharge-requests/${review.item.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: review.nextStatus,
            admin_remarks: remarks.trim(),
            payment_verified: verified
          })
        }
      );

      setReview(null);
      setMessage(data.message);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="maw-panel">
      <header className="maw-header">
        <div>
          <h2>Client Wallet Management</h2>
          <p>Database-backed client balances and recharge approvals</p>
        </div>
        <button
          onClick={() => load()}
          disabled={loading || saving}
        >
          <RefreshCw size={16}/> Refresh
        </button>
      </header>

      {error && <div className="maw-error" role="alert">{error}</div>}
      {message && <div className="maw-success">{message}</div>}

      <div className="maw-stats">
        {[
          [Wallet, "Total Client Balance", money(total)],
          [Users, "Client Accounts", wallets.length],
          [Clock3, "Pending Requests", pending.length],
          [CheckCircle2, "Approved Requests", approved.length]
        ].map(([Icon, label, value]) => (
          <div key={label}>
            <Icon size={23}/>
            <span>{label}</span>
            <strong>{loaded ? value : "—"}</strong>
          </div>
        ))}
      </div>

      <div className="maw-tabs">
        <button
          className={tab === "recharges" ? "active" : ""}
          onClick={() => {
            setTab("recharges");
            setSearch("");
          }}
        >
          Recharge Requests
        </button>
        <button
          className={tab === "wallets" ? "active" : ""}
          onClick={() => {
            setTab("wallets");
            setSearch("");
          }}
        >
          Client Wallets
        </button>
      </div>

      <div className="maw-filters">
        <label>
          <span>Search</span>
          <div className="maw-search">
            <Search size={17}/>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Client, ID or reference..."
            />
          </div>
        </label>

        {tab === "recharges" && <>
          <label>
            <span>Status</span>
            <select
              value={status}
              onChange={e => setStatus(e.target.value)}
            >
              {["All", "Pending", "Approved", "Rejected"].map(s =>
                <option key={s}>{s}</option>
              )}
            </select>
          </label>
          <label>
            <span>From Date</span>
            <input type="date" value={from}
              onChange={e => setFrom(e.target.value)}/>
          </label>
          <label>
            <span>To Date</span>
            <input type="date" value={to} min={from || undefined}
              onChange={e => setTo(e.target.value)}/>
          </label>
          <button
            disabled={!loaded || !visibleRecharges.length}
            onClick={() => exportCSV(visibleRecharges)}
          >
            <Download size={16}/> Export CSV
          </button>
        </>}

        <button onClick={() => {
          setSearch("");
          setStatus("All");
          setFrom("");
          setTo("");
        }}>Reset</button>
      </div>

      {loading ? (
        <p className="maw-empty">Loading wallet data...</p>
      ) : !loaded ? (
        <p className="maw-empty">Wallet data unavailable.</p>
      ) : (
        <div className="maw-table-wrap">
          {tab === "wallets" ? (
            <table>
              <thead><tr>
                <th>Client ID</th>
                <th>Company</th>
                <th>Email</th>
                <th>Wallet Balance</th>
              </tr></thead>
              <tbody>
                {visibleWallets.map(w => (
                  <tr key={w.client_id}>
                    <td>#{w.client_id}</td>
                    <td>{w.company_name}</td>
                    <td>{w.email}</td>
                    <td className="maw-money">{money(w.balance)}</td>
                  </tr>
                ))}
                {!visibleWallets.length && (
                  <tr><td colSpan={4}>No clients found.</td></tr>
                )}
              </tbody>
            </table>
          ) : (
            <table>
              <thead><tr>
                <th>Request ID</th>
                <th>Client</th>
                <th>Date</th>
                <th>Payment Reference</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Action / Remarks</th>
              </tr></thead>
              <tbody>
                {visibleRecharges.map(r => (
                  <tr key={r.id}>
                    <td>#{r.id}</td>
                    <td>
                      <strong>{r.company_name}</strong>
                      <small>{r.client_email}</small>
                    </td>
                    <td>{dateKey(r.created_at)}</td>
                    <td>{r.payment_reference}</td>
                    <td className="maw-money">{money(r.amount)}</td>
                    <td>
                      <span className={`maw-status ${r.status.toLowerCase()}`}>
                        {r.status}
                      </span>
                    </td>
                    <td>
                      {r.status === "Pending" ? (
                        <div className="maw-actions">
                          <button disabled={saving}
                            className="maw-approve"
                            onClick={() => openReview(r, "Approved")}>
                            Approve
                          </button>
                          <button disabled={saving}
                            className="maw-reject"
                            onClick={() => openReview(r, "Rejected")}>
                            Reject
                          </button>
                        </div>
                      ) : r.admin_remarks || "Reviewed"}
                    </td>
                  </tr>
                ))}
                {!visibleRecharges.length && (
                  <tr><td colSpan={7}>No recharge requests found.</td></tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      )}

      {review && (
        <div className="maw-overlay">
          <form className="maw-modal" onSubmit={submitReview}>
            <h2>{review.nextStatus === "Approved"
              ? "Verify & Approve Recharge"
              : "Reject Recharge"}</h2>

            <p>{review.item.company_name}</p>
            <h2>{money(review.item.amount)}</h2>
            <p>Reference: {review.item.payment_reference}</p>

            {error && <div className="maw-error">{error}</div>}

            {review.nextStatus === "Approved" && (
              <label className="maw-verification">
                <input
                  type="checkbox"
                  checked={verified}
                  onChange={e => setVerified(e.target.checked)}
                  required
                />
                I have independently verified receipt of this payment
                and confirmed it has not already been credited.
              </label>
            )}

            <label>
              Admin Remarks
              <textarea
                rows={4}
                maxLength={2000}
                value={remarks}
                required={review.nextStatus === "Approved"}
                onChange={e => setRemarks(e.target.value)}
                placeholder="Enter verification details or rejection reason"
              />
            </label>

            <div className="maw-actions">
              <button type="button" disabled={saving}
                onClick={() => setReview(null)}>
                Cancel
              </button>
              <button type="submit" disabled={saving}
                className={review.nextStatus === "Approved"
                  ? "maw-approve" : "maw-reject"}>
                {saving ? "Processing..." : "Confirm"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
