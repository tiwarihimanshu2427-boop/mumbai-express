import { useEffect, useState } from "react";

import {
  IndianRupee,
  Calculator,
  Truck,
  CheckCircle2,
  Search,
  RefreshCw,
  Pencil,
  Save,
  X
} from "lucide-react";

import {
  getCouriers,
  updateCourier,
  calculateCourierRate
} from "../../utils/courierStorage";

import AdvancedCourierRates from "../AdvancedCourierRates";
import "./masterSetup.css";

const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR"
  });

export default function RateMaster() {
  const [couriers, setCouriers] = useState(getCouriers);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const [selectedId, setSelectedId] = useState("");
  const [weight, setWeight] = useState("1");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    baseRate: "",
    perKgRate: "",
    minimumWeight: ""
  });

  function refresh() {
    setCouriers(getCouriers());
  }

  useEffect(() => {
    window.addEventListener("couriersUpdated", refresh);
    window.addEventListener("storage", refresh);

    return () => {
      window.removeEventListener("couriersUpdated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const filtered = couriers.filter((courier) =>
    [
      courier.name,
      courier.partnerCode,
      courier.serviceType
    ].some((value) =>
      String(value || "")
        .toLowerCase()
        .includes(search.trim().toLowerCase())
    )
  );

  const active = couriers.filter(
    (courier) => courier.status === "Active"
  );

  const selected = active.find(
    (courier) => courier.id === selectedId
  );

  const estimate = selected
    ? calculateCourierRate(selected, weight)
    : null;

  const averageRate = couriers.length
    ? couriers.reduce(
        (sum, courier) =>
          sum + Number(courier.baseRate || 0),
        0
      ) / couriers.length
    : 0;

  function openEdit(courier) {
    setEditing(courier);
    setError("");
    setSuccess("");

    setForm({
      baseRate: String(courier.baseRate ?? ""),
      perKgRate: String(courier.perKgRate ?? ""),
      minimumWeight: String(courier.minimumWeight ?? 0.5)
    });
  }

  function saveRate(e) {
    e.preventDefault();

    const baseRate = Number(form.baseRate);
    const perKgRate = Number(form.perKgRate);
    const minimumWeight = Number(form.minimumWeight);

    if (
      !form.baseRate.trim() ||
      !form.perKgRate.trim() ||
      !form.minimumWeight.trim() ||
      !Number.isFinite(baseRate) ||
      !Number.isFinite(perKgRate) ||
      !Number.isFinite(minimumWeight) ||
      baseRate < 0 ||
      perKgRate < 0 ||
      minimumWeight <= 0
    ) {
      setError("Please enter valid courier rates.");
      return;
    }

    try {
      updateCourier(editing.id, {
        baseRate,
        perKgRate,
        minimumWeight
      });

      refresh();
      setEditing(null);
      setError("");
      setSuccess("Courier rates updated successfully.");
    } catch (err) {
      setError(err.message || "Unable to save rates.");
    }
  }

  const stats = [
    {
      label: "Total Rate Profiles",
      value: couriers.length,
      icon: IndianRupee,
      color: "purple"
    },
    {
      label: "Active Couriers",
      value: active.length,
      icon: CheckCircle2,
      color: "green"
    },
    {
      label: "Average Base Rate",
      value: money(averageRate),
      icon: Calculator,
      color: "blue"
    },
    {
      label: "Inactive Couriers",
      value: couriers.length - active.length,
      icon: Truck,
      color: "orange"
    }
  ];

  return (
    <div className="ms-page">
      <header className="ms-header">
        <div>
          <span className="ms-eyebrow">
            MASTER SETUP / RATES
          </span>

          <h1>Rate Master</h1>

          <p>
            Manage courier tariffs and shipping rate estimates.
          </p>
        </div>

        <button className="ms-outline" onClick={refresh}>
          <RefreshCw size={17} />
          Refresh
        </button>
      </header>

      {success && (
        <div className="ms-success" role="status">
          {success}
        </div>
      )}

      <div className="ms-stats">
        {stats.map(({ label, value, icon: Icon, color }) => (
          <div className="ms-stat" key={label}>
            <div className={`ms-stat-icon ${color}`}>
              <Icon size={23} />
            </div>

            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      <section className="ms-card">
        <div className="ms-toolbar">
          <div>
            <h3>Courier Rate Directory</h3>
            <p>{filtered.length} rate profiles found</p>
          </div>

          <div className="ms-search">
            <Search size={18} />

            <input
              placeholder="Search courier rates..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="ms-table-wrap">
          <table className="ms-table">
            <thead>
              <tr>
                <th>Courier Partner</th>
                <th>Service</th>
                <th>Base Rate</th>
                <th>Extra / KG</th>
                <th>Minimum Weight</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map((courier) => (
                <tr key={courier.id}>
                  <td>
                    <div className="ms-person">
                      <div className="ms-avatar">
                        <Truck size={19} />
                      </div>

                      <div>
                        <strong>{courier.name}</strong>
                        <small>{courier.partnerCode}</small>
                      </div>
                    </div>
                  </td>

                  <td>{courier.serviceType}</td>
                  <td>{money(courier.baseRate)}</td>
                  <td>{money(courier.perKgRate)}</td>
                  <td>{courier.minimumWeight} KG</td>

                  <td>
                    <span
                      className={`ms-status ${
                        courier.status === "Active"
                          ? "active"
                          : "inactive"
                      }`}
                    >
                      {courier.status}
                    </span>
                  </td>

                  <td>
                    <div className="ms-row-actions">
                      <button
                        title="Edit Rate"
                        aria-label="Edit Rate"
                        onClick={() => openEdit(courier)}
                      >
                        <Pencil size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="ms-empty">
                      <IndianRupee size={40} />
                      <h3>No courier rates found</h3>
                      <p>Add a partner in Courier Master first.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section
        className="ms-card"
        style={{ marginTop: 24, padding: 24 }}
      >
        <div className="ms-header">
          <div>
            <h2>Shipping Rate Calculator</h2>
            <p>Calculate estimated shipping charges.</p>
          </div>

          <Calculator size={28} color="#a78bfa" />
        </div>

        <div className="ms-form-grid">
          <label>
            Courier Partner

            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              <option value="">Select Courier</option>

              {active.map((courier) => (
                <option key={courier.id} value={courier.id}>
                  {courier.name} — {courier.serviceType}
                </option>
              ))}
            </select>
          </label>

          <label>
            Shipment Weight (KG)

            <input
              type="number"
              min="0.01"
              step="0.01"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
            />
          </label>
        </div>

        <div
          className="ms-stat"
          style={{ marginTop: 24 }}
        >
          <span>Estimated Shipping Amount</span>

          <strong style={{ color: "#c4b5fd" }}>
            {estimate === null ? "—" : money(estimate)}
          </strong>

          <small style={{ color: "#b5a8c9" }}>
            Excludes GST, fuel surcharge, COD and additional fees.
          </small>
        </div>
      </section>

      <AdvancedCourierRates />

      {editing && (
        <div className="ms-overlay">
          <div
            className="ms-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Edit courier rates"
          >
            <div className="ms-modal-header">
              <div>
                <h2>Edit Courier Rates</h2>
                <p>{editing.name}</p>
              </div>

              <button
                className="ms-close"
                aria-label="Close"
                onClick={() => setEditing(null)}
              >
                <X size={20} />
              </button>
            </div>

            {error && (
              <div className="ms-error" role="alert">
                {error}
              </div>
            )}

            <form onSubmit={saveRate}>
              <div className="ms-form-grid">
                {[
                  {
                    name: "baseRate",
                    label: "Base Rate (₹)",
                    min: "0"
                  },
                  {
                    name: "perKgRate",
                    label: "Extra Rate Per KG (₹)",
                    min: "0"
                  },
                  {
                    name: "minimumWeight",
                    label: "Minimum Weight (KG)",
                    min: "0.01"
                  }
                ].map((field) => (
                  <label key={field.name}>
                    {field.label}

                    <input
                      type="number"
                      min={field.min}
                      step="0.01"
                      required
                      value={form[field.name]}
                      onChange={(e) =>
                        setForm((previous) => ({
                          ...previous,
                          [field.name]: e.target.value
                        }))
                      }
                    />
                  </label>
                ))}
              </div>

              <div className="ms-modal-footer">
                <button
                  type="button"
                  className="ms-outline"
                  onClick={() => setEditing(null)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="ms-primary"
                >
                  <Save size={17} />
                  Save Rates
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
