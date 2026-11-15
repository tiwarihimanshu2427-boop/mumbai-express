
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  PlusCircle,
  Trash2,
  Download,
  Package,
  RefreshCcw
} from "lucide-react";

import {
  fetchBookings,
  updateBookingStatusAPI,
  deleteBookingAPI
} from "../../services/bookingApi";

import "./allBookings.css";

const statuses = [
  "Booked",
  "Pending",
  "In Transit",
  "Delivered"
];

export default function AllBookings() {
  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);

  const loadBookings = useCallback(async (manual = false) => {
    if (manual) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const data = await fetchBookings();

      setBookings(Array.isArray(data) ? data : []);
      setError("");
    } catch (err) {
      console.error("FETCH BOOKINGS ERROR:", err);
      setError(err.message || "Failed to load bookings.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return bookings.filter((booking) => {
      const fields = [
        booking.bookingId,
        booking.awb,
        booking.senderName,
        booking.senderPhone,
        booking.receiverName,
        booking.receiverPhone,
        booking.senderCity,
        booking.receiverCity
      ];

      const matchesSearch = fields.some((value) =>
        String(value ?? "")
          .toLowerCase()
          .includes(query)
      );

      const matchesStatus =
        statusFilter === "All" ||
        (booking.status || "Pending") === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [bookings, search, statusFilter]);

  async function handleStatus(id, status) {
    if (updatingId !== null) return;

    setUpdatingId(id);

    try {
      const updated = await updateBookingStatusAPI(id, status);

      setBookings((previous) =>
        previous.map((booking) =>
          String(booking.id) === String(id)
            ? updated
            : booking
        )
      );

      setError("");
    } catch (err) {
      console.error("UPDATE STATUS ERROR:", err);
      alert(err.message || "Could not update status.");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleDelete(booking) {
    if (updatingId !== null) return;

    const confirmed = window.confirm(
      `Delete booking ${booking.awb || booking.bookingId}?`
    );

    if (!confirmed) return;

    setUpdatingId(booking.id);

    try {
      await deleteBookingAPI(booking.id);

      setBookings((previous) =>
        previous.filter(
          (item) => String(item.id) !== String(booking.id)
        )
      );

      setError("");
    } catch (err) {
      console.error("DELETE BOOKING ERROR:", err);
      alert(err.message || "Could not delete booking.");
    } finally {
      setUpdatingId(null);
    }
  }

  function exportCSV() {
    if (filtered.length === 0) {
      alert("No bookings to export.");
      return;
    }

    const headers = [
      "Booking ID",
      "AWB",
      "Date",
      "Sender",
      "Sender Phone",
      "Receiver",
      "Receiver Phone",
      "From",
      "To",
      "Weight",
      "Shipping Charge",
      "Payment Mode",
      "Status"
    ];

    const rows = filtered.map((b) => [
      b.bookingId,
      b.awb || b.bookingId,
      b.bookingDate ||
        b.createdAt?.slice(0, 10) ||
        "",
      b.senderName,
      b.senderPhone,
      b.receiverName,
      b.receiverPhone,
      b.senderCity,
      b.receiverCity,
      b.weight,
      b.shippingCharge,
      b.paymentMode,
      b.status
    ]);

    const escapeCell = (value) => {
      let text = String(value ?? "");

      // Prevent spreadsheet formula execution.
      if (/^\s*[=+\-@]/.test(text)) {
        text = "'" + text;
      }

      return `"${text.replace(/"/g, '""')}"`;
    };

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCell).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "mumbai-express-bookings.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  }

  const total = bookings.length;

  const pending = bookings.filter(
    (b) => b.status === "Pending" || b.status === "Booked"
  ).length;

  const inTransit = bookings.filter(
    (b) => b.status === "In Transit"
  ).length;

  const delivered = bookings.filter(
    (b) => b.status === "Delivered"
  ).length;

  return (
    <div className="me-all-page">
      <div className="me-all-header">
        <div>
          <h2>All Bookings</h2>
          <p>Manage and track Mumbai Express shipments</p>
        </div>

        <Link
          to="/bookings/new"
          className="me-all-primary"
        >
          <PlusCircle size={17} />
          New Booking
        </Link>
      </div>

      <div className="me-all-stats">
        {[
          ["Total Bookings", total],
          ["Pending", pending],
          ["In Transit", inTransit],
          ["Delivered", delivered]
        ].map(([label, value]) => (
          <div className="me-all-stat" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      <div className="me-all-card">
        <div className="me-all-toolbar">
          <div>
            <h3>Booking Management</h3>
            <p>
              {loading
                ? "Loading bookings..."
                : `${filtered.length} bookings found`}
            </p>
          </div>

          <div className="me-all-actions">
            <div className="me-all-search">
              <Search size={17} />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search AWB, sender, receiver..."
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Status</option>

              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="me-all-outline"
              onClick={() => loadBookings(true)}
              disabled={refreshing || loading}
              title="Refresh from database"
            >
              <RefreshCcw size={17} />
            </button>

            <button
              type="button"
              className="me-all-outline"
              onClick={exportCSV}
              disabled={loading}
            >
              <Download size={17} />
              Export CSV
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              padding: "12px 20px",
              color: "#b42318"
            }}
          >
            {error}
            <button
              type="button"
              onClick={() => loadBookings(true)}
              style={{
                marginLeft: 12,
                cursor: "pointer"
              }}
            >
              Retry
            </button>
          </div>
        )}

        <div className="me-all-table-wrap">
          <table className="me-all-table">
            <thead>
              <tr>
                <th>AWB / Booking ID</th>
                <th>Booking Date</th>
                <th>Sender</th>
                <th>Receiver</th>
                <th>Route</th>
                <th>Weight</th>
                <th>Charge</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {!loading &&
                filtered.map((booking) => (
                  <tr key={booking.id}>
                    <td>
                      <strong>
                        {booking.awb ||
                          booking.bookingId}
                      </strong>

                      <small>
                        {booking.bookingId}
                      </small>
                    </td>

                    <td>
                      {booking.bookingDate
                        ? String(
                            booking.bookingDate
                          ).slice(0, 10)
                        : booking.createdAt?.slice(0, 10) ||
                          "—"}
                    </td>

                    <td>
                      <strong>
                        {booking.senderName || "—"}
                      </strong>
                      <small>
                        {booking.senderPhone || ""}
                      </small>
                    </td>

                    <td>
                      <strong>
                        {booking.receiverName || "—"}
                      </strong>
                      <small>
                        {booking.receiverPhone || ""}
                      </small>
                    </td>

                    <td>
                      {booking.senderCity || "—"}
                      <span className="me-route-arrow">
                        {" → "}
                      </span>
                      {booking.receiverCity || "—"}
                    </td>

                    <td>
                      {booking.weight || 0} kg
                    </td>

                    <td>
                      ₹
                      {Number(
                        booking.shippingCharge ?? 0
                      ).toLocaleString("en-IN")}
                    </td>

                    <td>
                      <select
                        className={`me-status me-status-${String(
                          booking.status || "Pending"
                        )
                          .toLowerCase()
                          .replace(/\s+/g, "-")}`}
                        value={booking.status || "Pending"}
                        disabled={updatingId !== null}
                        onChange={(e) =>
                          handleStatus(
                            booking.id,
                            e.target.value
                          )
                        }
                      >
                        {statuses.map((status) => (
                          <option
                            key={status}
                            value={status}
                          >
                            {status}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="me-delete-btn"
                        title="Delete booking"
                        disabled={updatingId !== null}
                        onClick={() =>
                          handleDelete(booking)
                        }
                      >
                        <Trash2 size={17} />
                      </button>
                    </td>
                  </tr>
                ))}

              {loading && (
                <tr>
                  <td colSpan={9}>
                    <div className="me-all-empty">
                      <Package size={38} />
                      <h3>Loading bookings...</h3>
                      <p>
                        Fetching data from Mumbai Express
                        database.
                      </p>
                    </div>
                  </td>
                </tr>
              )}

              {!loading &&
                !error &&
                filtered.length === 0 && (
                  <tr>
                    <td colSpan={9}>
                      <div className="me-all-empty">
                        <Package size={38} />
                        <h3>No bookings found</h3>

                        <p>
                          {bookings.length === 0
                            ? "Create your first booking to get started."
                            : "Try changing the search or status filter."}
                        </p>

                        {bookings.length === 0 && (
                          <Link to="/bookings/new">
                            Create Booking
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
