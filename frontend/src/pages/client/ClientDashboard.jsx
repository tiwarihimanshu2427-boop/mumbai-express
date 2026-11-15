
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
      description: "Create a new courier shipment request.",
      icon: Plus,
      path: "/client/bookings/new"
    },
    {
      title: "My Shipments",
      description: "View your bookings and shipment status.",
      icon: Package,
      path: "/client/shipments"
    },
    {
      title: "Track Shipment",
      description: "Find and track shipments using AWB.",
      icon: MapPin,
      path: "/client/shipments"
    },
    {
      title: "Invoices",
      description: "Invoice management will be added next.",
      icon: FileText,
      path: null
    },
    {
      title: "Support",
      description: "Customer support integration is upcoming.",
      icon: Headphones,
      path: null
    }
  ];

  if (loading) {
    return (
      <div className="client-dashboard-loading">
        Loading Client Dashboard...
      </div>
    );
  }

  if (error) {
    return (
      <div className="client-dashboard-loading">
        <p>{error}</p>

        <button
          type="button"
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
    <div className="me-client-dashboard">

      {/* HEADER */}
      <header className="client-dashboard-header">
        <div>
          <span className="client-dashboard-eyebrow">
            CLIENT WORKSPACE
          </span>

          <h1>
            Welcome,{" "}
            {client.contact_name || client.company_name}
          </h1>

          <p>
            Manage your Mumbai Express logistics account.
          </p>
        </div>

        <span className="client-dashboard-status">
          <ShieldCheck size={16} />
          {client.status}
        </span>
      </header>

      {/* STATS */}
      <section className="me-client-stats">
        {[
          {
            title: "Total Bookings",
            value: stats.total,
            icon: Boxes,
            color: "purple"
          },
          {
            title: "Pending",
            value: stats.pending,
            icon: Clock3,
            color: "orange"
          },
          {
            title: "In Transit",
            value: stats.transit,
            icon: Truck,
            color: "blue"
          },
          {
            title: "Delivered",
            value: stats.delivered,
            icon: CheckCircle2,
            color: "green"
          }
        ].map((item) => {
          const Icon = item.icon;

          return (
            <div
              className="me-client-stat-card"
              key={item.title}
            >
              <div className={`me-client-stat-icon ${item.color}`}>
                <Icon size={22} />
              </div>

              <span>{item.title}</span>

              <strong>
                {shipmentsLoading ? "..." : item.value}
              </strong>
            </div>
          );
        })}
      </section>

      {/* COMPANY PROFILE */}
      <section className="client-dashboard-profile">
        <div className="client-dashboard-section-title">
          <Building2 size={21} />
          <h2>Company Profile</h2>
        </div>

        <div className="client-dashboard-info-grid">
          <div>
            <span>Company Name</span>
            <strong>{client.company_name || "—"}</strong>
          </div>

          <div>
            <span>Contact Person</span>
            <strong>{client.contact_name || "—"}</strong>
          </div>

          <div>
            <span>
              <Mail size={14} /> Email
            </span>
            <strong>{client.email || "—"}</strong>
          </div>

          <div>
            <span>
              <Phone size={14} /> Phone
            </span>
            <strong>{client.phone || "—"}</strong>
          </div>
        </div>
      </section>

      {/* WORKSPACE */}
      <h2 className="client-dashboard-features-heading">
        Your Logistics Workspace
      </h2>

      <section className="client-dashboard-features">
        {features.map((feature) => {
          const Icon = feature.icon;

          const content = (
            <>
              <div className="client-dashboard-feature-icon">
                <Icon size={23} />
              </div>

              <h3>{feature.title}</h3>
              <p>{feature.description}</p>

              {feature.path && (
                <span className="client-feature-action">
                  Open Feature
                  <ArrowUpRight size={16} />
                </span>
              )}
            </>
          );

          return feature.path ? (
            <Link
              key={feature.title}
              to={feature.path}
              className="client-dashboard-feature"
              style={{
                textDecoration: "none",
                color: "inherit"
              }}
            >
              {content}
            </Link>
          ) : (
            <div
              key={feature.title}
              className="client-dashboard-feature"
            >
              {content}
            </div>
          );
        })}
      </section>

      {/* RECENT SHIPMENTS */}
      <section className="me-client-recent">
        <div className="me-client-recent-header">
          <div>
            <h2>Recent Shipments</h2>
            <p>Latest courier bookings from your account.</p>
          </div>

          <Link to="/client/shipments">
            View All <ArrowUpRight size={16} />
          </Link>
        </div>

        <div className="me-client-recent-search">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search AWB, receiver or destination..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {shipmentError ? (
          <div className="me-client-empty">
            <p>{shipmentError}</p>
            <button
              type="button"
              onClick={() => setRefreshKey((value) => value + 1)}
            >
              Retry
            </button>
          </div>
        ) : shipmentsLoading ? (
          <div className="me-client-empty">
            Loading shipments...
          </div>
        ) : recentShipments.length === 0 ? (
          <div className="me-client-empty">
            <Package size={35} />

            <h3>
              {search ? "No matching shipments" : "No shipments yet"}
            </h3>

            <p>
              {search
                ? "Try searching with another AWB or name."
                : "Create your first courier booking to get started."}
            </p>

            {!search && (
              <Link to="/client/bookings/new">
                <Plus size={16} />
                Create Booking
              </Link>
            )}
          </div>
        ) : (
          <div className="me-client-table-scroll">
            <table className="me-client-table">
              <thead>
                <tr>
                  <th>AWB</th>
                  <th>Receiver</th>
                  <th>Destination</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {recentShipments.map((item) => (
                  <tr key={item.id || item.awb}>
                    <td>
                      <strong>{item.awb || "—"}</strong>
                    </td>

                    <td>
                      {item.receiver_name ||
                        item.customer_name ||
                        "—"}
                    </td>

                    <td>
                      {item.destination_city || "—"}
                    </td>

                    <td>
                      {formatDate(
                        item.created_at || item.booking_date
                      )}
                    </td>

                    <td>
                      <span
                        className={`me-client-status ${getStatusGroup(
                          item.status
                        )}`}
                      >
                        {item.status || "Pending"}
                      </span>
                    </td>

                    <td>
                      {item.awb ? (
                        <Link
                          to={`/client/shipments/${encodeURIComponent(
                            item.awb
                          )}`}
                        >
                          View Details
                        </Link>
                      ) : (
                        "—"
                      )}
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
