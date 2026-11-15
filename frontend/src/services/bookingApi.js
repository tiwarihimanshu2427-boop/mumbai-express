
const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers
    }
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "API request failed");
  }

  return data;
}

export async function fetchBookings() {
  const data = await request("/api/bookings");
  return data.bookings;
}

export async function createBookingAPI(booking) {
  const data = await request("/api/bookings", {
    method: "POST",
    body: JSON.stringify(booking)
  });

  return data.booking;
}

export async function updateBookingStatusAPI(id, status) {
  const data = await request(`/api/bookings/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status })
  });

  return data.booking;
}

export async function deleteBookingAPI(id) {
  return request(`/api/bookings/${id}`, {
    method: "DELETE"
  });
}
