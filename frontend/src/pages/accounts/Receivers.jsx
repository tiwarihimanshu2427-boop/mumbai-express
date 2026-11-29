import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Users,
  Search,
  RefreshCw,
  MapPin,
  Phone,
  Package,
  Download
} from "lucide-react";

import { fetchBookings } from "../../services/bookingApi";
import "./accountPages.css";

export default function Receivers() {
  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await fetchBookings();

      const rows = Array.isArray(result)
        ? result
        : result?.bookings || result?.data || [];

      setBookings(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(err.message || "Unable to load receivers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const receivers = useMemo(() => {
    const map = new Map();

    bookings.forEach((booking) => {
      const name = booking.receiverName || "";
      const phone = booking.receiverPhone || "";
      const address = booking.receiverAddress || "";
      const city = booking.receiverCity || "";
      const state = booking.receiverState || "";
      const pincode = booking.receiverPincode || "";

      if (!name.trim()) return;

      const key = JSON.stringify(
        [name, phone, address, city, state, pincode]
          .map((value) =>
            String(value).trim().toLowerCase()
          )
      );

      if (map.has(key)) {
        map.get(key).shipments += 1;
      } else {
        map.set(key, {
          id: key,
          name,
          phone,
          address,
          city,
          state,
          pincode,
          shipments: 1
        });
      }
    });

    return [...map.values()];
  }, [bookings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return receivers.filter((receiver) =>
      [
        receiver.name,
        receiver.phone,
        receiver.city,
        receiver.state,
        receiver.pincode,
        receiver.address
      ].some((value) =>
        String(value || "").toLowerCase().includes(q)
      )
    );
  }, [receivers, search]);

  const cities = new Set(
    receivers
      .map((receiver) => receiver.city)
      .filter(Boolean)
  ).size;

  const states = new Set(
    receivers
      .map((receiver) => receiver.state)
      .filter(Boolean)
  ).size;

  const totalShipments = receivers.reduce(
    (sum, receiver) => sum + receiver.shipments,
    0
  );

  function exportCSV() {
    const cell = (value) => {
      let text = String(value ?? "");

      if (/^\s*[=+\-@]/.test(text)) {
        text = "'" + text;
      }

      return `"${text.replace(/"/g, '""')}"`;
    };

    const rows = [
      [
        "Receiver",
        "Phone",
        "Address",
        "City",
        "State",
        "Pincode",
        "Shipments"
      ],
      ...filtered.map((receiver) => [
        receiver.name,
        receiver.phone,
        receiver.address,
        receiver.city,
        receiver.state,
        receiver.pincode,
        receiver.shipments
      ])
    ];

    const csv = rows
      .map((row) => row.map(cell).join(","))
      .join("\r\n");

    const url = URL.createObjectURL(
      new Blob(["\uFEFF", csv], {
        type: "text/csv;charset=utf-8"
      })
    );

    const link = document.createElement("a");

    link.href = url;
    link.download = "mumbai-express-receivers.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="map-page">

      <header className="map-header">
        <div>
          <span className="map-eyebrow">
            ACCOUNTS / RECEIVERS
          </span>

          <h1>Receivers</h1>

          <p>
            Manage your shipment receiver directory.
          </p>
        </div>

        <button
          className="map-primary"
          onClick={exportCSV}
          disabled={loading || Boolean(error)}
        >
          <Download size={17} />
          Export Receivers
        </button>
      </header>

      <div className="map-stats">

        <div className="map-stat">
          <div className="map-stat-icon purple">
            <Users size={23} />
          </div>
          <span>Total Receivers</span>
          <strong>{receivers.length}</strong>
        </div>

        <div className="map-stat">
          <div className="map-stat-icon blue">
            <Package size={23} />
          </div>
          <span>Total Shipments</span>
          <strong>{totalShipments}</strong>
        </div>

        <div className="map-stat">
          <div className="map-stat-icon green">
            <MapPin size={23} />
          </div>
          <span>Delivery Cities</span>
          <strong>{cities}</strong>
        </div>

        <div className="map-stat">
          <div className="map-stat-icon orange">
            <MapPin size={23} />
          </div>
          <span>Delivery States</span>
          <strong>{states}</strong>
        </div>

      </div>

      {error && (
        <div className="map-error" role="alert">
          {error}
        </div>
      )}

      <section className="map-card">

        <div className="map-toolbar">
          <div>
            <h2>Receiver Directory</h2>
            <p>{filtered.length} receivers found</p>
          </div>

          <div className="map-tools">
            <label className="map-search">
              <Search size={18} />

              <input
                aria-label="Search receivers"
                placeholder="Search receiver, phone, city..."
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
              />
            </label>

            <button
              className="map-outline"
              onClick={load}
              disabled={loading}
            >
              <RefreshCw size={17} />
              Refresh
            </button>
          </div>
        </div>

        <div className="map-table-wrap">
          <table className="map-table">
            <thead>
              <tr>
                <th>Receiver Name</th>
                <th>Mobile Number</th>
                <th>Address</th>
                <th>City</th>
                <th>State</th>
                <th>Pincode</th>
                <th>Shipments</th>
              </tr>
            </thead>

            <tbody>
              {!loading && !error &&
                filtered.map((receiver) => (
                  <tr key={receiver.id}>
                    <td>
                      <div className="map-person">
                        <div className="map-avatar">
                          {receiver.name
                            .charAt(0)
                            .toUpperCase()}
                        </div>

                        <strong>
                          {receiver.name}
                        </strong>
                      </div>
                    </td>

                    <td>
                      <span className="map-inline">
                        <Phone size={14} />
                        {receiver.phone || "—"}
                      </span>
                    </td>

                    <td>{receiver.address || "—"}</td>
                    <td>{receiver.city || "—"}</td>
                    <td>{receiver.state || "—"}</td>
                    <td>{receiver.pincode || "—"}</td>

                    <td>
                      <span className="map-pill">
                        {receiver.shipments}
                      </span>
                    </td>
                  </tr>
                ))}

              {(loading || error ||
                filtered.length === 0) && (
                <tr>
                  <td
                    colSpan={7}
                    className="map-empty"
                  >
                    <Users size={36} />

                    <p>
                      {loading
                        ? "Loading receivers..."
                        : error
                        ? "Unable to load receiver data."
                        : "No receivers found"}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

      </section>
    </div>
  );
}
