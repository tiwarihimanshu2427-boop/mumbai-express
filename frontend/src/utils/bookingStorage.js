
const STORAGE_KEY = "mumbai_express_bookings";

export function getBookings() {
  try {
    const data = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]"
    );
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveBookings(bookings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
  window.dispatchEvent(new Event("bookingsUpdated"));
}

export function createBooking(form) {
  const booking = {
    ...form,
    id: crypto.randomUUID(),
    bookingId: `ME${Date.now()}`,
    status: "Pending",
    createdAt: new Date().toISOString()
  };

  saveBookings([booking, ...getBookings()]);
  return booking;
}

export function updateBookingStatus(id, status) {
  const allowed = ["Pending", "In Transit", "Delivered"];

  if (!allowed.includes(status)) {
    throw new Error("Invalid booking status");
  }

  const updated = getBookings().map((booking) =>
    booking.id === id ? { ...booking, status } : booking
  );

  saveBookings(updated);
}

export function deleteBooking(id) {
  const updated = getBookings().filter(
    (booking) => booking.id !== id
  );
  saveBookings(updated);
}
