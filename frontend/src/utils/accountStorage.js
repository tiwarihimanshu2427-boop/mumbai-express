
const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const ENDPOINT = `${API_URL}/api/accounts`;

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
        "Content-Type": "application/json",
        ...(options.headers || {}),
        Authorization: `Bearer ${token}`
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
      result.message || "Something went wrong."
    );
  }

  return result;
}

function notifyUpdate() {
  window.dispatchEvent(new Event("accountsUpdated"));
}

function normalizeAccount(account) {
  return {
    ...account,
    id: String(account.id),
    openingBalance: Number(account.openingBalance || 0),
    transactions: (account.transactions || []).map((t) => ({
      ...t,
      id: String(t.id),
      accountId: String(t.accountId),
      date: String(t.date || "").slice(0, 10),
      amount: Number(t.amount || 0)
    }))
  };
}

export async function getAccounts() {
  const result = await request(ENDPOINT);

  return (result.accounts || []).map(normalizeAccount);
}

export async function createAccount(data) {
  const result = await request(ENDPOINT, {
    method: "POST",
    body: JSON.stringify(data)
  });

  notifyUpdate();
  return normalizeAccount(result.account);
}

export async function updateAccount(id, data) {
  const result = await request(`${ENDPOINT}/${id}`, {
    method: "PUT",
    body: JSON.stringify(data)
  });

  notifyUpdate();
  return normalizeAccount(result.account);
}

export async function deleteAccount(id) {
  const result = await request(`${ENDPOINT}/${id}`, {
    method: "DELETE"
  });

  notifyUpdate();
  return result;
}

export async function addTransaction(accountId, data) {
  const result = await request(
    `${ENDPOINT}/${accountId}/transactions`,
    {
      method: "POST",
      body: JSON.stringify(data)
    }
  );

  notifyUpdate();
  return result.transaction;
}

export async function deleteTransaction(
  accountId,
  transactionId
) {
  const result = await request(
    `${ENDPOINT}/${accountId}/transactions/${transactionId}`,
    {
      method: "DELETE"
    }
  );

  notifyUpdate();
  return result;
}

export function getAccountBalance(account) {
  return (account.transactions || []).reduce(
    (balance, transaction) =>
      balance +
      (transaction.type === "Debit"
        ? Number(transaction.amount)
        : -Number(transaction.amount)),
    Number(account.openingBalance || 0)
  );
}
