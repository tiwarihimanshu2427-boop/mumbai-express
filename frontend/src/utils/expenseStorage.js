
const STORAGE_KEY = "mumbai_express_expenses";

export function getExpenses() {
  try {
    const data = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]"
    );
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function saveExpenses(expenses) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(expenses)
  );

  window.dispatchEvent(new Event("expensesUpdated"));
}

export function createExpense(data) {
  const expense = {
    ...data,
    id: crypto.randomUUID(),
    expenseId: `EXP${Date.now()}`,
    amount: Number(data.amount),
    createdAt: new Date().toISOString()
  };

  saveExpenses([expense, ...getExpenses()]);
  return expense;
}

export function updateExpense(id, data) {
  const updated = getExpenses().map((expense) =>
    expense.id === id
      ? {
          ...expense,
          ...data,
          amount: Number(data.amount),
          updatedAt: new Date().toISOString()
        }
      : expense
  );

  saveExpenses(updated);
}

export function deleteExpense(id) {
  saveExpenses(
    getExpenses().filter((expense) => expense.id !== id)
  );
}
