
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Headphones,
  Search,
  RefreshCw,
  ArrowLeft,
  Send,
  MessageSquare,
  CheckCircle2,
  Clock3,
  ShieldCheck,
  AlertCircle,
  Eye
} from "lucide-react";

import "./adminSupportTickets.css";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const BASE = "/api/administration/support-tickets";

const STATUSES = [
  "Open",
  "In Progress",
  "Resolved",
  "Closed"
];

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : date.toLocaleString("en-IN");
};

const statusClass = (status) => {
  if (status === "Open") return "open";
  if (status === "In Progress") return "progress";
  if (status === "Resolved") return "resolved";
  if (status === "Closed") return "closed";
  return "open";
};

export default function AdminSupportTickets() {
  const [tickets, setTickets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [reply, setReply] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const request = useCallback(async (path, options = {}) => {
    const token = sessionStorage.getItem("me_token");

    if (!token) {
      throw new Error("Admin session expired. Please login again.");
    }

    const response = await fetch(`${API}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...options.headers
      }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data.success) {
      throw new Error(
        data.message || `Request failed (${response.status})`
      );
    }

    return data;
  }, []);

  const loadTickets = useCallback(async (signal) => {
    setLoading(true);

    try {
      const data = await request(BASE, { signal });

      if (!signal?.aborted) {
        setTickets(Array.isArray(data.tickets) ? data.tickets : []);
        setError("");
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(err.message);
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, [request]);

  useEffect(() => {
    const controller = new AbortController();
    loadTickets(controller.signal);

    return () => controller.abort();
  }, [loadTickets]);

  const stats = useMemo(() => [
    {
      label: "Total Tickets",
      value: tickets.length,
      Icon: Headphones
    },
    {
      label: "Open",
      value: tickets.filter(t => t.status === "Open").length,
      Icon: MessageSquare
    },
    {
      label: "In Progress",
      value: tickets.filter(t => t.status === "In Progress").length,
      Icon: Clock3
    },
    {
      label: "Resolved",
      value: tickets.filter(t => t.status === "Resolved").length,
      Icon: CheckCircle2
    }
  ], [tickets]);

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return tickets.filter((ticket) => {
      const matchesStatus =
        filter === "All" || ticket.status === filter;

      const matchesSearch = [
        ticket.id,
        ticket.subject,
        ticket.company_name,
        ticket.client_email,
        ticket.awb,
        ticket.category,
        ticket.priority
      ].some(value =>
        String(value ?? "").toLowerCase().includes(keyword)
      );

      return matchesStatus && matchesSearch;
    });
  }, [tickets, search, filter]);

  async function openTicket(id) {
    setDetailLoading(true);
    setError("");
    setNotice("");

    try {
      const data = await request(`${BASE}/${id}`);
      setSelected(data.ticket);
      setReply("");
    } catch (err) {
      setError(err.message);
    } finally {
      setDetailLoading(false);
    }
  }

  async function refreshDetails(id) {
    const data = await request(`${BASE}/${id}`);
    setSelected(data.ticket);
  }

  async function sendReply(event) {
    event.preventDefault();

    if (!selected || !reply.trim() || saving) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await request(`${BASE}/${selected.id}/reply`, {
        method: "POST",
        body: JSON.stringify({
          message: reply.trim()
        })
      });

      setReply("");
      await refreshDetails(selected.id);
      await loadTickets();

      setNotice("Reply sent successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(status) {
    if (!selected || saving || status === selected.status) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await request(`${BASE}/${selected.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });

      await refreshDetails(selected.id);
      await loadTickets();

      setNotice(`Ticket status changed to ${status}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function goBack() {
    setSelected(null);
    setReply("");
    setError("");
    setNotice("");
  }

  return (
    <div className="ast-page">
      <div className="ast-header">
        <div>
          <div className="ast-eyebrow">
            <ShieldCheck size={15} />
            ADMIN SUPPORT CENTER
          </div>

          <h1>Support Tickets</h1>
          <p>
            Manage client complaints, conversations and resolutions.
          </p>
        </div>

        <button
          type="button"
          className="ast-outline"
          onClick={() => {
            setNotice("");
            loadTickets();
            if (selected) {
              refreshDetails(selected.id).catch(err =>
                setError(err.message)
              );
            }
          }}
          disabled={loading || saving}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="ast-error" role="alert">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {notice && (
        <div className="ast-success" role="status">
          <CheckCircle2 size={17} />
          {notice}
        </div>
      )}

      <div className="ast-stats">
        {stats.map(({ label, value, Icon }, index) => (
          <div className="ast-stat" key={label}>
            <div className={`ast-stat-icon ast-icon-${index}`}>
              <Icon size={21} />
            </div>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      {selected ? (
        <section className="ast-panel">
          <button
            type="button"
            className="ast-outline"
            onClick={goBack}
          >
            <ArrowLeft size={16} />
            Back to Tickets
          </button>

          <div className="ast-detail-header">
            <div>
              <h2>
                #{selected.id} - {selected.subject}
              </h2>

              <p>
                {selected.company_name || "Client"}
                {" | "}
                {selected.category}
                {" | "}
                {selected.priority} Priority
              </p>

              {selected.awb && (
                <p>AWB: {selected.awb}</p>
              )}

              {selected.client_email && (
                <p>{selected.client_email}</p>
              )}
            </div>

            <div className="ast-status-control">
              <label htmlFor="ast-ticket-status">
                Ticket Status
              </label>

              <select
                id="ast-ticket-status"
                value={selected.status}
                disabled={saving}
                onChange={e => changeStatus(e.target.value)}
              >
                {STATUSES.map(status => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="ast-conversation-title">
            <MessageSquare size={18} />
            <h3>Conversation</h3>
          </div>

          <div className="ast-messages">
            {(selected.messages || []).length === 0 ? (
              <div className="ast-empty">
                No messages available.
              </div>
            ) : (
              selected.messages.map(msg => (
                <div
                  key={msg.id}
                  className={`ast-message ${
                    msg.sender_role === "admin"
                      ? "ast-own"
                      : "ast-client"
                  }`}
                >
                  <strong>
                    {msg.sender_role === "admin"
                      ? "Mumbai Express Admin"
                      : "Client"}
                  </strong>

                  <p>{msg.message}</p>

                  <small>
                    {formatDate(msg.created_at)}
                  </small>
                </div>
              ))
            )}
          </div>

          {selected.status !== "Closed" ? (
            <form className="ast-reply" onSubmit={sendReply}>
              <label htmlFor="ast-reply-text">
                Write a Reply
              </label>

              <textarea
                id="ast-reply-text"
                required
                rows={4}
                maxLength={10000}
                placeholder="Write your response to the client..."
                value={reply}
                onChange={e => setReply(e.target.value)}
              />

              <button
                type="submit"
                className="ast-primary"
                disabled={saving || !reply.trim()}
              >
                <Send size={16} />
                {saving ? "Sending..." : "Send Reply"}
              </button>
            </form>
          ) : (
            <div className="ast-closed-note">
              This ticket is closed. Change its status to
              Open or In Progress to reply.
            </div>
          )}
        </section>
      ) : (
        <section className="ast-panel">
          <div className="ast-toolbar">
            <div>
              <h2>All Support Tickets</h2>
              <p>
                {filtered.length} ticket(s) found
              </p>
            </div>

            <div className="ast-tools">
              <div className="ast-search">
                <Search size={17} />
                <input
                  type="search"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search client, ticket, AWB..."
                />
              </div>

              <select
                aria-label="Filter by status"
                value={filter}
                onChange={e => setFilter(e.target.value)}
              >
                <option value="All">All Status</option>

                {STATUSES.map(status => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading || detailLoading ? (
            <div className="ast-empty">
              Loading tickets...
            </div>
          ) : filtered.length === 0 ? (
            <div className="ast-empty">
              <Headphones size={36} />
              <h3>No support tickets found</h3>
              <p>
                Client support tickets will appear here.
              </p>
            </div>
          ) : (
            <div className="ast-table-wrap">
              <table className="ast-table">
                <thead>
                  <tr>
                    <th>Ticket ID</th>
                    <th>Client</th>
                    <th>Subject</th>
                    <th>Category</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {filtered.map(ticket => (
                    <tr key={ticket.id}>
                      <td>
                        <strong>#{ticket.id}</strong>
                      </td>

                      <td>
                        {ticket.company_name || "Client"}
                      </td>

                      <td>{ticket.subject}</td>
                      <td>{ticket.category}</td>
                      <td>{ticket.priority}</td>

                      <td>
                        <span
                          className={`ast-status ast-status-${statusClass(ticket.status)}`}
                        >
                          {ticket.status}
                        </span>
                      </td>

                      <td>
                        {formatDate(ticket.created_at)}
                      </td>

                      <td>
                        <button
                          type="button"
                          className="ast-outline"
                          onClick={() => openTicket(ticket.id)}
                        >
                          <Eye size={15} />
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
