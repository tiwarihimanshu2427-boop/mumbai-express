
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  Package,
  Truck,
  CheckCircle2,
  Clock3,
  Users,
  Building2,
  IndianRupee,
  PlusCircle,
  RefreshCw,
  ArrowRight,
  ArrowUpRight,
  MapPin,
  BarChart3,
  FileText,
  Wallet,
  Activity,
  CalendarDays,
  Search,
  AlertCircle
} from "lucide-react";

import "./dashboard-premium.css";

const API = (
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000"
).replace(/\/+$/, "");

const actions = [
  {
    title: "New Booking",
    desc: "Create new shipment",
    path: "/bookings/new",
    icon: PlusCircle
  },
  {
    title: "All Bookings",
    desc: "Manage shipments",
    path: "/bookings",
    icon: Package
  },
  {
    title: "Track Shipment",
    desc: "Track your AWB",
    path: "/tracking",
    icon: MapPin
  },
  {
    title: "Reports",
    desc: "Business analytics",
    path: "/reports",
    icon: BarChart3
  },
  {
    title: "Quotations",
    desc: "Create estimates",
    path: "/quotations",
    icon: FileText
  },
  {
    title: "Wallet",
    desc: "Manage balance",
    path: "/wallet",
    icon: Wallet
  }
];

const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  });

