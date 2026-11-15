
const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000";

async function parseResponse(response) {
  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(
      data.message || "POD request failed"
    );
  }

  return data;
}

export async function fetchPODs() {
  const response = await fetch(`${API_URL}/api/pods`);

  const data = await parseResponse(response);

  return data.pods;
}

export async function uploadPODAPI(values, file) {
  const body = new FormData();

  body.append("bookingId", values.bookingId);
  body.append("receiverName", values.receiverName);
  body.append("deliveredAt", new Date(values.deliveredAt).toISOString());
  body.append("remarks", values.remarks || "");
  body.append("file", file);

  const response = await fetch(`${API_URL}/api/pods`, {
    method: "POST",
    body
  });

  const data = await parseResponse(response);

  return data.pod;
}

export async function deletePODAPI(id) {
  const response = await fetch(
    `${API_URL}/api/pods/${encodeURIComponent(id)}`,
    {
      method: "DELETE"
    }
  );

  return parseResponse(response);
}

export function getPODFileURL(id, download = false) {
  return (
    `${API_URL}/api/pods/${encodeURIComponent(id)}/file` +
    (download ? "?download=1" : "")
  );
}
