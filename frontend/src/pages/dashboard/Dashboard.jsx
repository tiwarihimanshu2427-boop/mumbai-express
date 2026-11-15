
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Package,
  Truck,
  CheckCircle2,
  Clock3,
  PlusCircle,
  ArrowRight,
  MapPin,
  FileText,
  BarChart3,
  Wallet,
  TrendingUp,
  CalendarDays,
  RefreshCw,
  IndianRupee,
  AlertCircle,
  Activity,
  ArrowUpRight,
  Search
} from "lucide-react";

import "./dashboard-premium.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const quickActions = [
  {
    title: "New Booking",
    description: "Create a shipment",
    path: "/bookings/new",
    icon: PlusCircle
  },
  {
    title: "Track Shipment",
    description: "Track an AWB",
    path: "/tracking",
    icon: MapPin
  },
  {
    title: "All Bookings",
    description: "Manage shipments",
    path: "/bookings",
    icon: Package
  },
  {
    title: "Reports",
    description: "Business analytics",
    path: "/reports",
    icon: BarChart3
  },
  {
    title: "Quotations",
    description: "Create estimates",
    path: "/quotations",
    icon: FileText
  },
  {
    title: "Wallet",
    description: "Manage balance",
    path: "/wallet",
    icon: Wallet
  }
];

function formatMoney(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(Number(value) || 0);
}

function getStatus(booking) {
  return String(
    booking.status ||
    booking.bookingStatus ||
    booking.booking_status ||
    "Pending"
  ).trim();
}

function getBookingId(booking) {
  return (
    booking.awb ||
    booking.awbNo ||
    booking.awb_number ||
    booking.trackingNumber ||
    booking.bookingNo ||
    booking.booking_no ||
    booking.id ||
    "—"
  );
}

function getCustomer(booking) {
  return (
    booking.senderName ||
    booking.sender_name ||
    booking.customerName ||
    booking.customer_name ||
    "—"
  );
}

function getOrigin(booking) {
  return (
    booking.senderCity ||
    booking.sender_city ||
    booking.origin ||
    "—"
  );
}

function getDestination(booking) {
  return (
    booking.receiverCity ||
    booking.receiver_city ||
    booking.destination ||
    "—"
  );
}

function getAmount(booking) {
  return Number(
    booking.shippingCharge ??
    booking.shipping_charge ??
    booking.totalAmount ??
    booking.total_amount ??
    0
  ) || 0;
}

function getDate(booking) {
  const value =
    booking.createdAt ||
    booking.created_at ||
    booking.bookingDate ||
    booking.booking_date;

  const date = value ? new Date(value) : null;

  return date && !Number.isNaN(date.getTime())
    ? date.getTime()
    : 0;
}

