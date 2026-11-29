
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Package,
  Truck,
  CalendarDays,
  Search,
  FilterX,
  Download,
  RefreshCcw,
  Plus,
  Printer,
  Pencil,
  Trash2,
  X,
  Save,
  Boxes,
  Barcode,
  AlertCircle
} from "lucide-react";

import {
  fetchBookings,
  updateBookingAPI,
  updateBookingStatusAPI,
  deleteBookingAPI
} from "../../services/bookingApi";

import BookingLabel from "./BookingLabel";
import ConsignmentNote from "./ConsignmentNote";
import "./allBookings.css";

const STATUSES = ["Pending", "In Transit", "Delivered"];

const EDIT_FIELDS = [
  ["senderName", "Sender Name"],
  ["senderPhone", "Sender Phone"],
  ["senderAddress", "Sender Address"],
  ["senderCity", "Origin City"],
  ["receiverName", "Receiver Name"],
  ["receiverPhone", "Receiver Phone"],
  ["receiverAddress", "Receiver Address"],
  ["receiverCity", "Destination City"],
  ["receiverPincode", "Destination Pincode"],
  ["courierPartner", "Courier Partner"],
  ["weight", "Weight (kg)"],
  ["shippingCharge", "Shipping Charge (₹)"],
  ["remarks", "Remarks"]
];

function money(value) {
  return `₹${Number(value ?? 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2
  })}`;
}

function displayDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? String(value).slice(0, 10)
    : date.toLocaleDateString("en-IN");
}

function dateKey(value) {
  if (!value) return "";

  if (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return value;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value).slice(0, 10);
  }

  const local = new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  );

  return local.toISOString().slice(0, 10);
}

function isThirdParty(booking) {
  const type = String(booking.bookingType || "").toLowerCase();
  const partner = String(booking.courierPartner || "").trim();

  return type.includes("third") || Boolean(partner);
}

