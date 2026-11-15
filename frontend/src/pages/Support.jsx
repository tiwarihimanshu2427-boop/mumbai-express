
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Headphones,
  Plus,
  Search,
  MessageSquare,
  Clock3,
  CheckCircle2,
  AlertCircle,
  Pencil,
  Trash2,
  X,
  Save,
  Send,
  Download,
  RefreshCw
} from "lucide-react";

import {
  getTickets,
  createTicket,
  updateTicket,
  deleteTicket,
  addTicketReply
} from "../utils/supportStorage";

import "./support.css";

const categories = [
  "Delivery Delay",
  "Lost Shipment",
  "Damaged Parcel",
  "Pickup Issue",
  "Payment Issue",
  "Tracking Issue",
  "POD Request",
  "Other"
];

const statuses = ["Open", "In Progress", "Resolved", "Closed"];
const priorities = ["Low", "Medium", "High", "Urgent"];

const emptyForm = () => ({
  customerName: "",
  phone: "",
  email: "",
  awb: "",
  subject: "",
  category: "Delivery Delay",
  priority: "Medium",
  description: ""
});

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-IN");
}

function exportCSV(items) {
  const headers = [
    "Ticket No",
    "Customer",
    "Phone",
    "AWB",
    "Subject",
    "Category",
    "Priority",
    "Status",
    "Created At"
  ];

  const rows = items.map((ticket) => [
    ticket.ticketNo,
    ticket.customerName,
    ticket.phone,
    ticket.awb,
    ticket.subject,
    ticket.category,
    ticket.priority,
    ticket.status,
    ticket.createdAt
  ]);

  const escapeCSV = (value) => {
    let text = String(value ?? "");

    if (/^\s*[=+\-@]/.test(text)) {
      text = "'" + text;
    }

    return `"${text.replace(/"/g, '""')}"`;
  };

  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCSV).join(","))
    .join("\r\n");

  const blob = new Blob(["\uFEFF", csv], {
    type: "text/csv;charset=utf-8"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "mumbai-express-support-tickets.csv";

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Support() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [selectedId, setSelectedId] = useState(null);
  const [reply, setReply] = useState("");

  // LOAD TICKETS FROM POSTGRESQL

  const loadTickets = useCallback(async () => {
    try {
      setError("");

      const data = await getTickets();

      setTickets(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("LOAD SUPPORT TICKETS ERROR:", err);
      setError(err.message || "Unable to load support tickets.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTickets();

    window.addEventListener("supportUpdated", loadTickets);

    return () => {
      window.removeEventListener("supportUpdated", loadTickets);
    };
  }, [loadTickets]);

  const selectedTicket = tickets.find(
    (ticket) => ticket.id === selectedId
  );

  // SEARCH AND FILTERS

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();

    return tickets.filter((ticket) => {
      const matchesSearch = [
        ticket.ticketNo,
        ticket.customerName,
        ticket.phone,
        ticket.awb,
        ticket.subject,
        ticket.category
      ].some((value) =>
        String(value || "").toLowerCase().includes(q)
      );

      const matchesStatus =
        statusFilter === "All" ||
        ticket.status === statusFilter;

      const matchesPriority =
        priorityFilter === "All" ||
        ticket.priority === priorityFilter;

      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [tickets, search, statusFilter, priorityFilter]);

  // DASHBOARD COUNTS

  const openCount = tickets.filter(
    (ticket) => ticket.status === "Open"
  ).length;

  const progressCount = tickets.filter(
    (ticket) => ticket.status === "In Progress"
  ).length;

  const resolvedCount = tickets.filter(
    (ticket) =>
      ticket.status === "Resolved" ||
      ticket.status === "Closed"
  ).length;

  function updateForm(e) {
    const { name, value } = e.target;

    setForm((old) => ({
      ...old,
      [name]: value
    }));
  }

  function openNew() {
    setEditingId(null);
    setForm(emptyForm());
    setShowForm(true);
  }

  function openEdit(ticket) {
    setEditingId(ticket.id);

    setForm({
      customerName: ticket.customerName || "",
      phone: ticket.phone || "",
      email: ticket.email || "",
      awb: ticket.awb || "",
      subject: ticket.subject || "",
      category: ticket.category || "Other",
      priority: ticket.priority || "Medium",
      description: ticket.description || ""
    });

    setShowForm(true);
  }

  // CREATE / UPDATE TICKET

  async function saveTicket(e) {
    e.preventDefault();

    if (saving) return;

    if (!form.customerName.trim() || !form.subject.trim()) {
      alert("Enter customer name and ticket subject.");
      return;
    }

    if (!/^[0-9]{10}$/.test(form.phone.trim())) {
      alert("Enter a valid 10-digit mobile number.");
      return;
    }

    if (!form.description.trim()) {
      alert("Enter complaint description.");
      return;
    }

    const data = {
      ...form,
      customerName: form.customerName.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      awb: form.awb.trim(),
      subject: form.subject.trim(),
      description: form.description.trim()
    };

    try {
      setSaving(true);

      if (editingId !== null) {
        await updateTicket(editingId, data);
      } else {
        await createTicket(data);
      }

      await loadTickets();

      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm());
    } catch (err) {
      console.error("SAVE SUPPORT TICKET ERROR:", err);
      alert(err.message || "Unable to save ticket.");
    } finally {
      setSaving(false);
    }
  }

  // CHANGE TICKET STATUS

  async function changeStatus(ticket, status) {
    if (saving || ticket.status === status) return;

    try {
      setSaving(true);

      await updateTicket(ticket.id, { status });
      await loadTickets();
    } catch (err) {
      console.error("UPDATE TICKET STATUS ERROR:", err);
      alert(err.message || "Unable to update ticket status.");
      await loadTickets();
    } finally {
      setSaving(false);
    }
  }

  // DELETE TICKET

  async function removeTicket(ticket) {
    if (saving) return;

    const confirmed = window.confirm(
      `Delete ticket ${ticket.ticketNo} and its replies?`
    );

    if (!confirmed) return;

    try {
      setSaving(true);

      await deleteTicket(ticket.id);

      if (selectedId === ticket.id) {
        setSelectedId(null);
      }

      await loadTickets();
    } catch (err) {
      console.error("DELETE SUPPORT TICKET ERROR:", err);
      alert(err.message || "Unable to delete ticket.");
    } finally {
      setSaving(false);
    }
  }

  // ADD INTERNAL SUPPORT REPLY

  async function sendReply(e) {
    e.preventDefault();

    if (!selectedTicket || !reply.trim() || saving) return;

    try {
      setSaving(true);

      await addTicketReply(
        selectedTicket.id,
        reply.trim(),
        "Support Team"
      );

      await loadTickets();
      setReply("");
    } catch (err) {
      console.error("ADD SUPPORT REPLY ERROR:", err);
      alert(err.message || "Unable to add reply.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="me-support-page">
      {/* HEADING */}

      <div className="me-support-heading">
        <div>
          <h2>Customer Support</h2>
          <p>
            Manage customer complaints and shipment support tickets
          </p>
        </div>

        <button
          className="me-support-primary"
          onClick={openNew}
          disabled={saving}
        >
          <Plus size={18} />
          Create Ticket
        </button>
      </div>

      {/* API ERROR */}

      {error && (
        <div
          role="alert"
          style={{
            padding: "14px 18px",
            marginBottom: 16,
            borderRadius: 10,
            background: "#fff1f2",
            border: "1px solid #fecaca",
            color: "#991b1b"
          }}
        >
          <p>{error}</p>

          <button
            type="button"
            className="me-support-outline"
            onClick={loadTickets}
          >
            <RefreshCw size={16} />
            Retry
          </button>
        </div>
      )}

      {/* STATS */}

      <div className="me-support-stats">
        {[
          {
            label: "Total Tickets",
            value: tickets.length,
            icon: Headphones
          },
          {
            label: "Open Tickets",
            value: openCount,
            icon: AlertCircle
          },
          {
            label: "In Progress",
            value: progressCount,
            icon: Clock3
          },
          {
            label: "Resolved / Closed",
            value: resolvedCount,
            icon: CheckCircle2
          }
        ].map((item) => {
          const Icon = item.icon;

          return (
            <div className="me-support-stat" key={item.label}>
              <Icon size={23} />
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          );
        })}
      </div>

      {/* TICKET TABLE */}

      <div className="me-support-card">
        <div className="me-support-toolbar">
          <div>
            <h3>Support Tickets</h3>

            <p>
              {loading
                ? "Loading tickets..."
                : `${filtered.length} tickets found`}
            </p>
          </div>

          <div className="me-support-filters">
            <div className="me-support-search">
              <Search size={17} />

              <input
                placeholder="Search ticket, AWB or customer..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value)
              }
            >
              <option>All</option>

              {statuses.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>

            <select
              value={priorityFilter}
              onChange={(e) =>
                setPriorityFilter(e.target.value)
              }
            >
              <option>All</option>

              {priorities.map((priority) => (
                <option key={priority}>{priority}</option>
              ))}
            </select>

            <button
              className="me-support-outline"
              onClick={loadTickets}
              disabled={loading}
            >
              <RefreshCw size={17} />
              Refresh
            </button>

            <button
              className="me-support-outline"
              onClick={() => exportCSV(filtered)}
              disabled={loading}
            >
              <Download size={17} />
              Export
            </button>
          </div>
        </div>

        <div className="me-support-table-wrap">
          <table className="me-support-table">
            <thead>
              <tr>
                <th>Ticket ID</th>
                <th>Customer</th>
                <th>Subject</th>
                <th>AWB</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map((ticket) => (
                <tr key={ticket.id}>
                  <td>
                    <strong>{ticket.ticketNo}</strong>
                  </td>

                  <td>
                    {ticket.customerName}
                    <small>{ticket.phone}</small>
                  </td>

                  <td>
                    {ticket.subject}
                    <small>{ticket.category}</small>
                  </td>

                  <td>{ticket.awb || "—"}</td>

                  <td>
                    <span
                      className={`me-support-priority ${ticket.priority.toLowerCase()}`}
                    >
                      {ticket.priority}
                    </span>
                  </td>

                  <td>
                    <select
                      className="me-support-status"
                      value={ticket.status}
                      disabled={saving}
                      onChange={(e) =>
                        changeStatus(ticket, e.target.value)
                      }
                    >
                      {statuses.map((status) => (
                        <option key={status}>{status}</option>
                      ))}
                    </select>
                  </td>

                  <td>{formatDate(ticket.createdAt)}</td>

                  <td>
                    <div className="me-support-actions">
                      <button
                        title="View Conversation"
                        onClick={() =>
                          setSelectedId(ticket.id)
                        }
                      >
                        <MessageSquare size={16} />
                      </button>

                      <button
                        title="Edit Ticket"
                        disabled={saving}
                        onClick={() => openEdit(ticket)}
                      >
                        <Pencil size={16} />
                      </button>

                      <button
                        className="danger"
                        title="Delete Ticket"
                        disabled={saving}
                        onClick={() => removeTicket(ticket)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {loading && (
                <tr>
                  <td
                    colSpan={8}
                    className="me-support-empty"
                  >
                    Loading support tickets...
                  </td>
                </tr>
              )}

              {!loading && filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="me-support-empty"
                  >
                    <Headphones size={40} />
                    <p>No support tickets found</p>

                    <button onClick={openNew}>
                      Create First Ticket
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CONVERSATION MODAL */}

      {selectedTicket && (
        <div className="me-support-overlay">
          <div className="me-support-modal me-support-conversation">
            <div className="me-support-modal-head">
              <div>
                <h3>{selectedTicket.ticketNo}</h3>
                <p>{selectedTicket.subject}</p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedId(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="me-support-ticket-info">
              <p>
                <strong>Customer:</strong>{" "}
                {selectedTicket.customerName}
              </p>

              <p>
                <strong>Phone:</strong>{" "}
                {selectedTicket.phone}
              </p>

              <p>
                <strong>AWB:</strong>{" "}
                {selectedTicket.awb || "—"}
              </p>

              <p>
                <strong>Status:</strong>{" "}
                {selectedTicket.status}
              </p>
            </div>

            <div className="me-support-messages">
              <div className="me-support-message customer">
                <strong>Customer Complaint</strong>
                <p>{selectedTicket.description}</p>

                <small>
                  {formatDate(selectedTicket.createdAt)}
                </small>
              </div>

              {(selectedTicket.replies || []).map((item) => (
                <div
                  className="me-support-message agent"
                  key={item.id}
                >
                  <strong>{item.sender}</strong>
                  <p>{item.message}</p>

                  <small>
                    {formatDate(item.createdAt)}
                  </small>
                </div>
              ))}
            </div>

            <form
              className="me-support-reply"
              onSubmit={sendReply}
            >
              <textarea
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Write an internal support reply..."
                rows={3}
                required
              />

              <button
                className="me-support-primary"
                type="submit"
                disabled={saving}
              >
                <Send size={17} />
                {saving ? "Saving..." : "Add Reply"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* CREATE / EDIT MODAL */}

      {showForm && (
        <div className="me-support-overlay">
          <div className="me-support-modal">
            <div className="me-support-modal-head">
              <div>
                <h3>
                  {editingId !== null
                    ? "Edit Support Ticket"
                    : "Create Support Ticket"}
                </h3>

                <p>Enter customer complaint details</p>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => setShowForm(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveTicket}>
              <div className="me-support-form-grid">
                <label>
                  Customer Name *

                  <input
                    name="customerName"
                    value={form.customerName}
                    onChange={updateForm}
                    required
                  />
                </label>

                <label>
                  Mobile Number *

                  <input
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={form.phone}
                    onChange={updateForm}
                    required
                  />
                </label>

                <label>
                  Email

                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={updateForm}
                  />
                </label>

                <label>
                  AWB / Tracking Number

                  <input
                    name="awb"
                    value={form.awb}
                    onChange={updateForm}
                  />
                </label>

                <label className="full">
                  Complaint Subject *

                  <input
                    name="subject"
                    value={form.subject}
                    onChange={updateForm}
                    placeholder="Enter complaint subject"
                    required
                  />
                </label>

                <label>
                  Category

                  <select
                    name="category"
                    value={form.category}
                    onChange={updateForm}
                  >
                    {categories.map((category) => (
                      <option key={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Priority

                  <select
                    name="priority"
                    value={form.priority}
                    onChange={updateForm}
                  >
                    {priorities.map((priority) => (
                      <option key={priority}>
                        {priority}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="full">
                  Complaint Description *

                  <textarea
                    name="description"
                    rows={4}
                    value={form.description}
                    onChange={updateForm}
                    placeholder="Describe the issue..."
                    required
                  />
                </label>
              </div>

              <div className="me-support-modal-actions">
                <button
                  type="button"
                  className="me-support-outline"
                  disabled={saving}
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="me-support-primary"
                  disabled={saving}
                >
                  <Save size={17} />

                  {saving
                    ? "Saving..."
                    : editingId !== null
                      ? "Update Ticket"
                      : "Save Ticket"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
