
const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000";

async function request(path, options = {}) {

  const token = sessionStorage.getItem("me_token");

  if (!token) {
    throw new Error(
      "Admin login required. Please login again."
    );
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
        Authorization: `Bearer ${token}`
    }
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(
      data.message || "Expense request failed"
    );
  }

  return data;
}

export async function fetchExpenses() {
  const data = await request("/api/expenses");
  return data.expenses;
}

export async function createExpenseAPI(expense) {
  const data = await request("/api/expenses", {
    method: "POST",
    body: JSON.stringify(expense)
  });

  return data.expense;
}

export async function updateExpenseAPI(id, expense) {
  const data = await request(
    `/api/expenses/${encodeURIComponent(id)}`,
    {
      method: "PUT",
      body: JSON.stringify(expense)
    }
  );

  return data.expense;
}

export async function deleteExpenseAPI(id) {
  return request(
    `/api/expenses/${encodeURIComponent(id)}`,
    {
      method: "DELETE"
    }
  );
}
