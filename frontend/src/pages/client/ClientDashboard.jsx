
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Building2,
  Mail,
  Phone,
  ShieldCheck,
  Package,
  Plus,
  MapPin,
  FileText,
  Headphones,
  ArrowUpRight,
  Clock3,
  Truck,
  CheckCircle2,
  Boxes,
  RefreshCw,
  Search
} from "lucide-react";

import "./clientPortal.css";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

function normalizeStatus(value) {
  return String(value || "Pending")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ");
}

function getStatusGroup(status) {
  const value = normalizeStatus(status);

  if (["delivered", "completed"].includes(value)) {
    return "delivered";
  }

  if (
    [
      "in transit",
      "shipped",
      "out for delivery",
      "picked up",
      "dispatched"
    ].includes(value)
  ) {
    return "transit";
  }

  return "pending";
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

export default function ClientDashboard() {
  const navigate = useNavigate();

  const [client, setClient] = useState(null);
  const [shipments, setShipments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [shipmentsLoading, setShipmentsLoading] = useState(false);
  const [error, setError] = useState("");
  const [shipmentError, setShipmentError] = useState("");
  const [search, setSearch] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      const token = sessionStorage.getItem("me_client_token");

      if (!token) {
        navigate("/login", { replace: true });
        return;
      }

      setLoading(true);
      setError("");
      setShipmentError("");

      const headers = {
        Authorization: `Bearer ${token}`
      };

      try {
        const response = await fetch(`${API}/api/client/me`, {
          headers,
          signal: controller.signal
        });

        const data = await response.json();

        if (response.status === 401 || response.status === 403) {
          sessionStorage.removeItem("me_client_token");
          sessionStorage.removeItem("me_client_user");
          navigate("/login", { replace: true });
          return;
        }

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || "Unable to load client account."
          );
        }

        const account = data.client || data.user || data.data;

        if (!account) {
          throw new Error("Client account details not found.");
        }

        if (
          String(account.status || "").toLowerCase() !== "active"
        ) {
          sessionStorage.removeItem("me_client_token");
          sessionStorage.removeItem("me_client_user");
          navigate("/login", { replace: true });
          return;
        }

        if (controller.signal.aborted) return;

        setClient(account);

        sessionStorage.setItem(
          "me_client_user",
          JSON.stringify(account)
        );

        setLoading(false);
        setShipmentsLoading(true);

        try {
          const bookingsResponse = await fetch(
            `${API}/api/client/bookings`,
            {
              headers,
              signal: controller.signal
            }
          );

          if (
            bookingsResponse.status === 401 ||
            bookingsResponse.status === 403
          ) {
            sessionStorage.removeItem("me_client_token");
            sessionStorage.removeItem("me_client_user");
            navigate("/login", { replace: true });
            return;
          }

          const bookingsData = await bookingsResponse.json();

          if (!bookingsResponse.ok || bookingsData.success === false) {
            throw new Error(
              bookingsData.message || "Unable to load shipments."
            );
          }

          const records = Array.isArray(bookingsData.bookings)
            ? bookingsData.bookings
            : Array.isArray(bookingsData.shipments)
              ? bookingsData.shipments
              : Array.isArray(bookingsData.data)
                ? bookingsData.data
                : [];

          if (!controller.signal.aborted) {
            setShipments(records);
          }
        } catch (bookingError) {
          if (bookingError.name !== "AbortError") {
            setShipmentError(
              bookingError.message || "Unable to load shipments."
            );
          }
        } finally {
          if (!controller.signal.aborted) {
            setShipmentsLoading(false);
          }
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || "Unable to load dashboard.");
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => controller.abort();
  }, [navigate, refreshKey]);

  const stats = useMemo(() => {
    return {
      total: shipments.length,
      pending: shipments.filter(
        (item) => getStatusGroup(item.status) === "pending"
      ).length,
      transit: shipments.filter(
        (item) => getStatusGroup(item.status) === "transit"
      ).length,
      delivered: shipments.filter(
        (item) => getStatusGroup(item.status) === "delivered"
      ).length
    };
  }, [shipments]);

  const recentShipments = useMemo(() => {
    const query = search.trim().toLowerCase();

    return [...shipments]
      .filter((item) => {
        if (!query) return true;

        return [
          item.awb,
          item.customer_name,
          item.receiver_name,
          item.destination_city,
          item.status
        ]
          .some((value) =>
            String(value || "").toLowerCase().includes(query)
          );
      })
      .sort((a, b) => {
        const first = new Date(
          a.created_at || a.booking_date || 0
        ).getTime();

        const second = new Date(
          b.created_at || b.booking_date || 0
        ).getTime();

        return (Number.isFinite(second) ? second : 0) -
          (Number.isFinite(first) ? first : 0);
      })
      .slice(0, 5);
  }, [shipments, search]);


  const features = [
    {
      title: "Create Booking",
      description: "Book a new shipment",
      icon: Plus,
      path: "/client/bookings/new"
    },
    {
      title: "My Shipments",
      description: "Manage your shipments",
      icon: Package,
      path: "/client/shipments"
    },
    {
      title: "Track Shipment",
      description: "Monitor shipment progress",
      icon: MapPin,
      path: "/client/shipments"
    }
  ];

  const statCards = [
    {
      title: "Total Shipments",
      value: stats.total,
      icon: Boxes,
      color: "purple",
      description: "All courier bookings"
    },
    {
      title: "Pending",
      value: stats.pending,
      icon: Clock3,
      color: "orange",
      description: "Awaiting processing"
    },
    {
      title: "In Transit",
      value: stats.transit,
      icon: Truck,
      color: "blue",
      description: "On the way"
    },
    {
      title: "Delivered",
      value: stats.delivered,
      icon: CheckCircle2,
      color: "green",
      description: "Completed shipments"
    }
  ];

  const deliveryRate = stats.total
    ? Math.round((stats.delivered / stats.total) * 100)
    : 0;

  const pendingPercent = stats.total
    ? (stats.pending / stats.total) * 100
    : 0;

  const transitPercent = stats.total
    ? (stats.transit / stats.total) * 100
    : 0;

  const chartBackground = stats.total
    ? `conic-gradient(
        #f5b65c 0% ${pendingPercent}%,
        #60a5fa ${pendingPercent}% ${pendingPercent + transitPercent}%,
        #34d399 ${pendingPercent + transitPercent}% 100%
      )`
    : "#403052";

  if (loading) {
    return (
      <div className="mdv-state">
        <RefreshCw size={30} className="mdv-spin" />
        <h3>Loading your workspace</h3>
        <p>Please wait a moment...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mdv-state">
        <Package size={35} />
        <h3>Unable to load dashboard</h3>
        <p>{error}</p>

        <button
          className="mdv-primary"
          onClick={() => setRefreshKey((value) => value + 1)}
        >
          <RefreshCw size={16} />
          Try Again
        </button>
      </div>
    );
  }

  if (!client) return null;

  return (
    <div className="mdv-page">

      {/* DASHBOARD HEADER */}

      <header className="mdv-header">
        <div>
          <span className="mdv-eyebrow">
            <span className="mdv-live-dot" />
            CLIENT WORKSPACE
          </span>

          <h1>Logistics Overview</h1>

          <p>
            Monitor, manage and simplify your courier operations.
          </p>
        </div>

        <div className="mdv-header-actions">
          <span className="mdv-account-status">
            <ShieldCheck size={16} />
            {client.status}
          </span>

          <button
            type="button"
            className="mdv-outline"
            disabled={shipmentsLoading}
            onClick={() => setRefreshKey((value) => value + 1)}
          >
            <RefreshCw
              size={17}
              className={shipmentsLoading ? "mdv-spin" : ""}
            />
            Refresh
          </button>
        </div>
      </header>

      {/* PREMIUM WELCOME BANNER */}

      <section className="mdv-hero">
        <div className="mdv-hero-content">

          <span className="mdv-hero-label">
            <ShieldCheck size={15} />
            MUMBAI EXPRESS CLIENT PORTAL
          </span>

          <h2>
            Welcome back,
            <br />
            {client.contact_name ||
              client.company_name ||
              "Client"}
          </h2>

          <p>
            Delivering beyond boundaries. Manage your
            shipments and logistics from one powerful workspace.
          </p>

          <div className="mdv-hero-actions">
            <Link
              to="/client/bookings/new"
              className="mdv-hero-primary"
            >
              <Plus size={19} />
              Create Booking
            </Link>

            <Link
              to="/client/shipments"
              className="mdv-hero-secondary"
            >
              <Package size={18} />
              My Shipments
              <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>

        <div className="mdv-hero-art" aria-hidden="true">
          <div className="mdv-orbit mdv-orbit-one" />
          <div className="mdv-orbit mdv-orbit-two" />
          <div className="mdv-orbit mdv-orbit-three" />

          <div className="mdv-truck-art">
            <Truck size={95} strokeWidth={1.4} />
          </div>

          <div className="mdv-floating-box mdv-float-one">
            <Package size={27} />
          </div>

          <div className="mdv-floating-box mdv-float-two">
            <MapPin size={25} />
          </div>

          <div className="mdv-floating-box mdv-float-three">
            <CheckCircle2 size={26} />
          </div>
        </div>
      </section>

      {/* SHIPMENT STATISTICS */}

      <section className="mdv-stats">
        {statCards.map((item) => {
          const Icon = item.icon;

          return (
            <article
              className={`mdv-stat mdv-${item.color}`}
              key={item.title}
            >
              <div className="mdv-stat-top">
                <div className="mdv-stat-icon">
                  <Icon size={23} />
                </div>

                <ArrowUpRight
                  size={17}
                  className="mdv-stat-arrow"
                />
              </div>

              <span>{item.title}</span>

              <strong>
                {shipmentsLoading || shipmentError
                  ? "--"
                  : item.value}
              </strong>

              <small>{item.description}</small>
            </article>
          );
        })}
      </section>

      {/* ANALYTICS AND QUICK ACTIONS */}

      <div className="mdv-middle-grid">

        <section className="mdv-panel">
          <div className="mdv-panel-heading">
            <div>
              <h2>Shipment Analytics</h2>
              <p>Overview of your shipment distribution</p>
            </div>

            <span className="mdv-period">
              All Time
            </span>
          </div>

          <div className="mdv-chart-layout">

            <div
              className="mdv-donut"
              style={{
                background:
                  shipmentsLoading || shipmentError
                    ? "#403052"
                    : chartBackground
              }}
              role="img"
              aria-label={
                shipmentsLoading || shipmentError
                  ? "Shipment analytics unavailable"
                  : `${stats.pending} pending, ${stats.transit} in transit, ${stats.delivered} delivered`
              }
            >
              <div className="mdv-donut-center">
                <strong>
                  {shipmentsLoading || shipmentError
                    ? "--"
                    : stats.total}
                </strong>
                <span>Total Shipments</span>
              </div>
            </div>

            <div className="mdv-legend">
              {[
                {
                  title: "Pending",
                  value: stats.pending,
                  color: "#f5b65c"
                },
                {
                  title: "In Transit",
                  value: stats.transit,
                  color: "#60a5fa"
                },
                {
                  title: "Delivered",
                  value: stats.delivered,
                  color: "#34d399"
                }
              ].map((item) => (
                <div
                  className="mdv-legend-row"
                  key={item.title}
                >
                  <i style={{ background: item.color }} />
                  <span>{item.title}</span>
                  <strong>
                    {shipmentsLoading || shipmentError
                      ? "--"
                      : item.value}
                  </strong>
                </div>
              ))}
            </div>
          </div>

          <div className="mdv-performance">
            <div className="mdv-performance-heading">
              <span>Delivery Completion</span>

              <strong>
                {shipmentsLoading || shipmentError || !stats.total
                  ? "--"
                  : `${deliveryRate}%`}
              </strong>
            </div>

            <div className="mdv-progress">
              <div
                style={{
                  width: `${
                    shipmentsLoading || shipmentError
                      ? 0
                      : deliveryRate
                  }%`
                }}
              />
            </div>

            <p>
              Percentage of total shipments successfully delivered.
            </p>
          </div>
        </section>

        {/* QUICK ACTIONS */}

        <section className="mdv-panel">
          <div className="mdv-panel-heading">
            <div>
              <h2>Quick Actions</h2>
              <p>Access your daily logistics tools</p>
            </div>
          </div>

          <div className="mdv-quick-actions">
            {features.map((feature) => {
              const Icon = feature.icon;

              return (
                <Link
                  key={feature.title}
                  to={feature.path}
                  className="mdv-action"
                >
                  <div className="mdv-action-icon">
                    <Icon size={22} />
                  </div>

                  <div className="mdv-action-text">
                    <strong>{feature.title}</strong>
                    <span>{feature.description}</span>
                  </div>

                  <ArrowUpRight size={18} />
                </Link>
              );
            })}
          </div>

          <div className="mdv-secure-note">
            <ShieldCheck size={24} />
            <div>
              <strong>Your Client Workspace</strong>
              <p>
                Access your account and shipment information
                from one place.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* RECENT SHIPMENTS */}

      <section className="mdv-panel mdv-recent">
        <div className="mdv-panel-heading">
          <div>
            <h2>Recent Shipments</h2>
            <p>Your latest courier booking activity</p>
          </div>

          <Link
            to="/client/shipments"
            className="mdv-outline"
          >
            View All Shipments
            <ArrowUpRight size={16} />
          </Link>
        </div>

        <div className="mdv-table-toolbar">
          <div className="mdv-search">
            <Search size={18} />

            <input
              type="search"
              placeholder="Search AWB, receiver or destination..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <span>
            {shipmentsLoading || shipmentError
              ? "--"
              : `${recentShipments.length} shipment(s)`}
          </span>
        </div>

        {shipmentError ? (
          <div className="mdv-empty">
            <Package size={35} />
            <h3>Unable to load shipments</h3>
            <p>{shipmentError}</p>

            <button
              className="mdv-primary"
              onClick={() =>
                setRefreshKey((value) => value + 1)
              }
            >
              <RefreshCw size={16} />
              Retry
            </button>
          </div>
        ) : shipmentsLoading ? (
          <div className="mdv-empty">
            <RefreshCw size={30} className="mdv-spin" />
            <p>Loading shipments...</p>
          </div>
        ) : recentShipments.length === 0 ? (
          <div className="mdv-empty">
            <Package size={38} />

            <h3>
              {search
                ? "No matching shipments"
                : "No shipments yet"}
            </h3>

            <p>
              {search
                ? "Try another AWB or receiver name."
                : "Create your first courier booking."}
            </p>

            {!search && (
              <Link
                to="/client/bookings/new"
                className="mdv-primary"
              >
                <Plus size={17} />
                Create Booking
              </Link>
            )}
          </div>
        ) : (
          <div className="mdv-table-wrap">
            <table className="mdv-table">
              <thead>
                <tr>
                  <th>AWB Number</th>
                  <th>Receiver</th>
                  <th>Destination</th>
                  <th>Booking Date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {recentShipments.map((item) => (
                  <tr key={item.id || item.awb}>
                    <td>
                      <div className="mdv-awb">
                        <div className="mdv-package-icon">
                          <Package size={18} />
                        </div>

                        <strong>{item.awb || "-"}</strong>
                      </div>
                    </td>

                    <td>
                      {item.receiver_name ||
                        item.customer_name ||
                        "-"}
                    </td>

                    <td>
                      {item.destination_city || "-"}
                    </td>

                    <td>
                      {formatDate(
                        item.created_at || item.booking_date
                      )}
                    </td>

                    <td>
                      <span
                        className={`mdv-status ${getStatusGroup(
                          item.status
                        )}`}
                      >
                        <i />
                        {item.status || "Pending"}
                      </span>
                    </td>

                    <td>
                      {item.awb ? (
                        <Link
                          className="mdv-view"
                          to={`/client/shipments/${encodeURIComponent(
                            item.awb
                          )}`}
                        >
                          View
                          <ArrowUpRight size={15} />
                        </Link>
                      ) : (
                        "-"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* COMPANY PROFILE */}

      <section className="mdv-panel mdv-company">
        <div className="mdv-company-header">
          <div className="mdv-company-icon">
            <Building2 size={29} />
          </div>

          <div>
            <span>REGISTERED COMPANY</span>
            <h2>{client.company_name || "Company"}</h2>
          </div>

          <span className="mdv-account-status">
            <ShieldCheck size={15} />
            {client.status}
          </span>
        </div>

        <div className="mdv-company-grid">
          <div>
            <span>Contact Person</span>
            <strong>{client.contact_name || "-"}</strong>
          </div>

          <div>
            <span>
              <Mail size={15} />
              Email Address
            </span>
            <strong>{client.email || "-"}</strong>
          </div>

          <div>
            <span>
              <Phone size={15} />
              Phone Number
            </span>
            <strong>{client.phone || "-"}</strong>
          </div>
        </div>
      </section>

      <footer className="mdv-footer">
        <span>
          Mumbai Express · Client Logistics Workspace
        </span>

        <span>
          <ShieldCheck size={14} />
          Client Portal
        </span>
      </footer>
    </div>
  );
}
