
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
    throw new Error(data.message || "Tracking request failed");
  }

  return data;
}

export async function trackShipmentAPI(awb) {
  const data = await request(
    `/api/tracking/${encodeURIComponent(awb)}`
  );

  return data.shipment;
}

export async function fetchTrackingEventsAPI(awb) {
  const data = await request(
    `/api/tracking/${encodeURIComponent(awb)}/events`
  );

  return data.events;
}

export async function addTrackingEventAPI(awb, event) {
  const data = await request(
    `/api/tracking/${encodeURIComponent(awb)}/events`,
    {
      method: "POST",
      body: JSON.stringify(event)
    }
  );

  return data.event;
}
