
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  MapPin,
  Package,
  Search,
  Truck
} from "lucide-react";

import TrackingTools from "../TrackingTools";
import "./clientTracking.css";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

function getStatusType(status) {
  const value = String(status || "Pending")
    .toLowerCase()
    .replace(/[_-]+/g, " ");

  if (["delivered", "completed"].includes(value)) {
    return "delivered";
  }

  if (
    ["in transit", "shipped", "dispatched",
      "picked up", "out for delivery"].includes(value)
  ) {
    return "transit";
  }

  return "pending";
}

export default function ClientTracking() {
  const navigate = useNavigate();

  const [awb, setAwb] = useState("");
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function trackShipment(event) {
    if (loading) return;
    event.preventDefault();

    const number = awb.trim();

    if (!number) {
      setError("Please enter an AWB number.");
      return;
    }

    setLoading(true);
    setError("");
    setBooking(null);

    try {
      const token = sessionStorage.getItem("me_client_token");

      if (!token) {
        navigate("/login", { replace: true });
        return;
      }

      const response = await fetch(
        `${API}/api/client/bookings/${encodeURIComponent(number)}`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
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

      if (!record || !record.awb) {
        throw new Error("Shipment information not available.");
      }

      setBooking(record);
    } catch (err) {
      setError(
        err instanceof TypeError
          ? "Unable to connect to backend server."
          : err.message || "Unable to track shipment."
      );
    } finally {
      setLoading(false);
    }
  }

  const status = booking?.status || "Pending";
  const statusType = getStatusType(status);

  return (
    <div className="ct-page">
      <div className="ct-header">
        <div className="ct-header-icon">
          <MapPin size={26} />
        </div>

        <div>
          <h1>Track Shipment</h1>
          <p>
            Enter your AWB number to check shipment status.
          </p>
        </div>
      </div>

      <div className="ct-search-card">
        <div className="ct-search-heading">
          <h2>Track Your Courier</h2>
          <p>
            Get the latest available status of your booking.
          </p>
        </div>

        <form onSubmit={trackShipment} className="ct-form">
          <div className="ct-input-wrap">
            <Search size={20} />
            <input
              type="text"
              placeholder="Enter AWB Number"
              value={awb}
              onChange={(event) => {
                setAwb(event.target.value);
                setError("");
                setBooking(null);
              }}
              required
            />
          </div>

          <button type="submit" disabled={loading}>
            {loading ? "Tracking..." : "Track Now"}
            <ArrowRight size={18} />
          </button>
        </form>

        {error && (
          <div className="ct-error" role="alert">
            {error}
          </div>
        )}
      </div>

      {booking && (
        <div className="ct-result-card">
          <div className="ct-result-top">
            <div>
              <span>SHIPMENT FOUND</span>
              <h2>{booking.awb}</h2>
            </div>

            <span className={`ct-status ct-${statusType}`}>
              {statusType === "delivered" ? (
                <CheckCircle2 size={17} />
              ) : statusType === "transit" ? (
                <Truck size={17} />
              ) : (
                <Clock3 size={17} />
              )}
              {status}
            </span>
          </div>

          <TrackingTools
  key={booking.awb}
  booking={booking}
  busy={loading}
  onRefresh={() => trackShipment({
    preventDefault() {}
  })}
/>

<div className="ct-result-grid">
            <div>
              <span>Receiver</span>
              <strong>{booking.receiver_name || "—"}</strong>
            </div>

            <div>
              <span>Destination</span>
              <strong>
                {booking.receiver_city ||
                  booking.destination_city ||
                  "—"}
              </strong>
            </div>

            <div>
              <span>Weight</span>
              <strong>
                {booking.weight != null
                  ? `${booking.weight} kg`
                  : "—"}
              </strong>
            </div>

            <div>
              <span>Current Status</span>
              <strong>{status}</strong>
            </div>
          </div>

          <Link
            to={`/client/shipments/${encodeURIComponent(booking.awb)}`}
            className="ct-details-link"
          >
            View Full Tracking
            <ArrowRight size={18} />
          </Link>
        </div>
      )}

      <div className="ct-help-card">
        <Package size={23} />

        <div>
          <h3>Where can I find my AWB number?</h3>
          <p>
            Your AWB number is available in My Shipments
            after a booking is created.
          </p>
        </div>

        <Link to="/client/shipments">
          My Shipments
          <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}
