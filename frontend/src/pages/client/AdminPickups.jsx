
import { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  MapPin,
  Package,
  RefreshCw,
  Search,
  Truck,
  XCircle
} from "lucide-react";

import "./adminPickups.css";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const STATUSES = [
  "All",
  "Pending",
  "Approved",
  "Rejected",
  "Picked Up",
  "Cancelled"
];

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN");
}

export default function AdminPickups() {
  const [pickups, setPickups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadPickups = useCallback(async (signal) => {
    setLoading(true);
    setError("");

    try {
      const token = sessionStorage.getItem("me_token");

      if (!token) {
        throw new Error("Admin login required.");
      }

      const response = await fetch(
        `${API}/api/administration/pickups`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          },
          signal
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to load pickup requests."
        );
      }

      if (!signal?.aborted) {
        setPickups(
          Array.isArray(data.pickups) ? data.pickups : []
        );
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(err.message || "Unable to load pickups.");
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    loadPickups(controller.signal);

    return () => controller.abort();
  }, [loadPickups]);

  async function updateStatus(pickup, status) {
    const remarks =
      status === "Rejected"
        ? window.prompt("Reason for rejection:")
        : "";

    if (status === "Rejected" && remarks === null) {
      return;
    }

    if (status === "Rejected" && !remarks.trim()) {
      setError("Please provide a rejection reason.");
      return;
    }

    if (
      !window.confirm(
        `Change pickup #${pickup.id} to ${status}?`
      )
    ) {
      return;
    }

    setSavingId(pickup.id);
    setError("");
    setMessage("");

    try {
      const token = sessionStorage.getItem("me_token");

      const response = await fetch(
        `${API}/api/administration/pickups/${pickup.id}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            status,
            admin_remarks: remarks || ""
          })
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to update pickup."
        );
      }

      setMessage(`Pickup #${pickup.id} updated to ${status}.`);
      await loadPickups();
    } catch (err) {
      setError(err.message || "Unable to update status.");
    } finally {
      setSavingId(null);
    }
  }

  const filtered = pickups.filter((pickup) => {
    const matchesStatus =
      filter === "All" || pickup.status === filter;

    const keyword = search.trim().toLowerCase();

    const matchesSearch = [
      pickup.id,
      pickup.company_name,
      pickup.contact_name,
      pickup.contact_phone,
      pickup.pickup_city,
      pickup.pickup_pincode
    ].some((value) =>
      String(value ?? "").toLowerCase().includes(keyword)
    );

    return matchesStatus && matchesSearch;
  });

  const count = (status) =>
    pickups.filter((item) => item.status === status).length;

  return (
    <div className="ap-page">
      <div className="ap-header">
        <div>
          <h1>Pickup Management</h1>
          <p>
            Review and manage client pickup requests.
          </p>
        </div>

        <button
          type="button"
          className="ap-refresh"
          onClick={() => loadPickups()}
          disabled={loading}
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      <div className="ap-stats">
        {[
          ["Total Requests", pickups.length, Package],
          ["Pending", count("Pending"), Clock3],
          ["Approved", count("Approved"), CalendarDays],
          ["Picked Up", count("Picked Up"), Truck]
        ].map(([label, value, Icon]) => (
          <div className="ap-stat" key={label}>
            <Icon size={23} />
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      {error && (
        <div className="ap-alert ap-error" role="alert">
          {error}
        </div>
      )}

      {message && (
        <div className="ap-alert ap-success">
          {message}
        </div>
      )}

      <section className="ap-panel">
        <div className="ap-toolbar">
          <div className="ap-search">
            <Search size={18} />

            <input
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search client, phone, city or ID..."
            />
          </div>

          <select
            value={filter}
            onChange={(event) =>
              setFilter(event.target.value)
            }
          >
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {status === "All"
                  ? "All Statuses"
                  : status}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="ap-empty">
            Loading pickup requests...
          </div>
        ) : filtered.length === 0 ? (
          <div className="ap-empty">
            <Package size={36} />
            <h3>No pickup requests found</h3>
            <p>
              Client pickup requests will appear here.
            </p>
          </div>
        ) : (
          <div className="ap-table-wrap">
            <table className="ap-table">
              <thead>
                <tr>
                  <th>Request</th>
                  <th>Client</th>
                  <th>Pickup Location</th>
                  <th>Schedule</th>
                  <th>Packages</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filtered.map((pickup) => (
                  <tr key={pickup.id}>
                    <td>
                      <strong>#{pickup.id}</strong>
                      <small>
                        {formatDate(pickup.created_at)}
                      </small>
                    </td>

                    <td>
                      <strong>
                        {pickup.company_name || "Client"}
                      </strong>
                      <small>{pickup.contact_name}</small>
                      <small>{pickup.contact_phone}</small>
                    </td>

                    <td>
                      <strong>
                        {pickup.pickup_city}
                      </strong>
                      <small>
                        <MapPin size={13} />
                        {pickup.pickup_address}
                      </small>
                      <small>
                        PIN: {pickup.pickup_pincode}
                      </small>
                    </td>

                    <td>
                      <strong>
                        {formatDate(pickup.pickup_date)}
                      </strong>
                      <small>{pickup.pickup_time}</small>
                    </td>

                    <td>
                      <strong>
                        {pickup.package_count} pcs
                      </strong>
                      <small>
                        {pickup.total_weight} kg
                      </small>
                    </td>

                    <td>
                      <span
                        className={`ap-status ap-${String(
                          pickup.status
                        )
                          .toLowerCase()
                          .replace(/\s+/g, "-")}`}
                      >
                        {pickup.status}
                      </span>
                    </td>

                    <td>
                      <div className="ap-actions">
                        {pickup.status === "Pending" && (
                          <>
                            <button
                              type="button"
                              className="ap-approve"
                              disabled={savingId !== null}
                              onClick={() =>
                                updateStatus(
                                  pickup,
                                  "Approved"
                                )
                              }
                            >
                              <CheckCircle2 size={15} />
                              Approve
                            </button>

                            <button
                              type="button"
                              className="ap-reject"
                              disabled={savingId !== null}
                              onClick={() =>
                                updateStatus(
                                  pickup,
                                  "Rejected"
                                )
                              }
                            >
                              <XCircle size={15} />
                              Reject
                            </button>
                          </>
                        )}

                        {pickup.status === "Approved" && (
                          <button
                            type="button"
                            className="ap-picked"
                            disabled={savingId !== null}
                            onClick={() =>
                              updateStatus(
                                pickup,
                                "Picked Up"
                              )
                            }
                          >
                            <Truck size={15} />
                            Mark Picked Up
                          </button>
                        )}

                        {!["Pending", "Approved"].includes(
                          pickup.status
                        ) && (
                          <span className="ap-no-action">
                            —
                          </span>
                        )}
                      </div>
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
