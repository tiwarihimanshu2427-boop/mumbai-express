
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Copy,
  IndianRupee,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  ShieldCheck,
  Truck,
  UserRound
} from "lucide-react";

import ClientPOD from "./ClientPOD";
import "./clientPOD.css";
import "./clientBookingDetails.css";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

function display(value) {
  return value === null ||
    value === undefined ||
    String(value).trim() === ""
    ? "—"
    : String(value);
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function formatCurrency(value) {
  if (value === null || value === undefined || value === "") {
    return "Not confirmed";
  }

  const amount = Number(value);

  if (!Number.isFinite(amount)) return "Not confirmed";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR"
  }).format(amount);
}

function getStatusGroup(value) {
  const status = String(value || "Pending")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ");

  if (["delivered", "completed"].includes(status)) {
    return "delivered";
  }

  if (
    [
      "in transit",
      "shipped",
      "picked up",
      "dispatched",
      "out for delivery"
    ].includes(status)
  ) {
    return "transit";
  }

  return "pending";
}

function Detail({ label, value }) {
  return (
    <div className="cbd-detail-item">
      <span>{label}</span>
      <strong>{display(value)}</strong>
    </div>
  );
}

export default function ClientBookingDetails() {
  const { awb } = useParams();
  const navigate = useNavigate();

  const [booking, setBooking] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const fetchBooking = useCallback(async (signal) => {
    const token = sessionStorage.getItem("me_client_token");

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API}/api/client/bookings/${encodeURIComponent(awb)}`,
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
          data.message || "Shipment not found."
        );
      }

      const record = data.booking || data.data;

      if (!record || typeof record !== "object") {
        throw new Error("Shipment information not available.");
      }

      const history =
        data.tracking_events ||
        data.trackingEvents ||
        data.events ||
        record.tracking_events ||
        record.trackingEvents ||
        record.events ||
        [];

      if (!signal.aborted) {
        setBooking(record);
        setEvents(Array.isArray(history) ? history : []);
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(
          err instanceof TypeError
            ? "Unable to connect to backend server."
            : err.message || "Unable to load shipment."
        );
      }
    } finally {
      if (!signal.aborted) {
        setLoading(false);
      }
    }
  }, [awb, navigate]);

  useEffect(() => {
    const controller = new AbortController();

    fetchBooking(controller.signal);

    return () => controller.abort();
  }, [fetchBooking, reloadKey]);

  async function copyAWB() {
    if (!booking?.awb) return;

    try {
      await navigator.clipboard.writeText(String(booking.awb));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  if (loading) {
    return (
      <div className="cbd-state">
        <Package size={32} />
        <h2>Loading shipment details...</h2>
      </div>
    );
  }

  if (error) {
    return (
      <div className="cbd-state">
        <Package size={34} />
        <h2>Unable to load shipment</h2>
        <p>{error}</p>

        <div className="cbd-state-actions">
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            <RefreshCw size={16} />
            Try Again
          </button>

          <Link to="/client/shipments">
            Back to Shipments
          </Link>
        </div>
      </div>
    );
  }

  if (!booking) return null;

  const status = booking.status || "Pending";
  const statusGroup = getStatusGroup(status);

  const senderAddress = [
    booking.sender_address,
    booking.sender_city,
    booking.sender_state,
    booking.sender_pincode
  ].filter(Boolean).join(", ");

  const receiverAddress = [
    booking.receiver_address,
    booking.receiver_city || booking.destination_city,
    booking.receiver_state,
    booking.receiver_pincode
  ].filter(Boolean).join(", ");

  const sortedEvents = [...events].sort((a, b) => {
    const aTime = new Date(
      a.created_at || a.event_time || a.timestamp || 0
    ).getTime();

    const bTime = new Date(
      b.created_at || b.event_time || b.timestamp || 0
    ).getTime();

    return (Number.isFinite(bTime) ? bTime : 0) -
      (Number.isFinite(aTime) ? aTime : 0);
  });

  return (
    <div className="cbd-page">

      {/* PAGE HEADER */}
      <div className="cbd-premium-header">
        <div>
          <Link to="/client/shipments" className="cbd-back">
            <ArrowLeft size={17} />
            My Shipments
          </Link>

          <h1>Shipment Details</h1>

          <p>
            View your booking information and shipment progress.
          </p>
        </div>

        <button
          type="button"
          className="cbd-refresh-button"
          onClick={() => setReloadKey((key) => key + 1)}
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      {/* AWB SUMMARY */}
      <section className="cbd-summary-card">
        <div className="cbd-summary-main">
          <div className="cbd-summary-icon">
            <Package size={27} />
          </div>

          <div>
            <span>SHIPMENT AWB NUMBER</span>
            <h2>{display(booking.awb)}</h2>
          </div>

          <button
            type="button"
            onClick={copyAWB}
            className="cbd-copy-button"
          >
            <Copy size={17} />
            {copied ? "Copied" : "Copy"}
          </button>
        </div>

        <div className="cbd-summary-bottom">
          <span className={`cbd-status cbd-status-${statusGroup}`}>
            {statusGroup === "delivered" ? (
              <CheckCircle2 size={16} />
            ) : statusGroup === "transit" ? (
              <Truck size={16} />
            ) : (
              <Clock3 size={16} />
            )}
            {status}
          </span>

          <span>
            <CalendarDays size={16} />
            Booked: {formatDate(
              booking.created_at || booking.booking_date
            )}
          </span>

          <span>
            <ShieldCheck size={16} />
            Mumbai Express Shipment
          </span>
        </div>
      </section>

      {/* MAIN DETAILS */}
      <div className="cbd-premium-grid">

        {/* SENDER */}
        <section className="cbd-card cbd-premium-card">
          <h2>
            <UserRound size={21} />
            Sender Information
          </h2>

          <div className="cbd-detail-grid">
            <Detail
              label="Sender Name"
              value={booking.sender_name}
            />

            <Detail
              label="Sender Phone"
              value={booking.sender_phone}
            />
          </div>

          <div className="cbd-address-block">
            <MapPin size={18} />
            <div>
              <span>Pickup Address</span>
              <strong>{display(senderAddress)}</strong>
            </div>
          </div>
        </section>

        {/* RECEIVER */}
        <section className="cbd-card cbd-premium-card">
          <h2>
            <MapPin size={21} />
            Receiver Information
          </h2>

          <div className="cbd-detail-grid">
            <Detail
              label="Receiver Name"
              value={booking.receiver_name}
            />

            <Detail
              label="Receiver Phone"
              value={booking.receiver_phone}
            />
          </div>

          <div className="cbd-address-block">
            <MapPin size={18} />
            <div>
              <span>Delivery Address</span>
              <strong>{display(receiverAddress)}</strong>
            </div>
          </div>
        </section>

        {/* PACKAGE */}
        <section className="cbd-card cbd-premium-card">
          <h2>
            <Package size={21} />
            Package Information
          </h2>

          <div className="cbd-detail-grid">
            <Detail
              label="Weight"
              value={
                booking.weight != null
                  ? `${booking.weight} kg`
                  : null
              }
            />

            <Detail
              label="Pieces"
              value={booking.pieces}
            />

            <Detail
              label="Courier Partner"
              value={booking.courier_partner}
            />

            <Detail
              label="Booking ID"
              value={booking.id}
            />
          </div>

          {booking.remarks && (
            <div className="cbd-remarks">
              <span>Additional Remarks</span>
              <p>{booking.remarks}</p>
            </div>
          )}
        </section>

        {/* CHARGES */}
        <section className="cbd-card cbd-premium-card">
          <h2>
            <IndianRupee size={21} />
            Shipping & Charges
          </h2>

          <div className="cbd-detail-grid">
            <Detail
              label="Shipping Charges"
              value={formatCurrency(
                booking.shipping_charge ??
                booking.shipping_charges ??
                booking.amount
              )}
            />

            <Detail
              label="Payment Mode"
              value={booking.payment_mode}
            />

            <Detail
              label="Payment Status"
              value={booking.payment_status}
            />

            <Detail
              label="Booking Status"
              value={status}
            />
          </div>

          <p className="cbd-charge-note">
            Final charges and payment information are
            provided by Mumbai Express.
          </p>
        </section>
      </div>

      {/* TRACKING */}
      <section className="cbd-card cbd-tracking-card">
        <div className="cbd-tracking-header">
          <div>
            <h2>
              <Truck size={22} />
              Shipment Tracking
            </h2>

            <p>
              Tracking events recorded for this shipment.
            </p>
          </div>

          <span className={`cbd-status cbd-status-${statusGroup}`}>
            {status}
          </span>
        </div>

        {sortedEvents.length === 0 ? (
          <div className="cbd-tracking-empty">
            <Clock3 size={32} />
            <h3>No tracking updates yet</h3>
            <p>
              Current shipment status: {status}.
              Tracking history will appear here when
              updates are available.
            </p>
          </div>
        ) : (
          <div className="cbd-timeline">
            {sortedEvents.map((event, index) => (
              <div
                className="cbd-timeline-item"
                key={event.id || index}
              >
                <div className="cbd-timeline-dot" />

                <div className="cbd-timeline-content">
                  <div className="cbd-timeline-top">
                    <strong>
                      {display(
                        event.status ||
                        event.event_type ||
                        event.title
                      )}
                    </strong>

                    <span>
                      {formatDate(
                        event.created_at ||
                        event.event_time ||
                        event.timestamp
                      )}
                    </span>
                  </div>

                  {(event.location || event.city) && (
                    <p>
                      <MapPin size={14} />
                      {event.location || event.city}
                    </p>
                  )}

                  {(event.description || event.remarks) && (
                    <p>
                      {event.description || event.remarks}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <ClientPOD key={booking.awb} awb={booking.awb} />

      {/* FOOTER */}
      <div className="cbd-bottom-actions">
        <Link to="/client/shipments">
          <ArrowLeft size={17} />
          Back to My Shipments
        </Link>

        <Link to="/client/bookings/new">
          Create Another Booking
          <ArrowUpRight size={17} />
        </Link>
      </div>
    </div>
  );
}
