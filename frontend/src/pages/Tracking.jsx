
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  Package,
  Truck,
  CheckCircle2,
  MapPin,
  Clock3,
  Plus,
  X,
  Save,
  RefreshCw,
  ArrowRight
} from "lucide-react";

import { fetchBookings } from "../services/bookingApi";

import {
  trackShipmentAPI,
  fetchTrackingEventsAPI,
  addTrackingEventAPI
} from "../services/trackingApi";

import TrackingTools from "./TrackingTools";
import "./tracking.css";

const STATUS_OPTIONS = ["Pending", "In Transit", "Delivered"];

const defaultEvent = (status = "In Transit") => ({
  status,
  title: "",
  location: "",
  description: ""
});

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short"
      });
}

function getAWB(booking) {
  return booking?.awb || booking?.bookingId || "—";
}

function StatusIcon({ status, size = 19 }) {
  if (status === "Delivered") {
    return <CheckCircle2 size={size} />;
  }

  if (status === "In Transit") {
    return <Truck size={size} />;
  }

  return <Package size={size} />;
}

export default function Tracking() {
  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedAwb, setSelectedAwb] = useState("");
  const [shipment, setShipment] = useState(null);
  const [events, setEvents] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [eventForm, setEventForm] = useState(defaultEvent());
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [tracking, setTracking] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadBookings = useCallback(async () => {
    try {
      const data = await fetchBookings();
      setBookings(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("LOAD BOOKINGS:", error);
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const selectedBooking = useMemo(() => {
    if (!selectedAwb) return null;

    const booking = bookings.find(
      (item) => getAWB(item) === selectedAwb
    );

    if (booking) {
      return {
        ...booking,
        status: shipment?.status || booking.status
      };
    }

    if (!shipment) return null;

    return {
      id: shipment.awb,
      awb: shipment.awb,
      status: shipment.status,
      senderCity: shipment.origin,
      receiverCity: shipment.destination,
      receiverName: shipment.receiverName,
      bookingDate: shipment.bookingDate,
      createdAt: shipment.createdAt,
      courierPartner: shipment.courierPartner
    };
  }, [bookings, selectedAwb, shipment]);

  const latestBookings = useMemo(
    () =>
      [...bookings]
        .sort((a, b) =>
          String(b.createdAt || "").localeCompare(
            String(a.createdAt || "")
          )
        )
        .slice(0, 8),
    [bookings]
  );

  const delivered = bookings.filter(
    (b) => b.status === "Delivered"
  ).length;

  const inTransit = bookings.filter(
    (b) => b.status === "In Transit"
  ).length;

  const pending = bookings.filter(
    (b) =>
      !b.status ||
      b.status === "Pending" ||
      b.status === "Booked"
  ).length;

  async function loadShipment(awb) {
    const cleanAwb = String(awb || "").trim();

    if (!cleanAwb) {
      setMessage("Enter an AWB number.");
      return;
    }

    setTracking(true);
    setMessage("");
    setSelectedAwb("");
    setShipment(null);
    setEvents([]);

    try {
      const [shipmentData, eventData] = await Promise.all([
        trackShipmentAPI(cleanAwb),
        fetchTrackingEventsAPI(cleanAwb)
      ]);

      setShipment(shipmentData);
      setEvents(eventData);
      setSelectedAwb(shipmentData.awb);
      setSearch(shipmentData.awb);
    } catch (error) {
      setMessage(
        error.message || "Shipment not found."
      );
    } finally {
      setTracking(false);
    }
  }

  function searchShipment(e) {
    e.preventDefault();
    loadShipment(search);
  }

  function selectBooking(booking) {
    loadShipment(getAWB(booking));
  }

  function openNewEvent() {
    if (!selectedBooking) return;

    const status =
      selectedBooking.status === "Pending" ||
      selectedBooking.status === "Booked"
        ? "In Transit"
        : selectedBooking.status || "In Transit";

    setEventForm(defaultEvent(status));
    setShowForm(true);
  }

  async function saveEvent(e) {
    e.preventDefault();

    if (!selectedBooking || saving) return;

    setSaving(true);

    try {
      await addTrackingEventAPI(
        getAWB(selectedBooking),
        eventForm
      );

      setShowForm(false);

      await Promise.all([
        loadShipment(getAWB(selectedBooking)),
        loadBookings()
      ]);
    } catch (error) {
      alert(
        error.message || "Unable to save tracking event."
      );
    } finally {
      setSaving(false);
    }
  }

  async function refreshTracking() {
    if (!selectedAwb) return;

    await Promise.all([
      loadShipment(selectedAwb),
      loadBookings()
    ]);
  }

  return (
    <div className="me-tracking-page">
      <div className="me-tracking-heading">
        <div>
          <h2>Shipment Tracking</h2>
          <p>
            Track shipments and manage delivery events
          </p>
        </div>

        <span className="me-tracking-heading-label">
          <Truck size={17} />
          Mumbai Express Tracking
        </span>
      </div>

      <div className="me-tracking-stats">
        {[
          {
            label: "Total Shipments",
            value: bookings.length,
            icon: Package
          },
          {
            label: "Pending",
            value: pending,
            icon: Clock3
          },
          {
            label: "In Transit",
            value: inTransit,
            icon: Truck
          },
          {
            label: "Delivered",
            value: delivered,
            icon: CheckCircle2
          }
        ].map((item) => {
          const Icon = item.icon;

          return (
            <div
              className="me-tracking-stat"
              key={item.label}
            >
              <Icon size={23} />
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          );
        })}
      </div>

      <div className="me-tracking-search-card">
        <div>
          <h3>Track Your Shipment</h3>
          <p>
            Enter AWB number to view tracking details
          </p>
        </div>

        <form onSubmit={searchShipment}>
          <div className="me-tracking-search-input">
            <Search size={20} />

            <input
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
              placeholder="Enter AWB number..."
              required
            />
          </div>

          <button
            type="submit"
            className="me-tracking-primary"
            disabled={tracking}
          >
            {tracking
              ? "Searching..."
              : "Track Shipment"}
            <ArrowRight size={17} />
          </button>
        </form>

        {message && (
          <div className="me-tracking-message" role="alert">
            {message}
          </div>
        )}
      </div>

      {selectedBooking && (
        <>
          <div className="me-tracking-detail-card">
            <div className="me-tracking-detail-head">
              <div>
                <span>
                  Shipment Tracking Number
                </span>
                <h3>{getAWB(selectedBooking)}</h3>
              </div>

              <div className="me-tracking-detail-actions">
                <span
                  className={`me-tracking-badge ${String(
                    selectedBooking.status || "Pending"
                  )
                    .toLowerCase()
                    .replace(/\s+/g, "-")}`}
                >
                  <StatusIcon
                    status={selectedBooking.status}
                    size={16}
                  />
                  {selectedBooking.status || "Pending"}
                </span>

                <button
                  type="button"
                  className="me-tracking-primary"
                  onClick={openNewEvent}
                >
                  <Plus size={17} />
                  Add Tracking Event
                </button>
              </div>
            </div>

            <div className="me-tracking-route">
              <div>
                <span>Origin</span>
                <strong>
                  {selectedBooking.senderCity ||
                    "Not specified"}
                </strong>
                <small>
                  {selectedBooking.senderState || ""}
                </small>
              </div>

              <div className="me-tracking-route-line">
                <Truck size={22} />
              </div>

              <div>
                <span>Destination</span>
                <strong>
                  {selectedBooking.receiverCity ||
                    "Not specified"}
                </strong>
                <small>
                  {selectedBooking.receiverState || ""}
                </small>
              </div>
            </div>

            <div className="me-tracking-info-grid">
              <div>
                <span>Sender</span>
                <strong>
                  {selectedBooking.senderName || "—"}
                </strong>
              </div>

              <div>
                <span>Receiver</span>
                <strong>
                  {selectedBooking.receiverName || "—"}
                </strong>
              </div>

              <div>
                <span>Booking Date</span>
                <strong>
                  {selectedBooking.bookingDate
                    ? String(
                        selectedBooking.bookingDate
                      ).slice(0, 10)
                    : formatDate(
                        selectedBooking.createdAt
                      )}
                </strong>
              </div>

              <div>
                <span>Weight</span>
                <strong>
                  {selectedBooking.weight || "—"} kg
                </strong>
              </div>

              <div>
                <span>Service Type</span>
                <strong>
                  {selectedBooking.serviceType || "—"}
                </strong>
              </div>

              <div>
                <span>Current Status</span>
                <strong>
                  {selectedBooking.status || "Pending"}
                </strong>
              </div>
            </div>
          </div>

          <TrackingTools
  key={selectedAwb}
  booking={selectedBooking}
  events={events}
  historyAvailable={true}
  onRefresh={refreshTracking}
  busy={tracking}
/>

<div className="me-tracking-timeline-card">
            <div className="me-tracking-section-head">
              <div>
                <h3>Shipment Timeline</h3>
                <p>
                  Shipment movement and status history
                </p>
              </div>

              <button
                type="button"
                className="me-tracking-outline"
                onClick={refreshTracking}
                disabled={tracking}
              >
                <RefreshCw size={16} />
                Refresh
              </button>
            </div>

            <div className="me-tracking-timeline">
              {[...events]
                .reverse()
                .map((event, index) => (
                  <div
                    className={`me-tracking-event ${
                      index === 0 ? "latest" : ""
                    }`}
                    key={event.id}
                  >
                    <div className="me-tracking-event-icon">
                      <StatusIcon
                        status={event.status}
                      />
                    </div>

                    <div className="me-tracking-event-content">
                      <div className="me-tracking-event-top">
                        <h4>{event.title}</h4>
                        <span>
                          {formatDate(event.createdAt)}
                        </span>
                      </div>

                      <p>
                        {event.description ||
                          "Status updated."}
                      </p>

                      <div className="me-tracking-event-meta">
                        <span>
                          <MapPin size={14} />
                          {event.location ||
                            "Location not specified"}
                        </span>

                        <span>{event.status}</span>
                      </div>
                    </div>
                  </div>
                ))}

              {events.length === 0 && (
                <p className="me-tracking-message">
                  No tracking events recorded yet.
                </p>
              )}
            </div>
          </div>
        </>
      )}

      <div className="me-tracking-recent-card">
        <div className="me-tracking-section-head">
          <div>
            <h3>Recent Shipments</h3>
            <p>
              Select any shipment to view its tracking history
            </p>
          </div>

          <button
            type="button"
            className="me-tracking-outline"
            onClick={loadBookings}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        <div className="me-tracking-table-wrap">
          <table className="me-tracking-table">
            <thead>
              <tr>
                <th>AWB / Booking ID</th>
                <th>Sender</th>
                <th>Receiver</th>
                <th>Destination</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {latestBookings.map((booking) => (
                <tr key={booking.id}>
                  <td>
                    <strong>
                      {getAWB(booking)}
                    </strong>
                  </td>

                  <td>
                    {booking.senderName || "—"}
                  </td>

                  <td>
                    {booking.receiverName || "—"}
                  </td>

                  <td>
                    {booking.receiverCity || "—"}
                  </td>

                  <td>
                    <span className="me-tracking-table-status">
                      {booking.status || "Pending"}
                    </span>
                  </td>

                  <td>
                    <button
                      type="button"
                      className="me-tracking-view"
                      onClick={() =>
                        selectBooking(booking)
                      }
                    >
                      View Tracking
                    </button>
                  </td>
                </tr>
              ))}

              {!loading &&
                latestBookings.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="me-tracking-empty"
                    >
                      <Package size={38} />
                      <p>
                        No shipments available yet.
                      </p>
                      <small>
                        Create a booking to start tracking.
                      </small>
                    </td>
                  </tr>
                )}

              {loading && (
                <tr>
                  <td
                    colSpan={6}
                    className="me-tracking-empty"
                  >
                    Loading shipments...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && selectedBooking && (
        <div className="me-tracking-overlay">
          <div className="me-tracking-modal">
            <div className="me-tracking-modal-head">
              <div>
                <h3>Add Tracking Event</h3>
                <p>{getAWB(selectedBooking)}</p>
              </div>

              <button
                type="button"
                onClick={() => setShowForm(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveEvent}>
              <div className="me-tracking-form-grid">
                <label>
                  Shipment Status *
                  <select
                    value={eventForm.status}
                    onChange={(e) =>
                      setEventForm((old) => ({
                        ...old,
                        status: e.target.value
                      }))
                    }
                  >
                    {STATUS_OPTIONS.map((status) => (
                      <option
                        key={status}
                        value={status}
                      >
                        {status}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Current Location
                  <input
                    value={eventForm.location}
                    onChange={(e) =>
                      setEventForm((old) => ({
                        ...old,
                        location: e.target.value
                      }))
                    }
                    placeholder="e.g. Mumbai Hub"
                  />
                </label>

                <label className="full">
                  Event Title *
                  <input
                    value={eventForm.title}
                    onChange={(e) =>
                      setEventForm((old) => ({
                        ...old,
                        title: e.target.value
                      }))
                    }
                    placeholder="e.g. Shipment Arrived at Hub"
                    required
                  />
                </label>

                <label className="full">
                  Description
                  <textarea
                    rows={3}
                    value={eventForm.description}
                    onChange={(e) =>
                      setEventForm((old) => ({
                        ...old,
                        description: e.target.value
                      }))
                    }
                    placeholder="Enter tracking details..."
                  />
                </label>
              </div>

              <div className="me-tracking-modal-actions">
                <button
                  type="button"
                  className="me-tracking-outline"
                  onClick={() =>
                    setShowForm(false)
                  }
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="me-tracking-primary"
                  disabled={saving}
                >
                  <Save size={17} />
                  {saving
                    ? "Saving..."
                    : "Save Tracking Event"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