function exportCSV(rows) {
  const headers = [
    "AWB",
    "Date",
    "Client ID",
    "Company Name",
    "Contact Name",
    "Booking Source",
    "Sender",
    "Sender Phone",
    "Receiver",
    "Receiver Phone",
    "Origin",
    "Destination",
    "Carrier",
    "Type",
    "Weight",
    "Amount",
    "Status"
  ];

  const data = rows.map((b) => [
    b.awb,
    b.bookingDate || b.createdAt,
    b.clientId,
    b.companyName,
    b.contactName,
    b.bookingSource,
    b.senderName,
    b.senderPhone,
    b.receiverName,
    b.receiverPhone,
    b.senderCity,
    b.receiverCity,
    b.courierPartner,
    b.packageType || b.serviceType,
    b.weight,
    b.shippingCharge ?? b.amount,
    b.status
  ]);

  const cell = (value) => {
    let text = String(value ?? "");

    if (/^\s*[=+\-@]/.test(text)) {
      text = `'${text}`;
    }

    return `"${text.replace(/"/g, '""')}"`;
  };

  const csv =
    "\uFEFF" +
    [headers, ...data]
      .map((row) => row.map(cell).join(","))
      .join("\r\n");

  const url = URL.createObjectURL(
    new Blob([csv], {
      type: "text/csv;charset=utf-8"
    })
  );

  const link = document.createElement("a");
  link.href = url;
  link.download = "mumbai-express-bookings.csv";

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function AllBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [clientFilter, setClientFilter] = useState("All");
  const [carrier, setCarrier] = useState("All");
  const [status, setStatus] = useState("All");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [expanded, setExpanded] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [labelBooking, setLabelBooking] = useState(null);
  const [memoBooking, setMemoBooking] = useState(null);
  const [showInfoId, setShowInfoId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const data = await fetchBookings();

      setBookings(Array.isArray(data) ? data : []);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to fetch bookings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const clients = useMemo(() => {
    const map = new Map();

    bookings.forEach((b) => {
      if (b.clientId != null) {
        map.set(String(b.clientId), {
          id: String(b.clientId),
          name: b.companyName || b.contactName || `Client ${b.clientId}`
        });
      }
    });

    return Array.from(map.values()).sort(
      (a, b) => a.name.localeCompare(b.name)
    );
  }, [bookings]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();

    return bookings.filter((b) => {
      const searchable = [
        b.awb,
        b.bookingId,
        b.companyName,
        b.contactName,
        b.clientId,
        b.bookingSource,
        b.clientId,
    b.companyName,
    b.contactName,
    b.bookingSource,
    b.senderName,
        b.receiverName,
        b.senderPhone,
        b.receiverPhone,
        b.senderCity,
        b.receiverCity,
        b.courierPartner
      ].some((value) =>
        String(value ?? "").toLowerCase().includes(q)
      );

      const third = isThirdParty(b);

      const matchesCarrier =
        carrier === "All" ||
        (carrier === "Third Party" && third) ||
        (carrier === "Self" && !third);

      const day = dateKey(b.bookingDate || b.createdAt);

      return (
        searchable &&
        (
          clientFilter === "All" ||
          (clientFilter === "Unlinked"
            ? b.clientId == null
            : String(b.clientId) === clientFilter)
        ) &&
        matchesCarrier &&
        (status === "All" || b.status === status) &&
        (!fromDate || day >= fromDate) &&
        (!toDate || day <= toDate)
      );
    });
  }, [
    bookings,
    search,
    clientFilter,
    carrier,
    status,
    fromDate,
    toDate
  ]);

  const today = dateKey(new Date().toISOString());

  const stats = [
    {
      label: "Total Bookings",
      value: bookings.length,
      icon: Package
    },
    {
      label: "Self Carrier",
      value: bookings.filter((b) => !isThirdParty(b)).length,
      icon: Truck
    },
    {
      label: "Third Party Carrier",
      value: bookings.filter(isThirdParty).length,
      icon: Boxes
    },
    {
      label: "Booked Today",
      value: bookings.filter(
        (b) => dateKey(b.bookingDate || b.createdAt) === today
      ).length,
      icon: CalendarDays
    }
  ];

  async function changeStatus(booking, nextStatus) {
    if (nextStatus === booking.status) return;

    setBusyId(booking.id);

    try {
      const updated = await updateBookingStatusAPI(
        booking.id,
        nextStatus
      );

      if (updated) {
        setBookings((previous) =>
          previous.map((item) =>
            item.id === booking.id
              ? {
                  ...item,
                  ...updated,
                  companyName: updated.companyName ?? item.companyName,
                  contactName: updated.contactName ?? item.contactName
                }
              : item
          )
        );
      } else {
        await load();
      }

      setError("");
    } catch (err) {
      setError(err.message || "Failed to update status");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(booking) {
    const confirmed = window.confirm(
      `Delete booking ${booking.awb}? This cannot be undone.`
    );

    if (!confirmed) return;

    setBusyId(booking.id);

    try {
      await deleteBookingAPI(booking.id);

      setBookings((previous) =>
        previous.filter((item) => item.id !== booking.id)
      );

      if (expanded === booking.id) {
        setExpanded(null);
      }

      setError("");
    } catch (err) {
      setError(err.message || "Failed to delete booking");
    } finally {
      setBusyId(null);
    }
  }

  function openEdit(booking) {
    setEditing(booking);

    setForm(
      Object.fromEntries(
        EDIT_FIELDS.map(([key]) => [
          key,
          String(booking[key] ?? "")
        ])
      )
    );
  }

  async function saveEdit(event) {
    event.preventDefault();

    if (!editing || saving) return;

    setSaving(true);

    try {
      const updated = await updateBookingAPI(
        editing.id,
        form
      );

      if (!updated) {
        throw new Error("Booking update returned no data");
      }

      setBookings((previous) =>
        previous.map((booking) =>
          booking.id === editing.id
            ? {
                ...booking,
                ...updated,
                companyName: updated.companyName ?? booking.companyName,
                contactName: updated.contactName ?? booking.contactName
              }
            : booking
        )
      );

      setEditing(null);
      setError("");
    } catch (err) {
      setError(err.message || "Failed to save booking");
    } finally {
      setSaving(false);
    }
  }

  function resetFilters() {
    setSearch("");
    setClientFilter("All");
    setCarrier("All");
    setStatus("All");
    setFromDate("");
    setToDate("");
  }

  function openLabel(booking) {
    setLabelBooking(booking);
    setEditing(null);
  }

  if (labelBooking) {
    const currentBooking =
      bookings.find((b) => b.id === labelBooking.id) ||
      labelBooking;

    return (
      <BookingLabel
        booking={currentBooking}
        onBack={() => setLabelBooking(null)}
      />
    );
  }

  return (
    <div className="me-ab-page">
      <header className="me-ab-heading">
        <div>
          <span className="me-ab-eyebrow">
            OPERATIONS / SHIPMENTS
          </span>

          <h2>All Bookings</h2>

          <p>
            Manage, track and organize every shipment.
          </p>
        </div>

        <Link
          to="/bookings/new"
          className="me-ab-primary"
        >
          <Plus size={18} />
          New Booking
        </Link>
      </header>

      <section className="me-ab-hero">
        <div>
          <span>SHIPMENT CONTROL CENTER</span>

          <h3>
            Every booking. One powerful workspace.
          </h3>

          <p>
            Monitor courier movements, update statuses
            and manage deliveries.
          </p>
        </div>

        <Package size={42} />
      </section>

      <div className="me-ab-stats">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              className="me-ab-stat"
              key={stat.label}
            >
              <div className="me-ab-stat-top">
                <span>{stat.label}</span>
                <Icon size={22} />
              </div>

              <strong>{stat.value}</strong>
            </div>
          );
        })}
      </div>

      {error && (
        <div
          className="me-ab-error"
          role="alert"
        >
          <span>{error}</span>

          <button
            type="button"
            onClick={load}
          >
            Retry
          </button>
        </div>
      )}

      <section className="me-ab-card">
        <div className="me-ab-top-row">
          <div className="me-ab-carriers">
            {[
              ["All", "All Bookings"],
              ["Self", "Self Carrier"],
              ["Third Party", "Third Party Carrier"]
            ].map(([value, label]) => (
              <button
                type="button"
                key={value}
                className={
                  carrier === value ? "active" : ""
                }
                onClick={() => setCarrier(value)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="me-ab-actions">
            <button
              type="button"
              onClick={() => exportCSV(filtered)}
            >
              <Download size={16} />
              Export
            </button>

            <button
              type="button"
              onClick={load}
              disabled={loading}
            >
              <RefreshCcw size={16} />
              Refresh
            </button>
          </div>
        </div>

        <div className="me-ab-filters">
          <select
            className="me-ab-client-filter"
            value={clientFilter}
            onChange={(event) =>
              setClientFilter(event.target.value)
            }
            aria-label="Filter registered client"
          >
            <option value="All">All Clients</option>
            <option value="Unlinked">Not Linked</option>

            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name} (ID: {client.id})
              </option>
            ))}
          </select>
          <label className="me-ab-search">
            <Search size={17} />

            <input
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search AWB, client, sender, receiver..."
            />
          </label>

          <select
            value={status}
            onChange={(event) =>
              setStatus(event.target.value)
            }
            aria-label="Filter booking status"
          >
            <option value="All">
              All Status
            </option>

            {STATUSES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <label>
            From

            <input
              type="date"
              value={fromDate}
              onChange={(event) =>
                setFromDate(event.target.value)
              }
            />
          </label>

          <label>
            To

            <input
              type="date"
              min={fromDate || undefined}
              value={toDate}
              onChange={(event) =>
                setToDate(event.target.value)
              }
            />
          </label>

          <button
            type="button"
            onClick={resetFilters}
          >
            <FilterX size={16} />
            Clear
          </button>
        </div>

        <div className="me-ab-table-wrap">
          <table className="me-ab-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Date</th>
                <th>AWB #</th>
                <th>Booked By</th>
                <th>Sender</th>
                <th>Receiver</th>
                <th>Origin</th>
                <th>Destination</th>
                <th>Carrier</th>
                <th>Type</th>
                <th>Gross Amt</th>
              </tr>
            </thead>

            <tbody>
              {loading && (
                <tr>
                  <td
                    colSpan={11}
                    className="me-ab-empty"
                  >
                    Loading bookings...
                  </td>
                </tr>
              )}

              {!loading && filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={11}
                    className="me-ab-empty"
                  >
                    No bookings found
                  </td>
                </tr>
              )}

              {!loading &&
                filtered.map((booking) => (
                  <BookingRow
                    key={booking.id}
                    booking={booking}
                    expanded={expanded === booking.id}
                    showInfo={showInfoId === booking.id}
                    onToggle={() => {
                      setExpanded((previous) =>
                        previous === booking.id
                          ? null
                          : booking.id
                      );
                      setShowInfoId(null);
                    }}
                    onInfo={() =>
                      setShowInfoId((previous) =>
                        previous === booking.id
                          ? null
                          : booking.id
                      )
                    }
                    onEdit={() => openEdit(booking)}
                    onDelete={() => remove(booking)}
                    onPrint={() => openLabel(booking)}
                    onMemo={() => setMemoBooking(booking)}
                    onStatus={(value) =>
                      changeStatus(booking, value)
                    }
                    disabled={busyId !== null}
                  />
                ))}
            </tbody>
          </table>
        </div>

        <footer className="me-ab-footer">
          <span>
            Showing {filtered.length} bookings
          </span>

          <strong>
            Total Amount:{" "}
            {money(
              filtered.reduce(
                (sum, booking) =>
                  sum +
                  Number(
                    booking.shippingCharge ??
                    booking.amount ??
                    0
                  ),
                0
              )
            )}
          </strong>
        </footer>
      </section>

      {memoBooking && (
        <ConsignmentNote
          booking={memoBooking}
          onClose={() => setMemoBooking(null)}
        />
      )}

      {editing && (
        <div
          className="me-ab-overlay"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !saving
            ) {
              setEditing(null);
            }
          }}
        >
          <div
            className="me-ab-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Edit Booking"
          >
            <div className="me-ab-modal-head">
              <div>
                <h3>Edit Booking</h3>
                <p>{editing.awb}</p>
              </div>

              <button
                type="button"
                onClick={() => setEditing(null)}
                disabled={saving}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveEdit}>
              <div className="me-ab-form-grid">
                {EDIT_FIELDS.map(([key, label]) => {
                  const isNumber = [
                    "weight",
                    "shippingCharge"
                  ].includes(key);

                  return (
                    <label key={key}>
                      {label}

                      <input
                        type={isNumber ? "number" : "text"}
                        min={
                          key === "weight"
                            ? "0.001"
                            : key === "shippingCharge"
                              ? "0"
                              : undefined
                        }
                        step={
                          key === "weight"
                            ? "0.001"
                            : key === "shippingCharge"
                              ? "0.01"
                              : undefined
                        }
                        value={form[key] ?? ""}
                        onChange={(event) =>
                          setForm((previous) => ({
                            ...previous,
                            [key]: event.target.value
                          }))
                        }
                        required={[
                          "senderName",
                          "receiverName",
                          "receiverAddress",
                          "weight",
                          "shippingCharge"
                        ].includes(key)}
                      />
                    </label>
                  );
                })}
              </div>

              <div className="me-ab-modal-actions">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="me-ab-primary"
                  disabled={saving}
                >
                  <Save size={17} />
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function BookingRow({
  booking: b,
  expanded,
  showInfo,
  onToggle,
  onInfo,
  onEdit,
  onDelete,
  onPrint,
  onMemo,
  onStatus,
  disabled
}) {
  const amount = Number(
    b.shippingCharge ?? b.amount ?? 0
  );

  return (
    <>
      <tr
        className={`me-ab-booking-row ${
          expanded ? "is-expanded" : ""
        }`}
        onClick={onToggle}
        onKeyDown={(event) => {
          if (
            event.target === event.currentTarget &&
            (event.key === "Enter" || event.key === " ")
          ) {
            event.preventDefault();
            onToggle();
          }
        }}
        tabIndex={0}
        aria-expanded={expanded}
      >
        <td>
          <button
            type="button"
            className={`me-ab-expand ${
              expanded ? "active" : ""
            }`}
            onClick={(event) => {
              event.stopPropagation();
              onToggle();
            }}
            aria-label={
              expanded ? "Collapse booking" : "Expand booking"
            }
          >
            {expanded ? "−" : "+"}
          </button>
        </td>

        <td>
          {displayDate(b.bookingDate || b.createdAt)}
        </td>

        <td>
          <button
            type="button"
            className="me-ab-awb-link"
            onClick={(event) => {
              event.stopPropagation();
              onPrint();
            }}
            title="Open Print Labels"
          >
            {b.awb || b.bookingId}
          </button>

          <small>Ref: {b.id}</small>
        </td>

        <td className="me-ab-booked-by">
          <strong>
            {b.companyName || b.contactName ||
              (b.clientId != null
                ? `Client ${b.clientId}`
                : "Not Linked")}
          </strong>

          {b.companyName && b.contactName && (
            <small>{b.contactName}</small>
          )}

          {b.clientId != null && (
            <small>Client ID: {b.clientId}</small>
          )}

          <span
            className={`me-ab-source ${
              b.clientId == null ? "unknown" : ""
            }`}
          >
            {b.bookingSource ||
              (b.clientId != null
                ? "Client Portal"
                : "Unknown")}
          </span>
        </td>

<td>
          {b.senderName || "—"}
          <small>{b.senderPhone || ""}</small>
        </td>

        <td>
          {b.receiverName || "—"}
          <small>{b.receiverPhone || ""}</small>
        </td>

        <td>{b.senderCity || "—"}</td>

        <td>{b.receiverCity || "—"}</td>

        <td>
          {isThirdParty(b)
            ? b.courierPartner || "Third Party"
            : "Self"}
        </td>

        <td>
          {b.packageType || b.serviceType || "—"}
        </td>

        <td className="me-ab-amount">
          {money(amount)}
        </td>
      </tr>

      {expanded && (
        <tr className="me-ab-inline-action-row">
          <td colSpan={11}>
            <div className="me-ab-inline-actions">
              <div className="me-ab-inline-section">
                <span>Subtotal</span>
                <b>{money(amount)}</b>
              </div>

              <div className="me-ab-inline-section">
                <span>Status</span>

                <select
                  className="me-ab-inline-status"
                  value={b.status || "Pending"}
                  onChange={(event) =>
                    onStatus(event.target.value)
                  }
                  disabled={disabled}
                  aria-label={`Status for ${b.awb}`}
                >
                  {!STATUSES.includes(b.status) && b.status && (
                    <option value={b.status}>
                      {b.status}
                    </option>
                  )}

                  {STATUSES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div className="me-ab-inline-section me-ab-inline-tools">
                <span>Action</span>

                <div className="me-ab-icon-actions">
                  <button
                    type="button"
                    className="memo"
                    onClick={onMemo}
                    title="Print Consignment Note"
                    aria-label="Print Consignment Note"
                  >
                    <Printer size={16} />
                    <span>Memo</span>
                  </button>

                  <button
                    type="button"
                    className="print"
                    onClick={onPrint}
                    title="Print Shipping Label"
                    aria-label="Print Shipping Label"
                  >
                    <Printer size={16} />
                  </button>

                  <button
                    type="button"
                    className="barcode"
                    onClick={onPrint}
                    title="Open Barcode Label"
                    aria-label="Open Barcode Label"
                  >
                    <Barcode size={17} />
                  </button>

                  <button
                    type="button"
                    className="edit"
                    onClick={onEdit}
                    disabled={disabled}
                    title="Edit Booking"
                    aria-label="Edit Booking"
                  >
                    <Pencil size={16} />
                  </button>

                  <button
                    type="button"
                    className="alert"
                    onClick={onInfo}
                    title="Booking Information"
                    aria-label="Booking Information"
                  >
                    <AlertCircle size={16} />
                  </button>

                  <button
                    type="button"
                    className="delete"
                    onClick={onDelete}
                    disabled={disabled}
                    title="Delete Booking"
                    aria-label="Delete Booking"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>

            {showInfo && (
              <div className="me-ab-inline-info">
                <strong>Booking Information</strong>
                <span>Client: {b.companyName || b.contactName || "Not Linked"}</span>
                <span>Client ID: {b.clientId ?? "N/A"}</span>
                <span>Source: {b.bookingSource || "Unknown"}</span>
                <span>AWB: {b.awb}</span>
                <span>Weight: {b.weight ?? "—"} kg</span>
                <span>Pieces: {b.pieces || 1}</span>
                <span>Payment: {b.paymentMode || "—"}</span>
                <span>Remarks: {b.remarks || "—"}</span>
              </div>
            )}
          </td>
        </tr>
      )}
    </>
  );
}
