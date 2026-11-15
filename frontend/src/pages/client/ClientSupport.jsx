
import { useCallback, useEffect, useState } from "react";
import {
  Headphones,
  Plus,
  Search,
  RefreshCw,
  ArrowLeft,
  Send,
  MessageSquare,
  Clock3,
  CheckCircle2,
  X
} from "lucide-react";
import "./clientSupport.css";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const initialForm = {
  subject: "",
  category: "General",
  priority: "Normal",
  awb: "",
  message: ""
};

const formatDate = (value) =>
  value ? new Date(value).toLocaleString("en-IN") : "—";

export default function ClientSupport() {
  const [tickets, setTickets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [reply, setReply] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const token = () => sessionStorage.getItem("me_client_token");

  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(`${API}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token()}`,
        ...options.headers
      }
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Request failed");
    }

    return data;
  }, []);

  const loadTickets = useCallback(async (signal) => {
    setLoading(true);
    try {
      const data = await request("/api/client/support", { signal });
      if (!signal?.aborted) {
        setTickets(Array.isArray(data.tickets) ? data.tickets : []);
        setError("");
      }
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    const controller = new AbortController();
    loadTickets(controller.signal);
    return () => controller.abort();
  }, [loadTickets]);

  async function openTicket(id) {
    setError("");
    try {
      const data = await request(`/api/client/support/${id}`);
      setSelected(data.ticket);
    } catch (err) {
      setError(err.message);
    }
  }

  async function createTicket(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      await request("/api/client/support", {
        method: "POST",
        body: JSON.stringify(form)
      });
      setForm(initialForm);
      setShowForm(false);
      setNotice("Support ticket created successfully.");
      await loadTickets();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function sendReply(event) {
    event.preventDefault();
    if (!reply.trim() || !selected) return;

    setSaving(true);
    setError("");
    try {
      await request(`/api/client/support/${selected.id}/reply`, {
        method: "POST",
        body: JSON.stringify({ message: reply.trim() })
      });
      setReply("");
      await openTicket(selected.id);
      await loadTickets();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const filtered = tickets.filter((ticket) => {
    const keyword = search.toLowerCase();
    return (
      (filter === "All" || ticket.status === filter) &&
      [ticket.id, ticket.subject, ticket.category, ticket.awb]
        .some((v) => String(v ?? "").toLowerCase().includes(keyword))
    );
  });

  return (
    <div className="cs-page">
      <div className="cs-header">
        <div>
          <h1>Support Center</h1>
          <p>Manage your courier support requests.</p>
        </div>
        <button className="cs-primary" onClick={() => {
          setSelected(null);
          setShowForm(!showForm);
        }}>
          {showForm ? <X size={17} /> : <Plus size={17} />}
          {showForm ? "Close" : "New Ticket"}
        </button>
      </div>

      {error && <div className="cs-error" role="alert">{error}</div>}
      {notice && <div className="cs-success">{notice}</div>}

      <div className="cs-stats">
        {[
          ["Total Tickets", tickets.length, Headphones],
          ["Open", tickets.filter(t => t.status === "Open").length, MessageSquare],
          ["In Progress", tickets.filter(t => t.status === "In Progress").length, Clock3],
          ["Resolved", tickets.filter(t => t.status === "Resolved").length, CheckCircle2]
        ].map(([label, value, Icon]) => (
          <div className="cs-stat" key={label}>
            <Icon size={22} />
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      {showForm && (
        <form className="cs-panel" onSubmit={createTicket}>
          <h2>Create Support Ticket</h2>
          <div className="cs-form-grid">
            <label>
              Subject
              <input required maxLength={160} value={form.subject}
                onChange={e => setForm({ ...form, subject: e.target.value })}
                placeholder="Enter issue subject" />
            </label>
            <label>
              Category
              <select value={form.category}
                onChange={e => setForm({ ...form, category: e.target.value })}>
                {["General", "Booking", "Pickup", "Delivery", "Billing", "Technical"].map(x =>
                  <option key={x}>{x}</option>
                )}
              </select>
            </label>
            <label>
              Priority
              <select value={form.priority}
                onChange={e => setForm({ ...form, priority: e.target.value })}>
                {["Low", "Normal", "High"].map(x => <option key={x}>{x}</option>)}
              </select>
            </label>
            <label>
              AWB Number (Optional)
              <input maxLength={50} value={form.awb}
                onChange={e => setForm({ ...form, awb: e.target.value })}
                placeholder="Shipment AWB" />
            </label>
            <label className="cs-wide">
              Describe Your Issue
              <textarea required minLength={10} maxLength={4000} rows={5}
                value={form.message}
                onChange={e => setForm({ ...form, message: e.target.value })}
                placeholder="Explain your issue..." />
            </label>
          </div>
          <button className="cs-primary" type="submit" disabled={saving}>
            {saving ? "Submitting..." : "Submit Ticket"}
          </button>
        </form>
      )}

      {selected ? (
        <section className="cs-panel">
          <button className="cs-outline" onClick={() => setSelected(null)}>
            <ArrowLeft size={17} /> Back to Tickets
          </button>
          <div className="cs-ticket-heading">
            <div>
              <h2>#{selected.id} — {selected.subject}</h2>
              <p>{selected.category} · {selected.priority} Priority</p>
            </div>
            <span className="cs-status">{selected.status}</span>
          </div>

          <div className="cs-messages">
            {(selected.messages || []).map((msg) => (
              <div className={`cs-message ${msg.sender_role === "client" ? "cs-own" : "cs-staff"}`} key={msg.id}>
                <strong>{msg.sender_role === "client" ? "You" : "Mumbai Express Support"}</strong>
                <p>{msg.message}</p>
                <small>{formatDate(msg.created_at)}</small>
              </div>
            ))}
          </div>

          {selected.status !== "Resolved" && selected.status !== "Closed" && (
            <form className="cs-reply" onSubmit={sendReply}>
              <textarea required maxLength={4000} rows={3}
                placeholder="Write your reply..."
                value={reply}
                onChange={e => setReply(e.target.value)} />
              <button className="cs-primary" disabled={saving}>
                <Send size={16} /> Send Reply
              </button>
            </form>
          )}
        </section>
      ) : (
        <section className="cs-panel">
          <div className="cs-toolbar">
            <h2>My Support Tickets</h2>
            <div className="cs-tools">
              <div className="cs-search">
                <Search size={17} />
                <input value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="Search tickets..." />
              </div>
              <select value={filter} onChange={e => setFilter(e.target.value)}>
                {["All", "Open", "In Progress", "Resolved", "Closed"].map(x =>
                  <option key={x}>{x}</option>
                )}
              </select>
              <button className="cs-outline" onClick={() => loadTickets()}>
                <RefreshCw size={16} />
              </button>
            </div>
          </div>

          {loading ? <div className="cs-empty">Loading tickets...</div> :
            filtered.length === 0 ? (
              <div className="cs-empty">
                <Headphones size={36} />
                <h3>No support tickets found</h3>
                <p>Your support requests will appear here.</p>
              </div>
            ) : (
              <div className="cs-table-wrap">
                <table className="cs-table">
                  <thead><tr>
                    <th>Ticket ID</th><th>Subject</th><th>Category</th>
                    <th>Priority</th><th>Status</th><th>Created</th><th>Action</th>
                  </tr></thead>
                  <tbody>
                    {filtered.map(ticket => (
                      <tr key={ticket.id}>
                        <td>#{ticket.id}</td>
                        <td><strong>{ticket.subject}</strong></td>
                        <td>{ticket.category}</td>
                        <td>{ticket.priority}</td>
                        <td><span className="cs-status">{ticket.status}</span></td>
                        <td>{formatDate(ticket.created_at)}</td>
                        <td><button className="cs-outline" onClick={() => openTicket(ticket.id)}>
                          View
                        </button></td>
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
