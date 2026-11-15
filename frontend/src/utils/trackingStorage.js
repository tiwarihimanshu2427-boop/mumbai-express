
import {
  getBookings,
  updateBookingStatus
} from "./bookingStorage";

const KEY = "mumbai_express_tracking";

const STATUSES = ["Pending", "In Transit", "Delivered"];

export function getTrackingEvents() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || "{}");

    return data && typeof data === "object" && !Array.isArray(data)
      ? data
      : {};
  } catch {
    return {};
  }
}

function saveTrackingEvents(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
  window.dispatchEvent(new Event("trackingUpdated"));
}

export function findShipment(query) {
  const value = String(query || "").trim().toLowerCase();

  if (!value) return null;

  return getBookings().find((booking) =>
    [
      booking.awb,
      booking.awbNumber,
      booking.trackingNumber,
      booking.bookingId
    ].some(
      (item) => String(item || "").trim().toLowerCase() === value
    )
  ) || null;
}

export function getShipmentEvents(booking) {
  if (!booking) return [];

  const stored = getTrackingEvents();
  const events = stored[booking.id] || [];

  const initialEvent = {
    id: `initial-${booking.id}`,
    status: "Pending",
    title: "Shipment Booked",
    location: booking.senderCity || "",
    description: "Shipment booking has been created.",
    createdAt: booking.createdAt || new Date().toISOString(),
    system: true
  };

  return [initialEvent, ...events].sort(
    (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
  );
}

export function addTrackingEvent(bookingId, data) {
  const booking = getBookings().find((b) => b.id === bookingId);

  if (!booking) {
    throw new Error("Shipment not found.");
  }

  if (!STATUSES.includes(data.status)) {
    throw new Error("Invalid shipment status.");
  }

  if (!String(data.title || "").trim()) {
    throw new Error("Event title is required.");
  }

  const event = {
    id: crypto.randomUUID(),
    status: data.status,
    title: String(data.title).trim(),
    location: String(data.location || "").trim(),
    description: String(data.description || "").trim(),
    createdAt: new Date().toISOString()
  };

  const stored = getTrackingEvents();

  const updated = {
    ...stored,
    [bookingId]: [...(stored[bookingId] || []), event]
  };

  // Update the booking first; only save the event if that succeeds.
  updateBookingStatus(bookingId, data.status);
  saveTrackingEvents(updated);

  return event;
}
