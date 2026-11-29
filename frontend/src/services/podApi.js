const API_URL = (
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000"
).replace(/\/+$/, "");

function adminHeaders() {
  const token =
    sessionStorage.getItem("me_token") ||
    localStorage.getItem("me_token");

  if (!token) {
    throw new Error("Admin login required");
  }

  return {
    Authorization: `Bearer ${token}`
  };
}

async function parseResponse(response) {
  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "POD request failed");
  }

  return data;
}

export async function fetchPODs() {
  const response = await fetch(`${API_URL}/api/pods`, {
    headers: adminHeaders()
  });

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
    headers: adminHeaders(),
    body
  });

  const data = await parseResponse(response);
  return data.pod;
}

export async function deletePODAPI(id) {
  const response = await fetch(
    `${API_URL}/api/pods/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
      headers: adminHeaders()
    }
  );

  return parseResponse(response);
}

export function getPODFileURL(id, download = false) {
  return `${API_URL}/api/pods/${encodeURIComponent(id)}/file` +
    (download ? "?download=1" : "");
}

export async function openSecurePOD(pod, download = false) {
  const response = await fetch(
    getPODFileURL(pod.id, download),
    {
      headers: adminHeaders(),
      cache: "no-store"
    }
  );

  if (!response.ok) {
    throw new Error("Unable to access POD document");
  }

  const blob = await response.blob();

  if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(blob.type)) {
    throw new Error("Unsupported document type");
  }

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;

  if (download) {
    link.download = pod.fileName || "delivery-proof";
  } else {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 120000);
}
