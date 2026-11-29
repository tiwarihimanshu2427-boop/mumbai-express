
import { useEffect, useMemo, useState } from "react";
import {
  Truck,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Save,
  MapPin,
  Package,
  CheckCircle2,
  IndianRupee,
  Calculator,
  Download
} from "lucide-react";
import {
  getCouriers,
  createCourier,
  updateCourier,
  deleteCourier,
  calculateCourierRate,
  isPincodeServiceable,
  COURIER_SERVICES
} from "../utils/courierStorage";
import AdvancedCourierRates from "./AdvancedCourierRates";
import "./couriers.css";

const emptyForm = () => ({
  name: "",
  contactPerson: "",
  phone: "",
  email: "",
  website: "",
  serviceType: "Surface",
  baseRate: "",
  perKgRate: "",
  minimumWeight: "0.5",
  estimatedDays: "",
  serviceablePincodes: "",
  description: ""
});

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

function downloadCSV(items) {
  const headers = [
    "Partner Code",
    "Courier Name",
    "Contact Person",
    "Phone",
    "Email",
    "Service",
    "Base Rate",
    "Extra Rate Per KG",
    "Minimum Weight",
    "Estimated Days",
    "PIN Codes",
    "Status"
  ];

  const rows = items.map((c) => [
    c.partnerCode,
    c.name,
    c.contactPerson,
    c.phone,
    c.email,
    c.serviceType,
    c.baseRate,
    c.perKgRate,
    c.minimumWeight,
    c.estimatedDays,
    c.serviceablePincodes,
    c.status
  ]);

  const escapeCSV = (value) => {
    let text = String(value ?? "");

    if (/^\s*[=+\-@]/.test(text)) text = "'" + text;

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
  link.download = "mumbai-express-courier-partners.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Couriers() {
  const [couriers, setCouriers] = useState(getCouriers);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [rateWeight, setRateWeight] = useState("1");
  const [ratePincode, setRatePincode] = useState("");
  const [selectedCourierId, setSelectedCourierId] = useState("");

  useEffect(() => {
    const refresh = () => setCouriers(getCouriers());

    window.addEventListener("couriersUpdated", refresh);
    window.addEventListener("storage", refresh);

    return () => {
      window.removeEventListener("couriersUpdated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();

    return couriers.filter((courier) => {
      const matchesSearch = [
        courier.name,
        courier.partnerCode,
        courier.contactPerson,
        courier.phone,
        courier.serviceType
      ].some((value) =>
        String(value || "").toLowerCase().includes(q)
      );

      return (
        matchesSearch &&
        (statusFilter === "All" ||
          courier.status === statusFilter)
      );
    });
  }, [couriers, search, statusFilter]);

  const activeCount = couriers.filter(
    (courier) => courier.status === "Active"
  ).length;

  const selectedCourier = couriers.find(
    (courier) => courier.id === selectedCourierId
  );

  const calculatedRate = selectedCourier
    ? calculateCourierRate(selectedCourier, rateWeight)
    : null;

  const serviceable =
    selectedCourier && /^[0-9]{6}$/.test(ratePincode)
      ? isPincodeServiceable(selectedCourier, ratePincode)
      : null;

  function openNew() {
    setEditingId(null);
    setForm(emptyForm());
    setShowForm(true);
  }

  function openEdit(courier) {
    setEditingId(courier.id);

    setForm({
      name: courier.name || "",
      contactPerson: courier.contactPerson || "",
      phone: courier.phone || "",
      email: courier.email || "",
      website: courier.website || "",
      serviceType: courier.serviceType || "Surface",
      baseRate: String(courier.baseRate ?? ""),
      perKgRate: String(courier.perKgRate ?? ""),
      minimumWeight: String(courier.minimumWeight ?? "0.5"),
      estimatedDays: courier.estimatedDays || "",
      serviceablePincodes: courier.serviceablePincodes || "",
      description: courier.description || ""
    });

    setShowForm(true);
  }

  function updateForm(e) {
    setForm((old) => ({
      ...old,
      [e.target.name]: e.target.value
    }));
  }

  function saveCourier(e) {
    e.preventDefault();

    if (!form.name.trim()) {
      alert("Enter courier company name.");
      return;
    }

    if (form.phone && !/^[0-9]{10}$/.test(form.phone)) {
      alert("Enter a valid 10-digit phone number.");
      return;
    }

    const baseRate = Number(form.baseRate);
    const perKgRate = Number(form.perKgRate);
    const minimumWeight = Number(form.minimumWeight);

    if (
      form.baseRate.trim() === "" ||
      form.perKgRate.trim() === "" ||
      !Number.isFinite(baseRate) ||
      !Number.isFinite(perKgRate) ||
      baseRate < 0 ||
      perKgRate < 0 ||
      !Number.isFinite(minimumWeight) ||
      minimumWeight <= 0
    ) {
      alert("Enter valid non-negative rates and minimum weight.");
      return;
    }

    const pins = form.serviceablePincodes
      .split(/[\s,]+/)
      .map((pin) => pin.trim())
      .filter(Boolean);

    if (pins.some((pin) => !/^[0-9]{6}$/.test(pin))) {
      alert("Enter valid 6-digit PIN codes separated by commas.");
      return;
    }

    const data = {
      ...form,
      name: form.name.trim(),
      baseRate,
      perKgRate,
      minimumWeight,
      serviceablePincodes: [...new Set(pins)].join(", ")
    };

    if (editingId) {
      updateCourier(editingId, data);
    } else {
      createCourier(data);
    }

    setCouriers(getCouriers());
    setShowForm(false);
  }

  function removeCourier(courier) {
    if (!window.confirm(
      `Delete courier partner ${courier.name}?`
    )) return;

    deleteCourier(courier.id);
    setCouriers(getCouriers());

    if (selectedCourierId === courier.id) {
      setSelectedCourierId("");
    }
  }

  function changeStatus(courier, status) {
    updateCourier(courier.id, { status });
    setCouriers(getCouriers());
  }

  return (
    <div className="me-couriers-page">
      <div className="me-couriers-heading">
        <div>
          <h2>Courier Partners</h2>
          <p>Manage logistics partners, rates and service coverage</p>
        </div>

        <button className="me-couriers-primary" onClick={openNew}>
          <Plus size={18} />
          Add Courier Partner
        </button>
      </div>

      <div className="me-couriers-stats">
        {[
          {
            label: "Total Partners",
            value: couriers.length,
            icon: Truck
          },
          {
            label: "Active Partners",
            value: activeCount,
            icon: CheckCircle2
          },
          {
            label: "Inactive Partners",
            value: couriers.length - activeCount,
            icon: Package
          },
          {
            label: "Service Types",
            value: new Set(
              couriers.map((courier) => courier.serviceType)
            ).size,
            icon: MapPin
          }
        ].map((item) => {
          const Icon = item.icon;

          return (
            <div className="me-couriers-stat" key={item.label}>
              <Icon size={23} />
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          );
        })}
      </div>

      <div className="me-couriers-card">
        <div className="me-couriers-toolbar">
          <div>
            <h3>Courier Partner Directory</h3>
            <p>{filtered.length} partners found</p>
          </div>

          <div className="me-couriers-tools">
            <div className="me-couriers-search">
              <Search size={17} />
              <input
                placeholder="Search courier partners..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option>All</option>
              <option>Active</option>
              <option>Inactive</option>
            </select>

            <button
              className="me-couriers-outline"
              onClick={() => downloadCSV(filtered)}
            >
              <Download size={17} />
              Export CSV
            </button>
          </div>
        </div>

        <div className="me-couriers-table-wrap">
          <table className="me-couriers-table">
            <thead>
              <tr>
                <th>Partner Code</th>
                <th>Courier Company</th>
                <th>Service</th>
                <th>Base Rate</th>
                <th>Extra / KG</th>
                <th>Delivery ETA</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map((courier) => (
                <tr key={courier.id}>
                  <td><strong>{courier.partnerCode}</strong></td>

                  <td>
                    {courier.name}
                    <small>{courier.phone || "No contact number"}</small>
                  </td>

                  <td>{courier.serviceType}</td>
                  <td>{money(courier.baseRate)}</td>
                  <td>{money(courier.perKgRate)}</td>
                  <td>{courier.estimatedDays || "—"}</td>

                  <td>
                    <select
                      className="me-couriers-status"
                      value={courier.status}
                      onChange={(e) =>
                        changeStatus(courier, e.target.value)
                      }
                    >
                      <option>Active</option>
                      <option>Inactive</option>
                    </select>
                  </td>

                  <td>
                    <div className="me-couriers-actions">
                      <button
                        title="Edit Courier"
                        onClick={() => openEdit(courier)}
                      >
                        <Pencil size={16} />
                      </button>

                      <button
                        title="Delete Courier"
                        className="danger"
                        onClick={() => removeCourier(courier)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="me-couriers-empty">
                    <Truck size={40} />
                    <p>No courier partners found</p>
                    <button onClick={openNew}>
                      Add First Courier Partner
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="me-couriers-card me-couriers-calculator">
        <div className="me-couriers-calculator-head">
          <Calculator size={22} />
          <div>
            <h3>Courier Rate Calculator</h3>
            <p>Estimate shipping charges and check PIN code coverage</p>
          </div>
        </div>

        <div className="me-couriers-calc-grid">
          <label>
            Courier Partner
            <select
              value={selectedCourierId}
              onChange={(e) => setSelectedCourierId(e.target.value)}
            >
              <option value="">Select Courier Partner</option>
              {couriers
                .filter((courier) => courier.status === "Active")
                .map((courier) => (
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
              value={rateWeight}
              onChange={(e) => setRateWeight(e.target.value)}
            />
          </label>

          <label>
            Destination PIN Code
            <input
              maxLength={6}
              value={ratePincode}
              onChange={(e) => setRatePincode(e.target.value)}
              placeholder="Enter 6-digit PIN code"
            />
          </label>
        </div>

        {selectedCourier && (
          <div className="me-couriers-result">
            <div>
              <span>Estimated Shipping Rate</span>
              <strong>
                {calculatedRate === null
                  ? "Enter valid weight"
                  : money(calculatedRate)}
              </strong>
            </div>

            <div>
              <span>Serviceability</span>
              <strong>
                {serviceable === null
                  ? "Enter PIN Code"
                  : serviceable
                    ? "Serviceable"
                    : "Not Serviceable"}
              </strong>
            </div>

            <div>
              <span>Estimated Delivery</span>
              <strong>{selectedCourier.estimatedDays || "—"}</strong>
            </div>
          </div>
        )}

        <p className="me-couriers-calc-note">
          Rates are estimates based on manually configured tariffs.
          GST, fuel surcharge, volumetric weight and COD charges
          are not included.
        </p>
      </div>

      <AdvancedCourierRates />

      {showForm && (
        <div className="me-couriers-overlay">
          <div className="me-couriers-modal">
            <div className="me-couriers-modal-head">
              <div>
                <h3>
                  {editingId
                    ? "Edit Courier Partner"
                    : "Add Courier Partner"}
                </h3>
                <p>Enter courier company details and pricing</p>
              </div>

              <button onClick={() => setShowForm(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveCourier}>
              <div className="me-couriers-form-grid">
                <label>
                  Courier Company Name *
                  <input
                    name="name"
                    value={form.name}
                    onChange={updateForm}
                    required
                  />
                </label>

                <label>
                  Contact Person
                  <input
                    name="contactPerson"
                    value={form.contactPerson}
                    onChange={updateForm}
                  />
                </label>

                <label>
                  Mobile Number
                  <input
                    name="phone"
                    maxLength={10}
                    value={form.phone}
                    onChange={updateForm}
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
                  Website
                  <input
                    name="website"
                    value={form.website}
                    onChange={updateForm}
                  />
                </label>

                <label>
                  Service Type
                  <select
                    name="serviceType"
                    value={form.serviceType}
                    onChange={updateForm}
                  >
                    {COURIER_SERVICES.map((service) => (
                      <option key={service}>{service}</option>
                    ))}
                  </select>
                </label>

                <label>
                  Base Rate (₹) *
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    name="baseRate"
                    value={form.baseRate}
                    onChange={updateForm}
                    required
                  />
                </label>

                <label>
                  Extra Rate Per KG (₹) *
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    name="perKgRate"
                    value={form.perKgRate}
                    onChange={updateForm}
                    required
                  />
                </label>

                <label>
                  Minimum Weight (KG)
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    name="minimumWeight"
                    value={form.minimumWeight}
                    onChange={updateForm}
                    required
                  />
                </label>

                <label>
                  Estimated Delivery
                  <input
                    name="estimatedDays"
                    value={form.estimatedDays}
                    onChange={updateForm}
                    placeholder="e.g. 3-5 Days"
                  />
                </label>

                <label className="full">
                  Serviceable PIN Codes
                  <textarea
                    name="serviceablePincodes"
                    rows={3}
                    value={form.serviceablePincodes}
                    onChange={updateForm}
                    placeholder="400001, 110001, 800001"
                  />
                </label>

                <label className="full">
                  Description / Notes
                  <textarea
                    name="description"
                    rows={3}
                    value={form.description}
                    onChange={updateForm}
                  />
                </label>
              </div>

              <div className="me-couriers-modal-actions">
                <button
                  type="button"
                  className="me-couriers-outline"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button type="submit" className="me-couriers-primary">
                  <Save size={17} />
                  Save Courier Partner
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
