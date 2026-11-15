
const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const ENDPOINT = `${API_URL}/api/administration`;

const DEFAULT_COMPANY = {
  name: "MUMBAI EXPRESS",
  email: "",
  phone: "",
  gstin: "",
  address: "",
  website: "",
  currency: "INR"
};

async function request(url, options = {}) {
  let response;

  try {
    response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });
  } catch {
    throw new Error(
      "Backend se connection nahi ho raha. Server check karo."
    );
  }

  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {
    throw new Error(
      result.message || "Administration API request failed."
    );
  }

  return result;
}

function notifyUpdate() {
  window.dispatchEvent(new Event("administrationUpdated"));
}

function normalizeBranch(branch) {
  return {
    ...branch,
    id: String(branch.id)
  };
}

function normalizeStaff(member) {
  return {
    ...member,
    id: String(member.id),
    branchId: member.branchId
      ? String(member.branchId)
      : ""
  };
}

export async function getAdministration() {
  const result = await request(ENDPOINT);

  return {
    branches: (result.branches || []).map(normalizeBranch),
    staff: (result.staff || []).map(normalizeStaff),
    company: {
      ...DEFAULT_COMPANY,
      ...(result.company || {})
    }
  };
}

export async function createBranch(data) {
  const result = await request(`${ENDPOINT}/branches`, {
    method: "POST",
    body: JSON.stringify(data)
  });

  notifyUpdate();
  return normalizeBranch(result.branch);
}

export async function updateBranch(id, data) {
  const result = await request(`${ENDPOINT}/branches/${id}`, {
    method: "PUT",
    body: JSON.stringify(data)
  });

  notifyUpdate();
  return normalizeBranch(result.branch);
}

export async function deleteBranch(id) {
  const result = await request(`${ENDPOINT}/branches/${id}`, {
    method: "DELETE"
  });

  notifyUpdate();
  return result;
}

export async function createStaff(data) {
  const result = await request(`${ENDPOINT}/staff`, {
    method: "POST",
    body: JSON.stringify(data)
  });

  notifyUpdate();
  return normalizeStaff(result.member);
}

export async function updateStaff(id, data) {
  const result = await request(`${ENDPOINT}/staff/${id}`, {
    method: "PUT",
    body: JSON.stringify(data)
  });

  notifyUpdate();
  return normalizeStaff(result.member);
}

export async function deleteStaff(id) {
  const result = await request(`${ENDPOINT}/staff/${id}`, {
    method: "DELETE"
  });

  notifyUpdate();
  return result;
}

export async function saveCompanySettings(company) {
  const result = await request(`${ENDPOINT}/company`, {
    method: "PUT",
    body: JSON.stringify(company)
  });

  notifyUpdate();
  return result.company;
}
