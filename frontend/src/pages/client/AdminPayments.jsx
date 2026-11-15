
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CreditCard,
  IndianRupee,
  CheckCircle2,
  Clock3,
  RefreshCw,
  Search,
  Download,
  Eye,
  ArrowLeft,
  XCircle,
  RotateCcw
} from "lucide-react";
import "./adminPayments.css";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const formatMoney = (value) =>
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

const statuses = [
  "All",
  "Success",
  "Pending",
  "Failed",
  "Refunded"
];

function csvCell(value) {
  const text = String(value ?? "");

  // Prevent spreadsheet formula injection.
  const safe = /^[\s]*[=+\-@]/.test(text)
    ? `'${text}`
    : text;

  return `"${safe.replace(/"/g, '""')}"`;
}

export default function AdminPayments() {
  const [payments, setPayments] = useState([]);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPayments = useCallback(async (signal) => {
    setLoading(true);
    setError("");

    try {
      const token = sessionStorage.getItem("me_token");

      if (!token) {
        throw new Error("Admin login required.");
      }

      const response = await fetch(
        `${API}/api/administration/payments`,
        {
          signal,
          headers: {
            Authorization: `Bearer ${token}`
          }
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
      if (err.name !== "AbortError") {
        setError(err.message);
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

  const stats = useMemo(() => {
    const successful = payments.filter(
      (item) => item.status === "Success"
    );

    return {
      total: payments.length,
      successfulAmount: successful.reduce(
        (sum, item) =>
          sum + Number(item.amount || 0),
        0
      ),
      pending: payments.filter(
        (item) => item.status === "Pending"
      ).length,
      failed: payments.filter(
        (item) => item.status === "Failed"
      ).length
    };
  }, [payments]);

  const filteredPayments = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return payments.filter((item) => {
      const matchesStatus =
        statusFilter === "All" ||
        item.status === statusFilter;

      const matchesSearch = [
        item.payment_id,
        item.transaction_id,
        item.reference,
        item.company_name,
        item.client_email,
        item.awb,
        item.invoice_number
      ].some((value) =>
        String(value ?? "")
          .toLowerCase()
          .includes(keyword)
      );

      return matchesStatus && matchesSearch;
    });
  }, [payments, search, statusFilter]);

  function exportCSV() {
    const headers = [
      "Payment ID",
      "Transaction ID",
      "Client",
      "Client Email",
      "AWB",
      "Invoice Number",
      "Payment Method",
      "Amount",
      "Status",
      "Date"
    ];

    const rows = filteredPayments.map((item) => [
      item.payment_id,
      item.transaction_id,
      item.company_name,
      item.client_email,
      item.awb,
      item.invoice_number,
      item.payment_method,
      item.amount,
      item.status,
      item.created_at
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n");

    const blob = new Blob(
      ["\uFEFF", csv],
      { type: "text/csv;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "mumbai-express-payments.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  }

  return (
    <div className="ap-page">
      <div className="ap-header">
        <div>
          <h1>Payment Management</h1>
          <p>
            View client payments and transaction history.
          </p>
        </div>

        <div className="ap-header-actions">
          <button
            className="ap-outline"
            onClick={() => loadPayments()}
            disabled={loading}
          >
            <RefreshCw size={17} />
            Refresh
          </button>

          <button
            className="ap-primary"
            onClick={exportCSV}
            disabled={loading || filteredPayments.length === 0}
          >
            <Download size={17} />
            Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="ap-error" role="alert">
          {error}
        </div>
      )}

      <div className="ap-stats">
        {[
          ["Total Payments", stats.total, CreditCard],
          [
            "Successful Amount",
            formatMoney(stats.successfulAmount),
            IndianRupee
          ],
          ["Pending Payments", stats.pending, Clock3],
          ["Failed Payments", stats.failed, XCircle]
        ].map(([label, value, Icon]) => (
          <div className="ap-stat" key={label}>
            <div className="ap-stat-icon">
              <Icon size={22} />
            </div>

            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      {selected ? (
        <section className="ap-panel">
          <button
            className="ap-outline"
            onClick={() => setSelected(null)}
          >
            <ArrowLeft size={17} />
            Back to Payments
          </button>

          <div className="ap-detail-header">
            <div>
              <h2>Payment Details</h2>
              <p>{selected.payment_id}</p>
            </div>

            <span
              className={`ap-status ap-${selected.status.toLowerCase()}`}
            >
              {selected.status}
            </span>
          </div>

          <div className="ap-payment-amount">
            <span>Payment Amount</span>
            <strong>
              {formatMoney(selected.amount)}
            </strong>
          </div>

          <div className="ap-detail-grid">
            {[
              ["Payment ID", selected.payment_id],
              ["Transaction ID", selected.transaction_id],
              ["Reference", selected.reference],
              ["Client", selected.company_name],
              ["Client Email", selected.client_email],
              ["AWB Number", selected.awb],
              ["Invoice Number", selected.invoice_number],
              ["Payment Method", selected.payment_method],
              ["Payment Status", selected.status],
              ["Created At", formatDate(selected.created_at)],
              ["Verified At", formatDate(selected.verified_at)],
              ["Description", selected.description]
            ].map(([label, value]) => (
              <div className="ap-detail-field" key={label}>
                <span>{label}</span>
                <strong>{value || "—"}</strong>
              </div>
            ))}
          </div>

          <div className="ap-info">
            <CheckCircle2 size={18} />
            <span>
              Payment records are read-only here.
              Verification and refund actions require
              separate authorized backend workflows.
            </span>
          </div>
        </section>
      ) : (
        <section className="ap-panel">
          <div className="ap-toolbar">
            <div className="ap-search">
              <Search size={18} />

              <input
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search payment, client, AWB..."
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
            >
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status === "All"
                    ? "All Statuses"
                    : status}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="ap-empty">
              Loading payment records...
            </div>
          ) : filteredPayments.length === 0 ? (
            <div className="ap-empty">
              <CreditCard size={40} />
              <h3>No payment records found</h3>
              <p>
                Payment records will appear after
                verified transactions are recorded.
              </p>
            </div>
          ) : (
            <div className="ap-table-wrap">
              <table className="ap-table">
                <thead>
                  <tr>
                    <th>Payment ID</th>
                    <th>Client</th>
                    <th>Method</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredPayments.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.payment_id}</strong>
                        <small>
                          {item.transaction_id || "No transaction ID"}
                        </small>
                      </td>

                      <td>
                        <strong>
                          {item.company_name || "Client"}
                        </strong>
                        <small>{item.client_email || "—"}</small>
                      </td>

                      <td>{item.payment_method}</td>

                      <td className="ap-amount">
                        {formatMoney(item.amount)}
                      </td>

                      <td>
                        <span
                          className={`ap-status ap-${item.status.toLowerCase()}`}
                        >
                          {item.status}
                        </span>
                      </td>

                      <td>{formatDate(item.created_at)}</td>

                      <td>
                        <button
                          className="ap-view"
                          onClick={() => setSelected(item)}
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
      )}
    </div>
  );
}
