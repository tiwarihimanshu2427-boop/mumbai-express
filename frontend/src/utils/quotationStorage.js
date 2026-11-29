
const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const ENDPOINT = `${API_URL}/api/quotations`;

function notify() {
  window.dispatchEvent(new Event("quotationsUpdated"));
}

async function request(url, options = {}) {

  const token = sessionStorage.getItem("me_token");

  if (!token) {
    throw new Error(
      "Admin login required. Please login again."
    );
  }

  let response;

  try {
    response = await fetch(url, {
      ...options,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...options.headers,
        Authorization: `Bearer ${token}`
      }
    });
  } catch {
    throw new Error(
      "Cannot connect to Mumbai Express backend. Check that it is running."
    );
  }

  const result = await response.json().catch(() => null);

  if (!response.ok || result?.success === false) {
    throw new Error(
      result?.message || `Request failed (${response.status})`
    );
  }

  if (!result) {
    throw new Error("Invalid response from backend");
  }

  return result;
}

function normalizeQuotation(item) {
  return {
    ...item,
    id: String(item.id),
    quotationNo: item.quotationNo || item.quotation_no || "",
    date: String(
      item.date || item.quotationDate || item.quotation_date || ""
    ).slice(0, 10),
    validUntil: String(
      item.validUntil || item.valid_until || ""
    ).slice(0, 10),
    customerName: item.customerName || item.customer_name || "",
    customerPhone: item.customerPhone || item.customer_phone || "",
    customerEmail: item.customerEmail || item.customer_email || "",
    origin: item.origin || "",
    destination: item.destination || "",
    serviceType: item.serviceType || item.service_type || "Surface",
    packageType: item.packageType || item.package_type || "Parcel",
    weight: Number(item.weight || 0),
    pieces: Number(item.pieces || 1),
    rate: Number(item.rate || 0),
    packingCharge: Number(
      item.packingCharge ?? item.packing_charge ?? 0
    ),
    otherCharge: Number(
      item.otherCharge ?? item.other_charge ?? 0
    ),
    discount: Number(item.discount || 0),
    taxRate: Number(item.taxRate ?? item.tax_rate ?? 0),
    remarks: item.remarks || "",
    status: item.status || "Draft",
    createdAt: item.createdAt || item.created_at || ""
  };
}

export async function getQuotations() {
  const result = await request(ENDPOINT);

  if (!Array.isArray(result.quotations)) {
    throw new Error("Invalid quotations list received");
  }

  return result.quotations.map(normalizeQuotation);
}

export async function createQuotation(data) {
  const result = await request(ENDPOINT, {
    method: "POST",
    body: JSON.stringify(data)
  });

  notify();

  return normalizeQuotation(result.quotation);
}

export async function updateQuotation(id, data) {
  const result = await request(
    `${ENDPOINT}/${encodeURIComponent(id)}`,
    {
      method: "PUT",
      body: JSON.stringify(data)
    }
  );

  notify();

  return normalizeQuotation(result.quotation);
}

export async function deleteQuotation(id) {
  const result = await request(
    `${ENDPOINT}/${encodeURIComponent(id)}`,
    {
      method: "DELETE"
    }
  );

  notify();

  return result;
}
