
const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const ENDPOINT = `${API_URL}/api/support`;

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
      result.message || "Support API request failed."
    );
  }

  return result;
}

function notifyUpdate() {
  window.dispatchEvent(new Event("supportUpdated"));
}

function normalizeTicket(ticket) {
  return {
    ...ticket,
    id: String(ticket.id),
    replies: (ticket.replies || []).map((reply) => ({
      ...reply,
      id: String(reply.id)
    }))
  };
}

export async function getTickets() {
  const result = await request(ENDPOINT);

  return (result.tickets || []).map(normalizeTicket);
}

export async function createTicket(data) {
  const result = await request(ENDPOINT, {
    method: "POST",
    body: JSON.stringify(data)
  });

  notifyUpdate();
  return normalizeTicket(result.ticket);
}

export async function updateTicket(id, data) {
  const result = await request(`${ENDPOINT}/${id}`, {
    method: "PUT",
    body: JSON.stringify(data)
  });

  notifyUpdate();
  return normalizeTicket(result.ticket);
}

export async function deleteTicket(id) {
  const result = await request(`${ENDPOINT}/${id}`, {
    method: "DELETE"
  });

  notifyUpdate();
  return result;
}

export async function addTicketReply(
  id,
  message,
  sender = "Support Team"
) {
  const result = await request(
    `${ENDPOINT}/${id}/replies`,
    {
      method: "POST",
      body: JSON.stringify({ message, sender })
    }
  );

  notifyUpdate();
  return result.reply;
}
