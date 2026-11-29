import { useEffect, useState } from "react";
import {
  Calculator,
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
  RefreshCw
} from "lucide-react";

import {
  getCouriers,
  COURIER_SERVICES
} from "../utils/courierStorage";

import {
  getZones,
  getRateCards,
  saveRateCards,
  getDestination,
  getDestinationZone,
  getAdvancedRate
} from "../utils/advancedCourierRates";

import "./advancedCourierRates.css";

const money = value =>
  Number(value).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR"
  });

const empty = () => ({
  id: "",
  courierId: "",
  zoneId: "",
  serviceType: "",
  baseRate: "",
  perKgRate: "",
  minimumWeight: "0.5"
});

export default function AdvancedCourierRates() {
  const [couriers, setCouriers] = useState(getCouriers);
  const [zones, setZones] = useState(getZones);
  const [cards, setCards] = useState(getRateCards);

  const [weight, setWeight] = useState("1");
  const [pin, setPin] = useState("");
  const [service, setService] = useState("All");

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");

  function refresh() {
    setCouriers(getCouriers());
    setZones(getZones());
    setCards(getRateCards());
  }

  useEffect(() => {
    const events = [
      "couriersUpdated",
      "masterUpdated",
      "storage",
      "focus"
    ];

    events.forEach(name =>
      window.addEventListener(name, refresh)
    );

    return () => events.forEach(name =>
      window.removeEventListener(name, refresh)
    );
  }, []);

  const active = couriers.filter(
    row => row.status === "Active"
  );

  const destination = getDestination(pin);
  const zone = getDestinationZone(pin);

  const results = active
    .filter(row =>
      service === "All" || row.serviceType === service
    )
    .map(courier => ({
      courier,
      rate: getAdvancedRate(courier, weight, pin)
    }))
    .filter(row => row.rate !== null)
    .sort((a, b) => a.rate.amount - b.rate.amount);

  const cheapest = results.find(
    row => row.rate.coverage === "Serviceable"
  );

  function openCard(card = null) {
    setForm(card ? {
      ...card,
      baseRate: String(card.baseRate),
      perKgRate: String(card.perKgRate),
      minimumWeight: String(card.minimumWeight)
    } : empty());

    setError("");
    setEditing(true);
  }

  function change(name, value) {
    setForm(old => ({ ...old, [name]: value }));
  }

  function save(event) {
    event.preventDefault();

    const courier = couriers.find(
      row => row.id === form.courierId
    );

    if (
      !courier ||
      courier.status !== "Active" ||
      !zones.some(row => row.id === form.zoneId)
    ) {
      setError("Select an active courier and zone.");
      return;
    }

    const baseRate = Number(form.baseRate);
    const perKgRate = Number(form.perKgRate);
    const minimumWeight = Number(form.minimumWeight);

    if (
      !form.baseRate.trim() ||
      !form.perKgRate.trim() ||
      !form.minimumWeight.trim() ||
      ![baseRate, perKgRate, minimumWeight].every(Number.isFinite) ||
      baseRate < 0 ||
      perKgRate < 0 ||
      minimumWeight <= 0
    ) {
      setError("Enter valid rates and minimum weight.");
      return;
    }

    const current = getRateCards();

    if (current.some(row =>
      row.id !== form.id &&
      row.courierId === form.courierId &&
      row.zoneId === form.zoneId &&
      row.serviceType === courier.serviceType
    )) {
      setError("This courier already has a rate card for this zone.");
      return;
    }

    const record = {
      ...form,
      id: form.id || crypto.randomUUID(),
      serviceType: courier.serviceType,
      baseRate,
      perKgRate,
      minimumWeight
    };

    try {
      saveRateCards([
        ...current.filter(row => row.id !== record.id),
        record
      ]);

      refresh();
      setEditing(false);
      setError("");
    } catch {
      setError("Unable to save rate card.");
    }
  }

  function remove(card) {
    if (!window.confirm("Delete this zone rate card?")) return;

    try {
      saveRateCards(
        getRateCards().filter(row => row.id !== card.id)
      );
      refresh();
    } catch {
      setError("Unable to delete rate card.");
    }
  }

  return (
    <div className="macr-page">

      <section className="macr-card">
        <header className="macr-head">
          <div>
            <span>ADVANCED RATE MANAGEMENT</span>
            <h2>Zone-wise Rate Cards</h2>
            <p>Configure custom tariffs for delivery zones.</p>
          </div>

          <div className="macr-actions">
            <button type="button" onClick={refresh}>
              <RefreshCw size={16}/> Refresh
            </button>

            <button
              type="button"
              className="macr-primary"
              onClick={() => openCard()}
              disabled={!active.length || !zones.length}
            >
              <Plus size={17}/> Add Rate Card
            </button>
          </div>
        </header>

        <div className="macr-stats">
          <div>
            <span>Active Partners</span>
            <strong>{active.length}</strong>
          </div>
          <div>
            <span>Configured Zones</span>
            <strong>{zones.length}</strong>
          </div>
          <div>
            <span>Custom Rate Cards</span>
            <strong>{cards.length}</strong>
          </div>
        </div>

        {(!active.length || !zones.length) && (
          <p className="macr-note">
            Add an active courier and a zone in Master Setup first.
          </p>
        )}

        {!editing && error && (
          <p className="macr-error">{error}</p>
        )}

        <div className="macr-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Courier</th>
                <th>Zone</th>
                <th>Service</th>
                <th>Base Rate</th>
                <th>Extra / KG</th>
                <th>Min. Weight</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {cards.map(card => (
                <tr key={card.id}>
                  <td>
                    {couriers.find(c =>
                      c.id === card.courierId
                    )?.name || "Removed courier"}
                  </td>

                  <td>
                    {zones.find(z =>
                      z.id === card.zoneId
                    )?.name || "Unavailable zone"}
                  </td>

                  <td>{card.serviceType}</td>
                  <td>{money(card.baseRate)}</td>
                  <td>{money(card.perKgRate)}</td>
                  <td>{card.minimumWeight} KG</td>

                  <td>
                    <div className="macr-actions">
                      <button
                        type="button"
                        aria-label="Edit rate"
                        onClick={() => openCard(card)}
                      >
                        <Pencil size={15}/>
                      </button>

                      <button
                        type="button"
                        aria-label="Delete rate"
                        onClick={() => remove(card)}
                      >
                        <Trash2 size={15}/>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {!cards.length && (
                <tr>
                  <td colSpan={7}>
                    No custom rate cards configured.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="macr-card">
        <header className="macr-head">
          <div>
            <h2>Courier Rate Comparison</h2>
            <p>Compare manually configured shipping estimates.</p>
          </div>
          <Calculator size={27}/>
        </header>

        <div className="macr-grid">
          <label>
            Destination PIN
            <input
              value={pin}
              maxLength={6}
              inputMode="numeric"
              placeholder="6-digit PIN"
              onChange={e => setPin(
                e.target.value.replace(/\D/g, "")
              )}
            />
          </label>

          <label>
            Shipment Weight (KG)
            <input
              type="number"
              min="0.001"
              step="0.001"
              value={weight}
              onChange={e => setWeight(e.target.value)}
            />
          </label>

          <label>
            Service Type
            <select
              value={service}
              onChange={e => setService(e.target.value)}
            >
              <option>All</option>
              {COURIER_SERVICES.map(item => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="macr-stats">
          <div>
            <span>Destination City</span>
            <strong>{destination?.city || "Unknown"}</strong>
          </div>
          <div>
            <span>Destination Zone</span>
            <strong>{zone?.name || "Unmapped"}</strong>
          </div>
          <div>
            <span>Lowest Serviceable Estimate</span>
            <strong>
              {cheapest ? money(cheapest.rate.amount) : "Unavailable"}
            </strong>
          </div>
        </div>

        <div className="macr-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Courier Partner</th>
                <th>Service</th>
                <th>Rate Source</th>
                <th>Coverage</th>
                <th>Delivery ETA</th>
                <th>Estimate</th>
              </tr>
            </thead>

            <tbody>
              {results.map(({ courier, rate }) => (
                <tr key={courier.id}>
                  <td>
                    <strong>{courier.name}</strong>
                    {cheapest?.courier.id === courier.id && (
                      <small className="macr-best">
                        Lowest serviceable estimate
                      </small>
                    )}
                  </td>

                  <td>{courier.serviceType}</td>
                  <td>{rate.source}</td>

                  <td>
                    <span className={
                      rate.coverage === "Serviceable"
                        ? "macr-green"
                        : rate.coverage === "Not Serviceable"
                          ? "macr-red"
                          : "macr-muted"
                    }>
                      {rate.coverage}
                    </span>
                  </td>

                  <td>{courier.estimatedDays || "Not recorded"}</td>
                  <td><strong>{money(rate.amount)}</strong></td>
                </tr>
              ))}

              {!results.length && (
                <tr>
                  <td colSpan={6}>
                    No matching estimates. Check weight and courier settings.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p className="macr-note">
          Estimates exclude GST, COD, fuel surcharge and
          volumetric weight. Coverage is based on locally
          configured PIN codes, not live courier APIs.
          Unmapped destinations use the base tariff.
        </p>
      </section>

      {editing && (
        <div className="macr-overlay">
          <section
            className="macr-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Zone rate card"
          >
            <header className="macr-head">
              <h2>{form.id ? "Edit" : "Add"} Rate Card</h2>

              <button
                type="button"
                aria-label="Close"
                onClick={() => setEditing(false)}
              >
                <X size={20}/>
              </button>
            </header>

            {error && <p className="macr-error">{error}</p>}

            <form onSubmit={save}>
              <div className="macr-grid">

                <label>
                  Courier Partner
                  <select
                    required
                    value={form.courierId}
                    onChange={e => change(
                      "courierId", e.target.value
                    )}
                  >
                    <option value="">Select Courier</option>
                    {active.map(row => (
                      <option key={row.id} value={row.id}>
                        {row.name} - {row.serviceType}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Destination Zone
                  <select
                    required
                    value={form.zoneId}
                    onChange={e => change(
                      "zoneId", e.target.value
                    )}
                  >
                    <option value="">Select Zone</option>
                    {zones.map(row => (
                      <option key={row.id} value={row.id}>
                        {row.name}
                      </option>
                    ))}
                  </select>
                </label>

                {[
                  ["baseRate", "Base Rate (INR)", "0"],
                  ["perKgRate", "Extra / KG (INR)", "0"],
                  ["minimumWeight", "Minimum Weight (KG)", "0.01"]
                ].map(([name, label, min]) => (
                  <label key={name}>
                    {label}
                    <input
                      required
                      type="number"
                      min={min}
                      step="0.01"
                      value={form[name]}
                      onChange={e => change(name, e.target.value)}
                    />
                  </label>
                ))}

              </div>

              <div className="macr-actions macr-footer">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="macr-primary"
                >
                  <Save size={17}/> Save Rate Card
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
