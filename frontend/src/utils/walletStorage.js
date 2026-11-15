
const KEY = "mumbai_express_wallet";

const initialData = {
  transactions: []
};

export function getWallet() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || "null");

    return {
      transactions: Array.isArray(data?.transactions)
        ? data.transactions
        : []
    };
  } catch {
    return { ...initialData };
  }
}

function saveWallet(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
  window.dispatchEvent(new Event("walletUpdated"));
}

export function getWalletBalance() {
  return getWallet().transactions.reduce(
    (balance, item) =>
      balance +
      (item.type === "Credit"
        ? Number(item.amount)
        : -Number(item.amount)),
    0
  );
}

export function addWalletTransaction(data) {
  const amount = Number(data.amount);

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Enter a valid amount.");
  }

  if (!["Credit", "Debit"].includes(data.type)) {
    throw new Error("Invalid transaction type.");
  }

  const wallet = getWallet();
  const balance = getWalletBalance();

  if (data.type === "Debit" && amount > balance) {
    throw new Error("Insufficient wallet balance.");
  }

  const transaction = {
    ...data,
    id: crypto.randomUUID(),
    transactionId: `ME-WLT-${Date.now()}`,
    amount,
    createdAt: new Date().toISOString()
  };

  saveWallet({
    transactions: [transaction, ...wallet.transactions]
  });

  return transaction;
}
