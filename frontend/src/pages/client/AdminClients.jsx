
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Search,
  RefreshCw,
  Users,
  UserCheck,
  UserX,
  Clock3,
  Building2,
  Mail,
  Phone,
  CheckCircle2,
  Ban,
  ShieldCheck,
  Filter,
  ArrowUpRight,
  Download,
} from "lucide-react";
import "./AdminClients.css";

const API = (
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000"
).replace(/\/+$/, "");

function csvCell(value) {
  const text = String(value ?? "");
  const safe = /^[\s]*[=+@-]/.test(text)
    ? "'" + text
    : text;

  return `"${safe.replace(/"/g, '""')}"`;
}

export default function AdminClients() {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadClients = useCallback(async (signal) => {
    setLoading(true);
    setError("");

    try {
      const token = sessionStorage.getItem("me_token");

      if (!token) {
        throw new Error("Administrator login required");
      }

      const response = await fetch(
        `${API}/api/administration/clients`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal,
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to load clients"
        );
      }

      if (!signal?.aborted) {
        setClients(
          Array.isArray(data.clients) ? data.clients : []
        );
      }
    } catch (err) {
      if (err.name !== "AbortError" && !signal?.aborted) {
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
    loadClients(controller.signal);

    return () => controller.abort();
  }, [loadClients]);

  async function updateStatus(client, status) {
    const action =
      status === "active" ? "Approve" : "Suspend";

    if (
      !window.confirm(
        `${action} ${client.company_name}?`
      )
    ) {
      return;
    }

    setSavingId(client.id);
    setError("");
    setMessage("");

    try {
      const token = sessionStorage.getItem("me_token");

      if (!token) {
        throw new Error("Administrator login required");
      }

      const response = await fetch(
        `${API}/api/administration/clients/${encodeURIComponent(client.id)}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to update status"
        );
      }

      setClients((previous) =>
        previous.map((item) =>
          String(item.id) === String(client.id)
            ? {
                ...item,
                ...(data.client || {}),
                status,
              }
            : item
        )
      );

      setMessage(
        `${client.company_name} updated successfully`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingId(null);
    }
  }

  const stats = useMemo(
    () => ({
      total: clients.length,
      pending: clients.filter(
        (c) => c.status === "pending"
      ).length,
      active: clients.filter(
        (c) => c.status === "active"
      ).length,
      suspended: clients.filter(
        (c) => c.status === "suspended"
      ).length,
    }),
    [clients]
  );

  const filtered = useMemo(() => {
    return clients.filter((client) => {
      const text = [
        client.company_name,
        client.contact_name,
        client.email,
        client.phone,
      ]
        .map((value) => String(value ?? ""))
        .join(" ")
        .toLowerCase();

      return (
        text.includes(search.trim().toLowerCase()) &&
        (filter === "all" || client.status === filter)
      );
    });
  }, [clients, search, filter]);

  function exportCSV() {
    const rows = [
      [
        "Company",
        "Contact Person",
        "Email",
        "Phone",
        "Status",
      ],
      ...filtered.map((client) => [
        client.company_name,
        client.contact_name,
        client.email,
        client.phone,
        client.status,
      ]),
    ];

    const csv =
      "\uFEFF" +
      rows
        .map((row) => row.map(csvCell).join(","))
        .join("\r\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = "mumbai-express-clients.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    URL.revokeObjectURL(url);
  }

  const cards = [
    {
      title: "Total Clients",
      value: stats.total,
      Icon: Users,
      tone: "purple",
      status: "all",
    },
    {
      title: "Pending Approval",
      value: stats.pending,
      Icon: Clock3,
      tone: "orange",
      status: "pending",
    },
    {
      title: "Active Clients",
      value: stats.active,
      Icon: UserCheck,
      tone: "green",
      status: "active",
    },
    {
      title: "Suspended",
      value: stats.suspended,
      Icon: UserX,
      tone: "red",
      status: "suspended",
    },
  ];

  return (
    <div className="mc-page">
      <div className="mc-breadcrumb">
        <Link to="/administration">
          <ArrowLeft size={16} />
          Administration
        </Link>

        <span>/</span>
        <strong>Client Management</strong>
      </div>

      <div className="mc-hero">
        <div className="mc-hero-content">
          <span className="mc-hero-label">
            <ShieldCheck size={15} />
            MUMBAI EXPRESS ADMIN PORTAL
          </span>

          <h1>Client Management</h1>

          <p>
            Manage your logistics partners, approve
            registrations and monitor client accounts
            from one workspace.
          </p>
        </div>

        <div className="mc-hero-icon">
          <Building2 size={45} />
        </div>
      </div>

      <div className="mc-stats">
        {cards.map(
          ({ title, value, Icon, tone, status }) => (
            <button
              type="button"
              className={`mc-stat ${
                filter === status ? "selected" : ""
              }`}
              key={title}
              onClick={() => setFilter(status)}
              aria-pressed={filter === status}
            >
              <div className={`mc-stat-icon ${tone}`}>
                <Icon size={23} />
              </div>

              <span>{title}</span>

              <div className="mc-stat-bottom">
                <strong>{value}</strong>
                <ArrowUpRight size={17} />
              </div>
            </button>
          )
        )}
      </div>

      <div className="mc-panel">
        <div className="mc-panel-header">
          <div>
            <h2>All Clients</h2>
            <p>
              View and manage registered business accounts
            </p>
          </div>

          <span className="mc-count">
            {clients.length} Clients
          </span>
        </div>

        <div className="mc-toolbar">
          <div className="mc-search">
            <Search size={19} />

            <input
              aria-label="Search clients"
              placeholder="Search company, contact, email or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="mc-filter">
            <Filter size={17} />

            <select
              aria-label="Filter clients by status"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="active">Active</option>
              <option value="suspended">
                Suspended
              </option>
            </select>
          </div>

          <button
            className="mc-refresh"
            onClick={() => loadClients()}
            disabled={loading}
          >
            <RefreshCw size={17} />
            Refresh
          </button>

          <button
            className="mc-export"
            onClick={exportCSV}
            disabled={loading || filtered.length === 0}
          >
            <Download size={17} />
            Export CSV
          </button>
        </div>

        {error && (
          <div className="mc-alert error" role="alert">
            {error}
          </div>
        )}

        {message && (
          <div
            className="mc-alert success"
            role="status"
          >
            {message}
          </div>
        )}

        <div className="mc-table-wrap">
          <table className="mc-table">
            <thead>
              <tr>
                <th>Company</th>
                <th>Contact Person</th>
                <th>Email Address</th>
                <th>Phone</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="mc-empty">
                    Loading client accounts...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="mc-empty">
                    No matching clients found
                  </td>
                </tr>
              ) : (
                filtered.map((client) => (
                  <tr key={client.id}>
                    <td>
                      <div className="mc-company">
                        <div className="mc-avatar">
                          {String(
                            client.company_name || "?"
                          )
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>

                        <div>
                          <strong>
                            {client.company_name ||
                              "Unnamed Company"}
                          </strong>
                          <small>Business Account</small>
                        </div>
                      </div>
                    </td>

                    <td className="mc-person">
                      {client.contact_name || "—"}
                    </td>

                    <td>
                      <span className="mc-detail">
                        <Mail size={14} />
                        {client.email || "—"}
                      </span>
                    </td>

                    <td>
                      <span className="mc-detail">
                        <Phone size={14} />
                        {client.phone || "—"}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`mc-status ${
                          client.status || "pending"
                        }`}
                      >
                        <span className="mc-status-dot" />
                        {client.status || "pending"}
                      </span>
                    </td>

                    <td>
                      {client.status === "active" ? (
                        <button
                          className="mc-action suspend"
                          disabled={savingId !== null}
                          onClick={() =>
                            updateStatus(
                              client,
                              "suspended"
                            )
                          }
                        >
                          <Ban size={15} />
                          {String(savingId) ===
                          String(client.id)
                            ? "Saving..."
                            : "Suspend"}
                        </button>
                      ) : (
                        <button
                          className="mc-action approve"
                          disabled={savingId !== null}
                          onClick={() =>
                            updateStatus(
                              client,
                              "active"
                            )
                          }
                        >
                          <CheckCircle2 size={15} />
                          {String(savingId) ===
                          String(client.id)
                            ? "Saving..."
                            : "Approve"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="mc-footer">
          <span>
            Showing {filtered.length} of{" "}
            {clients.length} clients
          </span>

          <span>
            Mumbai Express Logistics Management
          </span>
        </div>
      </div>
    </div>
  );
}
