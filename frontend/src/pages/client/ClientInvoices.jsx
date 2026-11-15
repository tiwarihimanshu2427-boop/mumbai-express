
import { useCallback, useEffect, useState } from "react";
import {
  Receipt,
  Search,
  RefreshCw,
  IndianRupee,
  Clock3,
  CheckCircle2,
  Eye,
  Printer,
  ArrowLeft,
  FileText
} from "lucide-react";
import "./clientInvoices.css";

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
    : date.toLocaleDateString("en-IN");
};

export default function ClientInvoices() {
  const [invoices, setInvoices] = useState([]);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadInvoices = useCallback(async (signal) => {
    setLoading(true);
    setError("");

    try {
      const token = sessionStorage.getItem("me_client_token");

      if (!token) {
        throw new Error("Please log in to view invoices.");
      }

      const response = await fetch(
        `${API}/api/client/invoices`,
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
          data.message || "Unable to load invoices."
        );
      }

      if (!signal?.aborted) {
        setInvoices(
          Array.isArray(data.invoices) ? data.invoices : []
        );
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(err.message || "Unable to load invoices.");
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadInvoices(controller.signal);
    return () => controller.abort();
  }, [loadInvoices]);

  const filtered = invoices.filter((invoice) => {
    const keyword = search.trim().toLowerCase();

    const matchesSearch = [
      invoice.invoice_number,
      invoice.awb,
      invoice.customer_name
    ].some((value) =>
      String(value ?? "").toLowerCase().includes(keyword)
    );

    const matchesStatus =
      filter === "All" || invoice.status === filter;

    return matchesSearch && matchesStatus;
  });

  const totalAmount = invoices.reduce(
    (sum, item) => sum + Number(item.total_amount || 0),
    0
  );

  const paidAmount = invoices
    .filter((item) => item.status === "Paid")
    .reduce(
      (sum, item) => sum + Number(item.total_amount || 0),
      0
    );

  const pendingAmount = invoices
    .filter((item) => item.status === "Unpaid")
    .reduce(
      (sum, item) => sum + Number(item.total_amount || 0),
      0
    );

  return (
    <div className="ci-page">
      <div className="ci-header">
        <div>
          <h1>Invoices & Billing</h1>
          <p>View and manage your courier invoices.</p>
        </div>

        <button
          className="ci-refresh"
          onClick={() => loadInvoices()}
          disabled={loading}
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="ci-error" role="alert">{error}</div>
      )}

      {selected ? (
        <div className="ci-invoice-detail">
          <button
            className="ci-back"
            onClick={() => setSelected(null)}
          >
            <ArrowLeft size={17} />
            Back to Invoices
          </button>

          <div className="ci-paper" id="client-invoice-print">
            <div className="ci-paper-header">
              <div>
                <h2>MUMBAI EXPRESS</h2>
                <p>Courier & Logistics Services</p>
              </div>

              <div>
                <strong>INVOICE</strong>
                <p>{selected.invoice_number}</p>
              </div>
            </div>

            <div className="ci-paper-grid">
              <div>
                <span>Bill To</span>
                <strong>
                  {selected.customer_name || "Client"}
                </strong>
              </div>

              <div>
                <span>Invoice Date</span>
                <strong>{formatDate(selected.invoice_date)}</strong>
              </div>

              <div>
                <span>AWB Number</span>
                <strong>{selected.awb || "—"}</strong>
              </div>

              <div>
                <span>Payment Status</span>
                <strong>{selected.status || "—"}</strong>
              </div>
            </div>

            <table className="ci-paper-table">
              <thead>
                <tr>
                  <th>Description</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    {selected.description ||
                      "Courier Service Charges"}
                  </td>
                  <td>{money(selected.subtotal)}</td>
                </tr>
                <tr>
                  <td>Tax</td>
                  <td>{money(selected.tax_amount)}</td>
                </tr>
                <tr className="ci-paper-total">
                  <td>Total</td>
                  <td>{money(selected.total_amount)}</td>
                </tr>
              </tbody>
            </table>

            <p className="ci-paper-footer">
              Thank you for choosing Mumbai Express.
            </p>
          </div>

          <button
            className="ci-primary ci-print-button"
            onClick={() => window.print()}
          >
            <Printer size={17} />
            Print / Save as PDF
          </button>
        </div>
      ) : (
        <>
          <div className="ci-stats">
            {[
              ["Total Invoices", invoices.length, Receipt],
              ["Total Billed", money(totalAmount), IndianRupee],
              ["Paid Amount", money(paidAmount), CheckCircle2],
              ["Unpaid Amount", money(pendingAmount), Clock3]
            ].map(([label, value, Icon]) => (
              <div className="ci-stat" key={label}>
                <Icon size={22} />
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>

          <div className="ci-panel">
            <div className="ci-toolbar">
              <div className="ci-search">
                <Search size={18} />
                <input
                  placeholder="Search invoice number or AWB..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                {["All", "Paid", "Unpaid", "Cancelled"].map(
                  (status) => (
                    <option key={status}>{status}</option>
                  )
                )}
              </select>
            </div>

            {loading ? (
              <div className="ci-empty">Loading invoices...</div>
            ) : filtered.length === 0 ? (
              <div className="ci-empty">
                <FileText size={38} />
                <h3>No invoices found</h3>
                <p>
                  Your billing records will appear here
                  when invoices are issued.
                </p>
              </div>
            ) : (
              <div className="ci-table-wrap">
                <table className="ci-table">
                  <thead>
                    <tr>
                      <th>Invoice No.</th>
                      <th>AWB</th>
                      <th>Date</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filtered.map((invoice) => (
                      <tr key={invoice.id}>
                        <td>
                          <strong>
                            {invoice.invoice_number}
                          </strong>
                        </td>
                        <td>{invoice.awb || "—"}</td>
                        <td>
                          {formatDate(invoice.invoice_date)}
                        </td>
                        <td>
                          {money(invoice.total_amount)}
                        </td>
                        <td>
                          <span
                            className={`ci-status ci-${String(
                              invoice.status || ""
                            ).toLowerCase()}`}
                          >
                            {invoice.status || "—"}
                          </span>
                        </td>
                        <td>
                          <button
                            className="ci-view"
                            onClick={() => setSelected(invoice)}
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
          </div>
        </>
      )}
    </div>
  );
}
