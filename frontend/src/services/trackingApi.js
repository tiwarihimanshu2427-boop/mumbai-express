
const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000";

async function request(path, options = {}) {
  const { headers, ...rest } = options;

  const response = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...headers
    }
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(
      data.message || "Tracking request failed"
    );
  }

  return data;
}

// ========================================
// PUBLIC SHIPMENT TRACKING
// ========================================

export async function trackShipmentAPI(awb) {
  const data = await request(
    `/api/tracking/${encodeURIComponent(awb)}`
  );

  return data.shipment;
}

// ========================================
// PUBLIC TRACKING EVENTS
// ========================================

export async function fetchTrackingEventsAPI(awb) {
  const data = await request(
    `/api/tracking/${encodeURIComponent(awb)}/events`
  );

  return data.events;
}

// ========================================
// ADMIN — ADD TRACKING EVENT
// ========================================

export async function addTrackingEventAPI(awb, event) {
  const token = sessionStorage.getItem("me_token");

  if (!token) {
    throw new Error(
      "Admin login required to update tracking"
    );
  }

  const data = await request(
    `/api/tracking/${encodeURIComponent(awb)}/events`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(event)
    }
  );

  return data.event;
}
