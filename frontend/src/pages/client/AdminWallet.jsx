
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Wallet, IndianRupee, Clock3, CheckCircle2,
  XCircle, Search, RefreshCw, Eye, ArrowLeft,
  Building2, CreditCard, ShieldCheck
} from "lucide-react";
import "./adminWallet.css";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const money = value =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR"
  }).format(Number(value) || 0);

const formatDate = value => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-IN");
};

const statuses = ["All", "Pending", "Approved", "Rejected"];

export default function AdminWallet() {
  const [wallets, setWallets] = useState([]);
  const [recharges, setRecharges] = useState([]);
  const [activeTab, setActiveTab] = useState("recharges");
  const [selected, setSelected] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [verified, setVerified] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const request = useCallback(async (path, options = {}) => {
    const token = sessionStorage.getItem("me_token");

    if (!token) throw new Error("Admin login required.");

    const response = await fetch(`${API}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...options.headers
      }
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Request failed.");
    }

    return data;
  }, []);

  const loadData = useCallback(async (signal) => {
    setLoading(true);
    setError("");

    try {
      const [walletData, rechargeData] = await Promise.all([
        request("/api/administration/wallet", { signal }),
        request("/api/administration/wallet/recharge-requests", {
          signal
        })
      ]);

      if (!signal?.aborted) {
        setWallets(
          Array.isArray(walletData.wallets)
            ? walletData.wallets
            : []
        );

        setRecharges(
          Array.isArray(rechargeData.recharges)
            ? rechargeData.recharges
            : []
        );
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(err.message);
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const stats = useMemo(() => ({
    totalBalance: wallets.reduce(
      (sum, wallet) => sum + Number(wallet.balance || 0), 0
    ),
    pending: recharges.filter(r => r.status === "Pending").length,
    approved: recharges.filter(r => r.status === "Approved").length,
    rejected: recharges.filter(r => r.status === "Rejected").length
  }), [wallets, recharges]);

  const filteredRecharges = recharges.filter(item => {
    const keyword = search.toLowerCase().trim();

    const matchesSearch = [
      item.id,
      item.company_name,
      item.client_email,
      item.payment_reference
    ].some(value =>
      String(value ?? "").toLowerCase().includes(keyword)
    );

    return matchesSearch &&
      (filter === "All" || item.status === filter);
  });

  const filteredWallets = wallets.filter(item => {
    const keyword = search.toLowerCase().trim();

    return [
      item.client_id,
      item.company_name,
      item.email
    ].some(value =>
      String(value ?? "").toLowerCase().includes(keyword)
    );
  });

  function openRecharge(item) {
    setSelected(item);
    setRemarks(item.admin_remarks || "");
    setVerified(false);
    setError("");
    setNotice("");
  }

  async function reviewRecharge(status) {
    if (!selected || selected.status !== "Pending") return;

    if (status === "Approved" && !verified) {
      setError("Confirm independent payment verification first.");
      return;
    }

    if (status === "Approved" && !remarks.trim()) {
      setError("Enter payment verification details.");
      return;
    }

    const action = status === "Approved" ? "approve" : "reject";

    if (!window.confirm(
      `Are you sure you want to ${action} recharge #${selected.id}?`
    )) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await request(
        `/api/administration/wallet/recharge-requests/${selected.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status,
            admin_remarks: remarks.trim()
          })
        }
      );

      setSelected(null);
      setRemarks("");
      setVerified(false);
      await loadData();
      setNotice(`Recharge request ${status.toLowerCase()} successfully.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="aw-page">
      <div className="aw-header">
        <div>
          <h1>Wallet Management</h1>
          <p>Manage client balances and recharge verification.</p>
        </div>

        <button
          className="aw-outline"
          onClick={() => loadData()}
          disabled={loading || saving}
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      {error && <div className="aw-error" role="alert">{error}</div>}
      {notice && <div className="aw-success">{notice}</div>}

      <div className="aw-stats">
        {[
          ["Total Wallet Balance", money(stats.totalBalance), Wallet],
          ["Pending Requests", stats.pending, Clock3],
          ["Approved Requests", stats.approved, CheckCircle2],
          ["Rejected Requests", stats.rejected, XCircle]
        ].map(([label, value, Icon]) => (
          <div className="aw-stat" key={label}>
            <Icon size={23} />
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      {selected ? (
        <section className="aw-panel">
          <button
            className="aw-outline"
            onClick={() => setSelected(null)}
          >
            <ArrowLeft size={17} />
            Back to Wallet Management
          </button>

          <div className="aw-detail-heading">
            <div>
              <h2>Recharge Request #{selected.id}</h2>
              <p>{selected.company_name || "Client"}</p>
            </div>
            <span className={`aw-status aw-${selected.status.toLowerCase()}`}>
              {selected.status}
            </span>
          </div>

          <div className="aw-detail-grid">
            {[
              ["Client", selected.company_name],
              ["Client Email", selected.client_email],
              ["Recharge Amount", money(selected.amount)],
              ["Payment Reference", selected.payment_reference],
              ["Requested At", formatDate(selected.created_at)],
              ["Status", selected.status],
              ["Client Remarks", selected.remarks]
            ].map(([label, value]) => (
              <div className="aw-detail-field" key={label}>
                <span>{label}</span>
                <strong>{value || "—"}</strong>
              </div>
            ))}
          </div>

          <div className="aw-review">
            <h3>Admin Verification</h3>

            <p>
              Verify that the payment was actually received in the
              business bank account or payment provider before approval.
              A submitted reference alone is not proof of payment.
            </p>

            <label>
              Admin Remarks / Verification Details
              <textarea
                rows={4}
                maxLength={1000}
                value={remarks}
                disabled={saving || selected.status !== "Pending"}
                onChange={event => setRemarks(event.target.value)}
                placeholder="Enter verified payment details or rejection reason..."
              />
            </label>

            {selected.status === "Pending" && (
              <>
                <label className="aw-confirm">
                  <input
                    type="checkbox"
                    checked={verified}
                    disabled={saving}
                    onChange={event =>
                      setVerified(event.target.checked)
                    }
                  />
                  <span>
                    I have independently verified the payment reference
                    and amount against the actual received payment.
                  </span>
                </label>

                <div className="aw-review-actions">
                  <button
                    className="aw-reject"
                    disabled={saving}
                    onClick={() => reviewRecharge("Rejected")}
                  >
                    <XCircle size={17} />
                    Reject
                  </button>

                  <button
                    className="aw-primary"
                    disabled={saving || !verified || !remarks.trim()}
                    onClick={() => reviewRecharge("Approved")}
                  >
                    <ShieldCheck size={17} />
                    {saving ? "Processing..." : "Approve Recharge"}
                  </button>
                </div>
              </>
            )}
          </div>
        </section>
      ) : (
        <section className="aw-panel">
          <div className="aw-tabs">
            <button
              className={activeTab === "recharges" ? "active" : ""}
              onClick={() => setActiveTab("recharges")}
            >
              <CreditCard size={17} />
              Recharge Requests
            </button>

            <button
              className={activeTab === "wallets" ? "active" : ""}
              onClick={() => setActiveTab("wallets")}
            >
              <Building2 size={17} />
              Client Wallets
            </button>
          </div>

          <div className="aw-toolbar">
            <div className="aw-search">
              <Search size={18} />
              <input
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="Search client, reference or ID..."
              />
            </div>

            {activeTab === "recharges" && (
              <select
                value={filter}
                onChange={event => setFilter(event.target.value)}
              >
                {statuses.map(status => (
                  <option key={status} value={status}>
                    {status === "All" ? "All Statuses" : status}
                  </option>
                ))}
              </select>
            )}
          </div>

          {loading ? (
            <div className="aw-empty">Loading wallet records...</div>
          ) : activeTab === "recharges" ? (
            filteredRecharges.length === 0 ? (
              <div className="aw-empty">
                <CreditCard size={36} />
                <h3>No recharge requests found</h3>
              </div>
            ) : (
              <div className="aw-table-wrap">
                <table className="aw-table">
                  <thead>
                    <tr>
                      <th>Request ID</th>
                      <th>Client</th>
                      <th>Payment Reference</th>
                      <th>Amount</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRecharges.map(item => (
                      <tr key={item.id}>
                        <td>#{item.id}</td>
                        <td>
                          <strong>{item.company_name || "Client"}</strong>
                          <small>{item.client_email || "—"}</small>
                        </td>
                        <td>{item.payment_reference}</td>
                        <td><strong>{money(item.amount)}</strong></td>
                        <td>{formatDate(item.created_at)}</td>
                        <td>
                          <span className={`aw-status aw-${item.status.toLowerCase()}`}>
                            {item.status}
                          </span>
                        </td>
                        <td>
                          <button
                            className="aw-outline"
                            onClick={() => openRecharge(item)}
                          >
                            <Eye size={15} />
                            Review
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : (
            filteredWallets.length === 0 ? (
              <div className="aw-empty">
                <Wallet size={36} />
                <h3>No client wallets found</h3>
              </div>
            ) : (
              <div className="aw-table-wrap">
                <table className="aw-table">
                  <thead>
                    <tr>
                      <th>Client ID</th>
                      <th>Company Name</th>
                      <th>Email</th>
                      <th>Wallet Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredWallets.map(item => (
                      <tr key={item.client_id}>
                        <td>#{item.client_id}</td>
                        <td><strong>{item.company_name}</strong></td>
                        <td>{item.email}</td>
                        <td className="aw-balance">
                          <IndianRupee size={15} />
                          {money(item.balance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}
        </section>
      )}
    </div>
  );
}