export default function Dashboard() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const user = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem("me_user") || "{}");
    } catch {
      return {};
    }
  }, []);

  const firstName = String(user.name || "Admin")
    .trim()
    .split(/\s+/)[0];

  const loadDashboard = useCallback(async (refresh = false) => {
    if (refresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const token = sessionStorage.getItem("me_token");

      const response = await fetch(`${API_URL}/api/bookings`, {
        headers: token
          ? { Authorization: `Bearer ${token}` }
          : {}
      });

      if (!response.ok) {
        throw new Error("Unable to load booking data.");
      }

      const result = await response.json();

      if (!result.success || !Array.isArray(result.bookings)) {
        throw new Error("Invalid bookings response.");
      }

      setBookings(result.bookings);
    } catch (err) {
      setError(err.message || "Unable to load dashboard.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const summary = useMemo(() => {
    const delivered = bookings.filter((booking) =>
      /delivered/i.test(getStatus(booking))
    ).length;

    const inTransit = bookings.filter((booking) =>
      /in[\s-]?transit|dispatched|out for delivery/i.test(
        getStatus(booking)
      )
    ).length;

    const pending = bookings.filter((booking) =>
      /pending|booked|created|processing|pickup/i.test(
        getStatus(booking)
      )
    ).length;

    const revenue = bookings.reduce(
      (sum, booking) => sum + getAmount(booking),
      0
    );

    return {
      total: bookings.length,
      delivered,
      inTransit,
      pending,
      revenue
    };
  }, [bookings]);

  const stats = [
    {
      title: "Total Bookings",
      value: summary.total.toLocaleString("en-IN"),
      subtitle: "All registered shipments",
      icon: Package,
      color: "green"
    },
    {
      title: "In Transit",
      value: summary.inTransit.toLocaleString("en-IN"),
      subtitle: "Shipments on the move",
      icon: Truck,
      color: "blue"
    },
    {
      title: "Delivered",
      value: summary.delivered.toLocaleString("en-IN"),
      subtitle: "Successfully completed",
      icon: CheckCircle2,
      color: "purple"
    },
    {
      title: "Pending",
      value: summary.pending.toLocaleString("en-IN"),
      subtitle: "Awaiting next action",
      icon: Clock3,
      color: "orange"
    }
  ];

  const recentBookings = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return [...bookings]
      .sort((a, b) => getDate(b) - getDate(a))
      .filter((booking) => {
        if (!keyword) return true;

        return [
          getBookingId(booking),
          getCustomer(booking),
          getOrigin(booking),
          getDestination(booking),
          getStatus(booking)
        ]
          .join(" ")
          .toLowerCase()
          .includes(keyword);
      })
      .slice(0, 6);
  }, [bookings, search]);

  const today = new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  }).format(new Date());

  return (
    <div className="dashboard me-premium-dashboard">
      <section className="welcome-banner">
        <div className="welcome-content">
          <div className="welcome-label">
            <span className="welcome-dot" />
            MUMBAI EXPRESS • COMMAND CENTER
          </div>

          <h1>
            Welcome back, <span>{firstName}!</span>
          </h1>

          <p>
            Your logistics operations, all in one place.
            Monitor shipments, track performance and
            manage daily operations effortlessly.
          </p>

          <div className="me-banner-actions">
            <Link to="/bookings/new" className="banner-button">
              <PlusCircle size={18} />
              Create New Booking
              <ArrowRight size={17} />
            </Link>

            <Link to="/reports" className="me-banner-secondary">
              <BarChart3 size={18} />
              View Reports
            </Link>
          </div>
        </div>

        <div className="banner-illustration">
          <div className="me-illustration-circle">
            <Truck size={105} strokeWidth={1.3} />
          </div>

          <div className="me-floating-tag">
            <Activity size={16} />
            Logistics Control
          </div>
        </div>
      </section>

      <div className="me-dashboard-toolbar">
        <div className="me-live-indicator">
          <span />
          Operations Overview
        </div>

        <div className="me-toolbar-right">
          <span className="me-today-label">
            <CalendarDays size={16} />
            {today}
          </span>

          <button
            type="button"
            className="me-refresh-button"
            onClick={() => loadDashboard(true)}
            disabled={loading || refreshing}
          >
            <RefreshCw
              size={16}
              className={refreshing ? "me-spin" : ""}
            />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="me-dashboard-error" role="alert">
          <AlertCircle size={18} />
          {error}
          <button onClick={() => loadDashboard()}>
            Try Again
          </button>
        </div>
      )}

      <div className="dashboard-section-heading">
        <div>
          <h3>Business Overview</h3>
          <p>Real-time overview of your courier operations</p>
        </div>

        <div className="period-label">
          <TrendingUp size={16} />
          Live Data
        </div>
      </div>

      <div className="stats-grid">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div className="stat-card" key={stat.title}>
              <div className="stat-top">
                <div className={`stat-icon ${stat.color}`}>
                  <Icon size={23} />
                </div>

                <ArrowUpRight
                  size={18}
                  className="stat-trend"
                />
              </div>

              <p className="stat-title">{stat.title}</p>

              <h2>
                {loading ? "..." : stat.value}
              </h2>

              <span className="stat-change">
                {stat.subtitle}
              </span>
            </div>
          );
        })}
      </div>

      <div className="me-dashboard-insights">
        <div className="me-insight-card me-revenue-card">
          <div className="me-insight-icon">
            <IndianRupee size={24} />
          </div>

          <div>
            <p>Total Shipping Charges</p>
            <h3>
              {loading ? "..." : formatMoney(summary.revenue)}
            </h3>
            <span>Across all recorded bookings</span>
          </div>

          <Link to="/reports" aria-label="View reports">
            <ArrowUpRight size={20} />
          </Link>
        </div>

        <div className="me-insight-card me-delivery-card">
          <div className="me-insight-icon">
            <CheckCircle2 size={24} />
          </div>

          <div>
            <p>Delivery Completion Rate</p>
            <h3>
              {loading
                ? "..."
                : summary.total
                ? `${((summary.delivered / summary.total) * 100).toFixed(1)}%`
                : "0.0%"}
            </h3>
            <span>Delivered shipments / total bookings</span>
          </div>

          <Link to="/bookings" aria-label="View bookings">
            <ArrowUpRight size={20} />
          </Link>
        </div>
      </div>

      <div className="dashboard-section-heading quick-heading">
        <div>
          <h3>Quick Actions</h3>
          <p>Everything you need, just one click away</p>
        </div>
      </div>

      <div className="quick-actions-grid">
        {quickActions.map((action) => {
          const Icon = action.icon;

          return (
            <Link
              to={action.path}
              className="quick-action-card"
              key={action.title}
            >
              <div className="quick-action-icon">
                <Icon size={22} />
              </div>

              <div>
                <h4>{action.title}</h4>
                <p>{action.description}</p>
              </div>

              <ArrowRight
                size={17}
                className="quick-arrow"
              />
            </Link>
          );
        })}
      </div>

      <div className="dashboard-section-heading bookings-heading">
        <div>
          <h3>Recent Bookings</h3>
          <p>Latest shipments from your PostgreSQL database</p>
        </div>

        <Link to="/bookings" className="view-all">
          View All
          <ArrowRight size={16} />
        </Link>
      </div>

      <div className="bookings-card">
        <div className="bookings-card-top">
          <div>
            <h3>Shipment Activity</h3>
            <p>Monitor your latest customer bookings</p>
          </div>

          <div className="me-booking-tools">
            <div className="me-booking-search">
              <Search size={17} />
              <input
                type="search"
                placeholder="Search shipments..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <Link
              to="/bookings/new"
              className="primary-button"
            >
              <PlusCircle size={17} />
              New Booking
            </Link>
          </div>
        </div>

        <div className="table-responsive">
          <table className="bookings-table">
            <thead>
              <tr>
                <th>Booking / AWB</th>
                <th>Customer</th>
                <th>Origin</th>
                <th>Destination</th>
                <th>Shipping Charge</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {recentBookings.map((booking, index) => {
                const status = getStatus(booking);

                return (
                  <tr key={`${getBookingId(booking)}-${index}`}>
                    <td className="booking-id">
                      {getBookingId(booking)}
                    </td>

                    <td>{getCustomer(booking)}</td>
                    <td>{getOrigin(booking)}</td>
                    <td>{getDestination(booking)}</td>
                    <td>{formatMoney(getAmount(booking))}</td>

                    <td>
                      <span
                        className={`booking-status ${status
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, "-")}`}
                      >
                        {status}
                      </span>
                    </td>
                  </tr>
                );
              })}

              {!loading && recentBookings.length === 0 && (
                <tr>
                  <td colSpan={6} className="me-empty-bookings">
                    <Package size={36} />
                    <strong>No bookings found</strong>
                    <span>
                      {search
                        ? "Try another search."
                        : "Create your first shipment to get started."}
                    </span>
                  </td>
                </tr>
              )}

              {loading && (
                <tr>
                  <td colSpan={6} className="me-empty-bookings">
                    Loading shipments...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="table-footer">
          Showing {recentBookings.length} of {bookings.length} bookings
        </div>
      </div>

      <div className="dashboard-footer">
        © {new Date().getFullYear()} Mumbai Express.
        Built for smarter logistics operations.
      </div>
    </div>
  );
}
