
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Package,
  Plus,
  RefreshCw,
  Search,
  Truck,
  X
} from "lucide-react";

import "./clientShipments.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const PAGE_SIZE = 10;

function normalizeStatus(value) {
  return String(value || "Pending")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ");
}

function statusGroup(value) {
  const status = normalizeStatus(value);

  if (["delivered", "completed"].includes(status)) {
    return "delivered";
  }

  if (
    [
      "in transit",
      "shipped",
      "dispatched",
      "picked up",
      "out for delivery"
    ].includes(status)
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

export default function ClientShipments() {
  const navigate = useNavigate();

  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const loadBookings = useCallback(async (signal) => {
    const token = sessionStorage.getItem("me_client_token");

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/api/client/bookings`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          },
          signal
        }
      );

      if (response.status === 401 || response.status === 403) {
        sessionStorage.removeItem("me_client_token");
        sessionStorage.removeItem("me_client_user");
        navigate("/login", { replace: true });
        return;
      }

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(
          data.message || "Failed to load shipments."
        );
      }

      const records = Array.isArray(data.bookings)
        ? data.bookings
        : Array.isArray(data.shipments)
          ? data.shipments
          : Array.isArray(data.data)
            ? data.data
            : [];

      if (!signal.aborted) {
        setBookings(records);
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(
          err instanceof TypeError
            ? "Unable to connect to backend server."
            : err.message || "Failed to load shipments."
        );
      }
    } finally {
      if (!signal.aborted) {
        setLoading(false);
      }
    }
  }, [navigate]);

  useEffect(() => {
    const controller = new AbortController();

    loadBookings(controller.signal);

    return () => controller.abort();
  }, [loadBookings, reloadKey]);

  const stats = useMemo(() => ({
    total: bookings.length,
    pending: bookings.filter(
      (booking) => statusGroup(booking.status) === "pending"
    ).length,
    transit: bookings.filter(
      (booking) => statusGroup(booking.status) === "transit"
    ).length,
    delivered: bookings.filter(
      (booking) => statusGroup(booking.status) === "delivered"
    ).length
  }), [bookings]);

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return bookings
      .filter((booking) => {
        if (
          statusFilter !== "all" &&
          statusGroup(booking.status) !== statusFilter
        ) {
          return false;
        }

        if (!keyword) return true;

        return [
          booking.awb,
          booking.receiver_name,
          booking.receiver_city,
          booking.destination_city,
          booking.sender_name,
          booking.status
        ].some((value) =>
          String(value || "").toLowerCase().includes(keyword)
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
      });
  }, [bookings, search, statusFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);

  const paginated = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  function updateSearch(value) {
    setSearch(value);
    setPage(1);
  }

  function updateStatus(value) {
    setStatusFilter(value);
    setPage(1);
  }

  function refresh() {
    setReloadKey((previous) => previous + 1);
  }

  const filters = [
    { value: "all", label: "All Shipments", count: stats.total },
    { value: "pending", label: "Pending", count: stats.pending },
    { value: "transit", label: "In Transit", count: stats.transit },
    { value: "delivered", label: "Delivered", count: stats.delivered }
  ];

  return (
    <div className="client-shipments-page">

      {/* HEADER */}
      <div className="client-shipments-header">
        <div>
          <Link
            to="/client/dashboard"
            className="client-back-link"
          >
            <ArrowLeft size={16} />
            Dashboard
          </Link>

          <h1>My Shipments</h1>
          <p>
            Manage and track your Mumbai Express bookings.
          </p>
        </div>

        <Link
          to="/client/bookings/new"
          className="client-primary-btn"
        >
          <Plus size={18} />
          Create Booking
        </Link>
      </div>

      {/* STATS */}
      <div className="client-shipment-stats">
        {[
          {
            label: "Total Shipments",
            count: stats.total,
            icon: Package,
            color: "purple"
          },
          {
            label: "Pending",
            count: stats.pending,
            icon: Clock3,
            color: "orange"
          },
          {
            label: "In Transit",
            count: stats.transit,
            icon: Truck,
            color: "blue"
          },
          {
            label: "Delivered",
            count: stats.delivered,
            icon: CheckCircle2,
            color: "green"
          }
        ].map((item) => {
          const Icon = item.icon;

          return (
            <div
              className="client-stat-card me-shipment-stat"
              key={item.label}
            >
              <div className={`me-shipment-stat-icon ${item.color}`}>
                <Icon size={21} />
              </div>

              <span>{item.label}</span>

              <strong>{loading ? "..." : item.count}</strong>
            </div>
          );
        })}
      </div>

      {/* SHIPMENTS PANEL */}
      <div className="client-shipments-panel">

        <div className="me-shipments-panel-header">
          <div>
            <h2>Shipment Records</h2>
            <p>Search, filter and open your shipment details.</p>
          </div>

          <button
            type="button"
            className="client-refresh-btn"
            onClick={refresh}
            disabled={loading}
          >
            <RefreshCw size={17} />
            Refresh
          </button>
        </div>

        {/* FILTERS */}
        <div className="me-shipment-filters">
          {filters.map((filter) => (
            <button
              type="button"
              key={filter.value}
              className={
                statusFilter === filter.value
                  ? "me-shipment-filter active"
                  : "me-shipment-filter"
              }
              onClick={() => updateStatus(filter.value)}
            >
              {filter.label}
              <span>{loading ? "..." : filter.count}</span>
            </button>
          ))}
        </div>

        {/* SEARCH */}
        <div className="client-shipments-toolbar">
          <div className="client-search">
            <Search size={18} />

            <input
              type="search"
              placeholder="Search AWB, receiver, city or status..."
              value={search}
              onChange={(e) => updateSearch(e.target.value)}
            />

            {search && (
              <button
                type="button"
                className="me-clear-search"
                onClick={() => updateSearch("")}
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <span className="me-shipment-result-count">
            {filtered.length} shipment(s)
          </span>
        </div>

        {error && (
          <div className="client-error" role="alert">
            {error}

            <button
              type="button"
              onClick={refresh}
            >
              Try Again
            </button>
          </div>
        )}

        {loading ? (
          <div className="client-empty">
            Loading shipments...
          </div>
        ) : error ? null : filtered.length === 0 ? (
          <div className="client-empty">
            <Package size={36} />

            <h3>No shipments found</h3>

            <p>
              {search || statusFilter !== "all"
                ? "Try changing your search or status filter."
                : "Your bookings will appear here once created."}
            </p>

            {!search && statusFilter === "all" && (
              <Link
                to="/client/bookings/new"
                className="client-primary-btn"
              >
                <Plus size={17} />
                Create First Booking
              </Link>
            )}
          </div>
        ) : (
          <>
            <div className="client-table-wrap">
              <table className="client-shipments-table">
                <thead>
                  <tr>
                    <th>AWB Number</th>
                    <th>Receiver</th>
                    <th>Destination</th>
                    <th>Weight</th>
                    <th>Status</th>
                    <th>Booking Date</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {paginated.map((booking) => {
                    const group = statusGroup(booking.status);

                    return (
                      <tr key={booking.id || booking.awb}>
                        <td className="client-awb">
                          {booking.awb ? (
                            <Link
                              to={`/client/shipments/${encodeURIComponent(
                                booking.awb
                              )}`}
                              className="me-awb-link"
                            >
                              {booking.awb}
                            </Link>
                          ) : (
                            "—"
                          )}
                        </td>

                        <td>
                          {booking.receiver_name || "—"}
                        </td>

                        <td>
                          {booking.receiver_city ||
                            booking.destination_city ||
                            "—"}
                        </td>

                        <td>
                          {booking.weight != null
                            ? `${booking.weight} kg`
                            : "—"}
                        </td>

                        <td>
                          <span
                            className={`client-status-pill me-status-${group}`}
                          >
                            {booking.status || "Pending"}
                          </span>
                        </td>

                        <td>
                          {formatDate(
                            booking.created_at ||
                            booking.booking_date
                          )}
                        </td>

                        <td>
                          {booking.awb ? (
                            <Link
                              className="me-shipment-view"
                              to={`/client/shipments/${encodeURIComponent(
                                booking.awb
                              )}`}
                            >
                              View
                              <ArrowUpRight size={15} />
                            </Link>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* PAGINATION */}
            <div className="me-shipment-pagination">
              <span>
                Showing{" "}
                {(currentPage - 1) * PAGE_SIZE + 1}–
                {Math.min(
                  currentPage * PAGE_SIZE,
                  filtered.length
                )}{" "}
                of {filtered.length}
              </span>

              <div>
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  <ChevronLeft size={17} />
                  Previous
                </button>

                <span>
                  Page {currentPage} of {totalPages}
                </span>

                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  Next
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
