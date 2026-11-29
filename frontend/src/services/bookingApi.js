
const API_URL = (
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000"
).replace(/\/+$/, "");

// ========================================
// MUMBAI EXPRESS
// SECURE ADMIN BOOKING API
// ========================================

async function request(path, options = {}) {
  const token = sessionStorage.getItem("me_token");

  if (!token) {
    throw new Error(
      "Admin login required. Please login again."
    );
  }

  const response = await fetch(
    `${API_URL}${path}`,
    {
      ...options,

      headers: {
        "Content-Type": "application/json",
        ...options.headers,
        Authorization: `Bearer ${token}`
      }
    }
  );

  const data = await response.json().catch(() => null);

  if (response.status === 401) {
    sessionStorage.removeItem("me_token");

    throw new Error(
      "Your session has expired. Please login again."
    );
  }

  if (response.status === 403) {
    throw new Error(
      data?.message ||
      "You do not have permission to access bookings."
    );
  }

  if (!response.ok || !data?.success) {
    throw new Error(
      data?.message ||
      "Booking API request failed."
    );
  }

  return data;
}

// ========================================
// GET ALL BOOKINGS
// ========================================

export async function fetchBookings() {
  const data = await request("/api/bookings");

  return Array.isArray(data.bookings)
    ? data.bookings
    : [];
}

// ========================================
// CREATE NEW BOOKING
// ========================================

export async function createBookingAPI(booking) {
  const data = await request(
    "/api/bookings",
    {
      method: "POST",
      body: JSON.stringify(booking)
    }
  );

  return data.booking;
}

// ========================================
// UPDATE BOOKING DETAILS
// ========================================

export async function updateBookingAPI(
  id,
  booking
) {
  const data = await request(
    `/api/bookings/${encodeURIComponent(id)}`,
    {
      method: "PUT",
      body: JSON.stringify(booking)
    }
  );

  return data.booking;
}

// ========================================
// UPDATE BOOKING STATUS
// ========================================

export async function updateBookingStatusAPI(
  id,
  status,
  remarks = ""
) {
  const data = await request(
    `/api/bookings/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",

      body: JSON.stringify({
        status,
        remarks
      })
    }
  );

  return data.booking;
}

// ========================================
// GET BOOKING BY AWB
// ========================================

export async function getBookingByAwbAPI(awb) {
  const data = await request(
    `/api/bookings/${encodeURIComponent(awb)}`
  );

  return data.booking;
}

// ========================================
// GET BOOKING TRACKING HISTORY
// ========================================

export async function getBookingTrackingAPI(awb) {
  const data = await request(
    `/api/bookings/${encodeURIComponent(awb)}/tracking`
  );

  return Array.isArray(data.events)
    ? data.events
    : [];
}

// ========================================
// DELETE BOOKING
// ========================================

export async function deleteBookingAPI(id) {
  return request(
    `/api/bookings/${encodeURIComponent(id)}`,
    {
      method: "DELETE"
    }
  );
}
