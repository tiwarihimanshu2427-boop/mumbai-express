
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CreditCard,
  CheckCircle2,
  Clock3,
  XCircle,
  Search,
  RefreshCw,
  Download,
  Eye,
  ArrowLeft,
  Receipt,
  IndianRupee,
  ShieldCheck
} from "lucide-react";

import "./clientPayments.css";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const STATUS_OPTIONS = [
  "All",
  "Success",
  "Pending",
  "Failed",
  "Refunded"
];

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR"
  }).format(Number(value) || 0);

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function csvCell(value) {
  const text = String(value ?? "");
  const safe = /^\s*[=+\-@\t\r]/.test(text)
    ? `'${text}`
    : text;

  return `"${safe.replace(/"/g, '""')}"`;
}

export default function ClientPayments() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");

  const loadPayments = useCallback(async (signal) => {
    setLoading(true);
    setError("");

    try {
      const token = sessionStorage.getItem("me_client_token");

      if (!token) {
        throw new Error("Client login required.");
      }

      const response = await fetch(
        `${API}/api/client/payments`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          },
          signal
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to load payments."
        );
      }

      if (!signal?.aborted) {
        setPayments(
          Array.isArray(data.payments)
            ? data.payments
            : []
        );
      }
    } catch (err) {
      if (err.name !== "AbortError" && !signal?.aborted) {
        setError(err.message || "Unable to load payments.");
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    loadPayments(controller.signal);

    return () => controller.abort();
  }, [loadPayments]);

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return payments.filter((payment) => {
      const matchesSearch = [
        payment.payment_id,
        payment.transaction_id,
        payment.reference,
        payment.awb,
        payment.description,
        payment.payment_method
      ].some((value) =>
        String(value ?? "").toLowerCase().includes(keyword)
      );

      const matchesStatus =
        filter === "All" ||
        String(payment.status || "").toLowerCase() ===
          filter.toLowerCase();

      return matchesSearch && matchesStatus;
    });
  }, [payments, search, filter]);

  const stats = useMemo(() => {
    const total = (status) =>
      payments
        .filter(
          (item) =>
            String(item.status || "").toLowerCase() ===
            status.toLowerCase()
        )
        .reduce(
          (sum, item) => sum + Number(item.amount || 0),
          0
        );

    return {
      count: payments.length,
      successful: total("Success"),
      pending: total("Pending"),
      failed: payments.filter(
        (item) =>
          String(item.status || "").toLowerCase() === "failed"
      ).length
    };
  }, [payments]);

  function exportCSV() {
    if (!filtered.length) return;

    const rows = [
      [
        "Payment ID",
        "Transaction ID",
        "Reference",
        "Date",
        "AWB",
        "Method",
        "Amount",
        "Status",
        "Description"
      ],
      ...filtered.map((payment) => [
        payment.payment_id || payment.id,
        payment.transaction_id || "",
        payment.reference || "",
        payment.created_at || "",
        payment.awb || "",
        payment.payment_method || "",
        payment.amount || 0,
        payment.status || "",
        payment.description || ""
      ])
    ];

    const csv = rows
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "mumbai-express-payments.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  }

  const summaryCards = [
    {
      label: "Total Payments",
      value: stats.count,
      icon: CreditCard,
      className: "total"
    },
    {
      label: "Successful Amount",
      value: money(stats.successful),
      icon: CheckCircle2,
      className: "success"
    },
    {
      label: "Pending Amount",
      value: money(stats.pending),
      icon: Clock3,
      className: "pending"
    },
    {
      label: "Failed Payments",
      value: stats.failed,
      icon: XCircle,
      className: "failed"
    }
  ];

  return (
    <div className="cpm-page">
      <div className="cpm-header">
        <div>
          <div className="cpm-eyebrow">
            <ShieldCheck size={15} />
            MUMBAI EXPRESS CLIENT PORTAL
          </div>

          <h1>Payments & Transactions</h1>
          <p>
            View your payment history, transaction status
            and courier payment records.
          </p>
        </div>

        <div className="cpm-header-actions">
          <button
            type="button"
            className="cpm-outline"
            onClick={() => loadPayments()}
            disabled={loading}
          >
            <RefreshCw
              size={17}
              className={loading ? "cpm-spin" : ""}
            />
            Refresh
          </button>

          <button
            type="button"
            className="cpm-primary"
            onClick={exportCSV}
            disabled={!filtered.length}
          >
            <Download size={17} />
            Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="cpm-error" role="alert">
          {error}
        </div>
      )}

      {selected ? (
        <div className="cpm-detail">
          <button
            type="button"
            className="cpm-outline"
            onClick={() => setSelected(null)}
          >
            <ArrowLeft size={17} />
            Back to Payments
          </button>

          <section className="cpm-panel">
            <div className="cpm-detail-title">
              <div className="cpm-detail-icon">
                <Receipt size={27} />
              </div>

              <div>
                <h2>Payment Details</h2>
                <p>
                  {selected.payment_id || selected.id}
                </p>
              </div>
            </div>

            <div className="cpm-detail-grid">
              {[
                [
                  "Payment ID",
                  selected.payment_id || selected.id
                ],
                [
                  "Transaction ID",
                  selected.transaction_id
                ],
                ["Reference", selected.reference],
                ["AWB Number", selected.awb],
                [
                  "Date",
                  formatDate(selected.created_at)
                ],
                [
                  "Payment Method",
                  selected.payment_method
                ],
                ["Amount", money(selected.amount)],
                ["Status", selected.status],
                ["Description", selected.description]
              ].map(([label, value]) => (
                <div
                  className="cpm-detail-field"
                  key={label}
                >
                  <span>{label}</span>
                  <strong>{value ?? "—"}</strong>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <>
          <div className="cpm-stats">
            {summaryCards.map((card) => {
              const Icon = card.icon;

              return (
                <div
                  className={`cpm-stat cpm-stat-${card.className}`}
                  key={card.label}
                >
                  <div className="cpm-stat-icon">
                    <Icon size={23} />
                  </div>

                  <span>{card.label}</span>
                  <strong>{card.value}</strong>
                </div>
              );
            })}
          </div>

          <section className="cpm-panel">
            <div className="cpm-panel-heading">
              <div>
                <h2>Transaction History</h2>
                <p>
                  {filtered.length} payment record(s)
                </p>
              </div>
            </div>

            <div className="cpm-toolbar">
              <div className="cpm-search">
                <Search size={18} />

                <input
                  type="search"
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder="Search payment ID, AWB, transaction..."
                />
              </div>

              <select
                value={filter}
                onChange={(event) =>
                  setFilter(event.target.value)
                }
                aria-label="Filter payments by status"
              >
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status === "All"
                      ? "All Statuses"
                      : status}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="cpm-empty">
                <RefreshCw
                  size={32}
                  className="cpm-spin"
                />
                <h3>Loading payments...</h3>
                <p>
                  Fetching your transaction records.
                </p>
              </div>
            ) : filtered.length === 0 ? (
              <div className="cpm-empty">
                <IndianRupee size={38} />
                <h3>No payment records found</h3>
                <p>
                  Payment records will appear here
                  when available.
                </p>
              </div>
            ) : (
              <div className="cpm-table-wrap">
                <table className="cpm-table">
                  <thead>
                    <tr>
                      <th>Payment ID</th>
                      <th>Date</th>
                      <th>AWB</th>
                      <th>Method</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filtered.map((payment) => (
                      <tr key={payment.id}>
                        <td>
                          <strong>
                            {payment.payment_id ||
                              payment.id}
                          </strong>
                          <small>
                            {payment.transaction_id ||
                              "—"}
                          </small>
                        </td>

                        <td>
                          {formatDate(
                            payment.created_at
                          )}
                        </td>

                        <td>{payment.awb || "—"}</td>

                        <td>
                          {payment.payment_method ||
                            "—"}
                        </td>

                        <td>
                          <strong>
                            {money(payment.amount)}
                          </strong>
                        </td>

                        <td>
                          <span
                            className={`cpm-status cpm-${String(
                              payment.status || ""
                            ).toLowerCase()}`}
                          >
                            {payment.status || "—"}
                          </span>
                        </td>

                        <td>
                          <button
                            type="button"
                            className="cpm-view"
                            onClick={() =>
                              setSelected(payment)
                            }
                          >
                            <Eye size={16} />
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