function statusClass(status) {
  switch (String(status).toLowerCase()) {
    case "delivered":
      return "green";

    case "in transit":
      return "blue";

    case "pending":
      return "orange";

    default:
      return "neutral";
  }
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [user] = useState(() => {
    try {
      return JSON.parse(
        sessionStorage.getItem("me_user") || "{}"
      );
    } catch {
      return {};
    }
  });

  const loadDashboard = useCallback(
    async (refresh = false) => {
      if (refresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        const token =
          sessionStorage.getItem("me_token");

        if (!token) {
          throw new Error(
            "Please login to the Admin Portal."
          );
        }

        const response = await fetch(
          `${API}/api/administration/dashboard`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        );

        const result = await response
          .json()
          .catch(() => null);

        if (response.status === 401) {
          throw new Error(
            "Session expired. Please login again."
          );
        }

        if (!response.ok || !result?.success) {
          throw new Error(
            result?.message ||
            "Unable to load dashboard."
          );
        }

        setData(result);

      } catch (err) {
        setError(err.message);

      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const summary = data?.summary || {};
  const clients = data?.clientBookings || [];
  const trend = data?.trend || [];

  const recent = (
    data?.recentBookings || []
  ).filter((booking) =>
    [
      booking.awb,
      booking.companyName,
      booking.contactName,
      booking.clientId,
      booking.senderName,
      booking.receiverName,
      booking.senderCity,
      booking.receiverCity,
      booking.status
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  );

  const stats = [
    {
      title: "Total Bookings",
      value: summary.total,
      desc: "All registered shipments",
      icon: Package,
      color: "purple"
    },
    {
      title: "In Transit",
      value: summary.transit,
      desc: "Shipments on the move",
      icon: Truck,
      color: "blue"
    },
    {
      title: "Delivered",
      value: summary.delivered,
      desc: "Completed deliveries",
      icon: CheckCircle2,
      color: "green"
    },
    {
      title: "Pending",
      value: summary.pending,
      desc: "Awaiting processing",
      icon: Clock3,
      color: "orange"
    },
    {
      title: "Registered Clients",
      value: summary.registeredClients,
      desc: `${summary.activeClients ?? 0} active accounts`,
      icon: Users,
      color: "pink"
    },
    {
      title: "Client Bookings",
      value: summary.clientBookings,
      desc: "Linked to client accounts",
      icon: Building2,
      color: "cyan"
    }
  ];

  const total = Number(summary.total || 0);

  const deliveredPercent = total
    ? (Number(summary.delivered || 0) / total) * 100
    : 0;

  const transitPercent = total
    ? (Number(summary.transit || 0) / total) * 100
    : 0;

  const pendingPercent = total
    ? (Number(summary.pending || 0) / total) * 100
    : 0;

  const transitEnd =
    deliveredPercent + transitPercent;

  const pendingEnd =
    transitEnd + pendingPercent;

  const maxTrend = Math.max(
    1,
    ...trend.map((item) => Number(item.total))
  );

  const maxClient = Math.max(
    1,
    ...clients.map((item) => Number(item.bookings))
  );

  const showValue = (value) =>
    loading
      ? "..."
      : !data
        ? "—"
        : Number(value || 0).toLocaleString("en-IN");

  const today = new Date().toLocaleDateString(
    "en-IN",
    {
      day: "numeric",
      month: "short",
      year: "numeric"
    }
  );

  return (
    <div className="mx-dashboard">

      {/* HEADER */}

      <header className="mx-header">
        <div>
          <div className="mx-eyebrow">
            <Activity size={15} />
            MUMBAI EXPRESS / ADMIN PORTAL
          </div>

          <h1>Dashboard <span>Overview</span></h1>

          <p>
            Welcome back, {user.name || "Administrator"}.
            Manage your logistics business.
          </p>
        </div>

        <div className="mx-header-actions">
          <span className="mx-date">
            <CalendarDays size={16} />
            {today}
          </span>

          <button
            className="mx-secondary"
            onClick={() => loadDashboard(true)}
            disabled={loading || refreshing}
          >
            <RefreshCw
              size={17}
              className={refreshing ? "mx-spin" : ""}
            />
            Refresh
          </button>

          <Link
            className="mx-primary"
            to="/bookings/new"
          >
            <PlusCircle size={18} />
            New Booking
          </Link>
        </div>
      </header>

      {/* ERROR */}

      {error && (
        <div className="mx-error" role="alert">
          <AlertCircle size={20} />
          <span>{error}</span>

          <button onClick={() => loadDashboard(true)}>
            Retry
          </button>
        </div>
      )}

      {/* HERO */}

      <section className="mx-hero">
        <div className="mx-hero-content">
          <span className="mx-hero-label">
            LOGISTICS CONTROL CENTER
          </span>

          <h2>
            Every shipment.
            <br />
            One powerful workspace.
          </h2>

          <p>
            Monitor bookings, manage clients and track
            your business performance in one place.
          </p>

          <Link to="/bookings" className="mx-primary">
            Manage Shipments
            <ArrowRight size={17} />
          </Link>
        </div>

        <div className="mx-hero-art">
          <div className="mx-orbit mx-orbit-one" />
          <div className="mx-orbit mx-orbit-two" />
          <div className="mx-truck">
            <Truck size={100} strokeWidth={1.3} />
          </div>
          <div className="mx-floating-box">
            <Package size={27} />
          </div>
          <div className="mx-floating-check">
            <CheckCircle2 size={25} />
          </div>
        </div>
      </section>

      {/* STATISTICS */}

      <div className="mx-stats">
        {stats.map((item) => {
          const Icon = item.icon;

          return (
            <article
              key={item.title}
              className={`mx-stat ${item.color}`}
            >
              <div className="mx-stat-top">
                <span className="mx-stat-icon">
                  <Icon size={23} />
                </span>

                <ArrowUpRight
                  size={17}
                  className="mx-muted"
                />
              </div>

              <p>{item.title}</p>

              <strong>{showValue(item.value)}</strong>

              <small>{item.desc}</small>
            </article>
          );
        })}
      </div>

      {/* ANALYTICS */}

      <div className="mx-analytics">

        <section className="mx-panel">
          <div className="mx-panel-head">
            <div>
              <span>SHIPMENT ANALYTICS</span>
              <h2>Booking Activity</h2>
              <p>Last 7 days</p>
            </div>

            <span className="mx-panel-icon">
              <BarChart3 size={23} />
            </span>
          </div>

          {data ? (
            <div className="mx-chart">
              {trend.map((item) => (
                <div
                  className="mx-chart-column"
                  key={item.label}
                >
                  <div className="mx-chart-track">
                    <div
                      className="mx-chart-bar"
                      style={{
                        height: `${
                          (item.total / maxTrend) * 100
                        }%`
                      }}
                    >
                      <span>{item.total}</span>
                    </div>
                  </div>

                  <small>{item.label}</small>
                </div>
              ))}
            </div>
          ) : (
            <div className="mx-empty">
              {loading
                ? "Loading analytics..."
                : "Analytics unavailable"}
            </div>
          )}
        </section>

        <section className="mx-panel">
          <div className="mx-panel-head">
            <div>
              <span>LIVE OPERATIONS</span>
              <h2>Delivery Performance</h2>
              <p>Overall shipment status</p>
            </div>

            <span className="mx-panel-icon">
              <Activity size={23} />
            </span>
          </div>

          <div className="mx-performance">
            <div
              className="mx-donut"
              style={{
                background: total
                  ? `conic-gradient(
                    #34d399 0% ${deliveredPercent}%,
                    #60a5fa ${deliveredPercent}% ${transitEnd}%,
                    #fbbf24 ${transitEnd}% ${pendingEnd}%,
                    #514361 ${pendingEnd}% 100%
                  )`
                  : "#403052"
              }}
            >
              <div className="mx-donut-center">
                <strong>
                  {data
                    ? `${summary.deliveryRate}%`
                    : "—"}
                </strong>

                <small>Delivered</small>
              </div>
            </div>

            <div className="mx-legend">
              {[
                ["Delivered", summary.delivered, "green"],
                ["In Transit", summary.transit, "blue"],
                ["Pending", summary.pending, "orange"],
                ["Other", summary.other, "neutral"]
              ].map(([label, value, color]) => (
                <div key={label}>
                  <i className={`mx-dot ${color}`} />
                  <span>{label}</span>
                  <b>{showValue(value)}</b>
                </div>
              ))}
            </div>
          </div>
        </section>

      </div>

      {/* FINANCE AND CLIENTS */}

      <div className="mx-analytics">

        <section className="mx-panel mx-finance">
          <div className="mx-panel-head">
            <div>
              <span>FINANCIAL OVERVIEW</span>
              <h2>Total Shipping Charges</h2>
            </div>

            <span className="mx-panel-icon">
              <IndianRupee size={24} />
            </span>
          </div>

          <div className="mx-money">
            {loading
              ? "..."
              : data
                ? money(summary.charges)
                : "—"}
          </div>

          <p>
            Total recorded charges across all shipments.
          </p>

          <div className="mx-finance-note">
            Recorded charges are not necessarily
            collected payments.
          </div>

          <Link to="/reports" className="mx-text-link">
            View Financial Reports
            <ArrowRight size={16} />
          </Link>
        </section>

        <section className="mx-panel">
          <div className="mx-panel-head">
            <div>
              <span>CLIENT PERFORMANCE</span>
              <h2>Client-wise Bookings</h2>
              <p>Top 8 registered clients</p>
            </div>

            <span className="mx-panel-icon">
              <Users size={23} />
            </span>
          </div>

          <div className="mx-client-list">
            {clients.map((client) => (
              <div
                className="mx-client-item"
                key={client.clientId}
              >
                <div className="mx-client-avatar">
                  <Building2 size={19} />
                </div>

                <div className="mx-client-info">
                  <div className="mx-client-name">
                    <strong>
                      {client.companyName ||
                        client.contactName ||
                        `Client ${client.clientId}`}
                    </strong>

                    <b>{client.bookings}</b>
                  </div>

                  <small>
                    Client ID: {client.clientId}
                  </small>

                  <div className="mx-progress">
                    <div
                      style={{
                        width: `${
                          (client.bookings / maxClient) * 100
                        }%`
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}

            {clients.length === 0 && (
              <div className="mx-empty">
                {loading
                  ? "Loading clients..."
                  : data
                    ? "No registered clients"
                    : "Client data unavailable"}
              </div>
            )}
          </div>
        </section>

      </div>

      {/* QUICK ACTIONS */}

      <div className="mx-section-heading">
        <div>
          <h2>Quick Actions</h2>
          <p>Manage everyday courier operations</p>
        </div>
      </div>

      <div className="mx-actions">
        {actions.map((action) => {
          const Icon = action.icon;

          return (
            <Link
              to={action.path}
              key={action.title}
              className="mx-action"
            >
              <span className="mx-action-icon">
                <Icon size={22} />
              </span>

              <div>
                <strong>{action.title}</strong>
                <small>{action.desc}</small>
              </div>

              <ArrowRight
                size={17}
                className="mx-action-arrow"
              />
            </Link>
          );
        })}
      </div>

      {/* RECENT BOOKINGS */}

      <section className="mx-panel mx-bookings">
        <div className="mx-bookings-header">
          <div>
            <span className="mx-eyebrow">
              SHIPMENT ACTIVITY
            </span>

            <h2>Recent Bookings</h2>

            <p>
              Monitor shipments and identify booking clients
            </p>
          </div>

          <div className="mx-booking-tools">
            <label className="mx-search">
              <Search size={17} />

              <input
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
                placeholder="Search client or AWB..."
              />
            </label>

            <Link
              to="/bookings"
              className="mx-secondary"
            >
              View All
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>

        <div className="mx-table-wrap">
          <table>
            <thead>
              <tr>
                <th>AWB Number</th>
                <th>Booked By</th>
                <th>Sender</th>
                <th>Receiver</th>
                <th>Route</th>
                <th>Charges</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {recent.map((booking) => (
                <tr key={booking.id}>
                  <td>
                    <strong className="mx-awb">
                      {booking.awb}
                    </strong>

                    <small>Ref: {booking.id}</small>
                  </td>

                  <td>
                    <strong>
                      {booking.companyName ||
                        booking.contactName ||
                        (booking.clientId
                          ? `Client ${booking.clientId}`
                          : "Unknown")}
                    </strong>

                    <small>
                      {booking.clientId
                        ? `Client ID: ${booking.clientId}`
                        : "No linked client"}
                    </small>
                  </td>

                  <td>
                    {booking.senderName || "—"}
                  </td>

                  <td>
                    {booking.receiverName || "—"}
                  </td>

                  <td>
                    <div className="mx-route">
                      {booking.senderCity || "—"}
                      <ArrowRight size={13} />
                      {booking.receiverCity || "—"}
                    </div>
                  </td>

                  <td>
                    {money(booking.shippingCharge)}
                  </td>

                  <td>
                    <span
                      className={`mx-status ${
                        statusClass(booking.status)
                      }`}
                    >
                      {booking.status || "Unknown"}
                    </span>
                  </td>
                </tr>
              ))}

              {recent.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="mx-empty">
                      <Package size={28} />

                      {loading
                        ? "Loading bookings..."
                        : !data
                          ? "Booking data unavailable"
                          : search
                            ? "No matching bookings"
                            : "No bookings yet"}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <footer className="mx-table-footer">
          <span>
            Showing {recent.length} recent bookings
          </span>

          <Link to="/bookings" className="mx-text-link">
            Manage Bookings
            <ArrowRight size={15} />
          </Link>
        </footer>
      </section>

      <footer className="mx-footer">
        <span>
          © {new Date().getFullYear()} Mumbai Express
        </span>

        <span>
          {data?.updatedAt
            ? `Last updated: ${new Date(
                data.updatedAt
              ).toLocaleTimeString("en-IN")}`
            : "Logistics Management System"}
        </span>
      </footer>

    </div>
  );
}
