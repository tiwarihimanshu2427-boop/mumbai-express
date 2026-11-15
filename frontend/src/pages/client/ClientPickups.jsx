
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays,
  Clock3,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  Truck,
  X
} from "lucide-react";
import "./clientPickups.css";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const initialForm = {
  contact_name: "",
  contact_phone: "",
  pickup_address: "",
  pickup_city: "",
  pickup_state: "",
  pickup_pincode: "",
  pickup_date: "",
  pickup_time: "",
  package_count: "1",
  total_weight: "",
  remarks: ""
};

function todayIndia() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString("en-IN");
}

export default function ClientPickups() {
  const navigate = useNavigate();

  const [form, setForm] = useState(initialForm);
  const [pickups, setPickups] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [filter, setFilter] = useState("All");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const getToken = () =>
    sessionStorage.getItem("me_client_token");

  const checkAuth = useCallback((response) => {
    if (response.status === 401 || response.status === 403) {
      sessionStorage.removeItem("me_client_token");
      sessionStorage.removeItem("me_client_user");
      navigate("/login", { replace: true });
      return false;
    }
    return true;
  }, [navigate]);

  const loadPickups = useCallback(async (signal) => {
    setLoading(true);
    setError("");

    try {
      const token = getToken();

      if (!token) {
        navigate("/login", { replace: true });
        return;
      }

      const response = await fetch(`${API}/api/client/pickups`, {
        headers: { Authorization: `Bearer ${token}` },
        signal
      });

      if (!checkAuth(response)) return;

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load pickups");
      }

      if (!signal?.aborted) {
        setPickups(Array.isArray(data.pickups) ? data.pickups : []);
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(err.message || "Unable to load pickups");
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [checkAuth, navigate]);

  useEffect(() => {
    const controller = new AbortController();
    loadPickups(controller.signal);
    return () => controller.abort();
  }, [loadPickups]);

  function update(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  async function submitPickup(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API}/api/client/pickups`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`
        },
        body: JSON.stringify({
          ...form,
          package_count: Number(form.package_count),
          total_weight: Number(form.total_weight)
        })
      });

      if (!checkAuth(response)) return;

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Pickup request failed");
      }

      setMessage("Pickup request submitted successfully.");
      setForm(initialForm);
      setShowForm(false);
      setFilter("All");
      await loadPickups();
    } catch (err) {
      setError(err.message || "Unable to create pickup");
    } finally {
      setSaving(false);
    }
  }

  async function cancelPickup(id) {
    if (!window.confirm("Cancel this pickup request?")) return;

    setBusyId(id);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API}/api/client/pickups/${id}/cancel`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${getToken()}`
          }
        }
      );

      if (!checkAuth(response)) return;

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Cancellation failed");
      }

      setMessage("Pickup request cancelled.");
      await loadPickups();
    } catch (err) {
      setError(err.message || "Unable to cancel pickup");
    } finally {
      setBusyId(null);
    }
  }

  const visible = pickups.filter(
    (item) => filter === "All" || item.status === filter
  );

  return (
    <div className="cp-page">
      <div className="cp-header">
        <div>
          <h1>Pickup Requests</h1>
          <p>Schedule and manage your courier pickups.</p>
        </div>

        <button
          className="cp-primary"
          onClick={() => setShowForm((value) => !value)}
        >
          {showForm ? <X size={18} /> : <Plus size={18} />}
          {showForm ? "Close Form" : "Request Pickup"}
        </button>
      </div>

      <div className="cp-stats">
        {[
          ["Total Requests", pickups.length, Package],
          ["Pending", pickups.filter((p) => p.status === "Pending").length, Clock3],
          ["Approved", pickups.filter((p) => p.status === "Approved").length, CalendarDays],
          ["Picked Up", pickups.filter((p) => p.status === "Picked Up").length, Truck]
        ].map(([label, value, Icon]) => (
          <div className="cp-stat" key={label}>
            <Icon size={22} />
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      {message && <div className="cp-success">{message}</div>}
      {error && <div className="cp-error" role="alert">{error}</div>}

      {showForm && (
        <form className="cp-card cp-form" onSubmit={submitPickup}>
          <h2>New Pickup Request</h2>

          <div className="cp-form-grid">
            {[
              ["contact_name", "Contact Name", "text"],
              ["contact_phone", "Phone Number", "tel"],
              ["pickup_city", "Pickup City", "text"],
              ["pickup_state", "Pickup State", "text"],
              ["pickup_pincode", "PIN Code", "text"],
              ["pickup_date", "Pickup Date", "date"],
              ["pickup_time", "Preferred Time", "time"],
              ["package_count", "Number of Packages", "number"],
              ["total_weight", "Total Weight (kg)", "number"]
            ].map(([name, label, type]) => (
              <label key={name}>
                {label}
                <input
                  name={name}
                  type={type}
                  value={form[name]}
                  onChange={update}
                  required
                  min={
                    name === "pickup_date"
                      ? todayIndia()
                      : type === "number" ? "0.001" : undefined
                  }
                  step={type === "number"
                    ? name === "package_count" ? "1" : "0.001"
                    : undefined}
                  pattern={
                    name === "contact_phone" ? "[0-9]{10}"
                    : name === "pickup_pincode" ? "[0-9]{6}"
                    : undefined
                  }
                  maxLength={
                    name === "contact_phone" ? 10
                    : name === "pickup_pincode" ? 6
                    : undefined
                  }
                />
              </label>
            ))}

            <label className="cp-wide">
              Pickup Address
              <textarea
                name="pickup_address"
                value={form.pickup_address}
                onChange={update}
                required
                rows={3}
              />
            </label>

            <label className="cp-wide">
              Remarks (Optional)
              <textarea
                name="remarks"
                value={form.remarks}
                onChange={update}
                rows={2}
              />
            </label>
          </div>

          <button className="cp-primary" type="submit" disabled={saving}>
            {saving ? "Submitting..." : "Submit Pickup Request"}
          </button>
        </form>
      )}

      <section className="cp-card">
        <div className="cp-list-header">
          <h2>Pickup History</h2>

          <div className="cp-list-actions">
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {["All", "Pending", "Approved", "Rejected", "Picked Up", "Cancelled"]
                .map((status) => (
                  <option key={status}>{status}</option>
                ))}
            </select>

            <button onClick={() => loadPickups()} disabled={loading}>
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <div className="cp-empty">Loading pickup requests...</div>
        ) : visible.length === 0 ? (
          <div className="cp-empty">
            <Package size={35} />
            <h3>No pickup requests found</h3>
            <p>Your requests will appear here.</p>
          </div>
        ) : (
          <div className="cp-table-wrap">
            <table className="cp-table">
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Pickup Address</th>
                  <th>Date & Time</th>
                  <th>Packages</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {visible.map((pickup) => (
                  <tr key={pickup.id}>
                    <td>#{pickup.id}</td>
                    <td>
                      <strong>{pickup.pickup_city}</strong>
                      <small>
                        <MapPin size={13} />
                        {pickup.pickup_address}
                      </small>
                    </td>
                    <td>
                      {formatDate(pickup.pickup_date)}
                      <small>{pickup.pickup_time}</small>
                    </td>
                    <td>
                      {pickup.package_count} pcs
                      <small>{pickup.total_weight} kg</small>
                    </td>
                    <td>
                      <span className={`cp-status cp-${pickup.status.toLowerCase().replace(/\s+/g, "-")}`}>
                        {pickup.status}
                      </span>
                    </td>
                    <td>
                      {pickup.status === "Pending" ? (
                        <button
                          className="cp-cancel"
                          disabled={busyId === pickup.id}
                          onClick={() => cancelPickup(pickup.id)}
                        >
                          Cancel
                        </button>
                      ) : (
                        <span>—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
