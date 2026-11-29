
import {
  useCallback,
  useEffect,
  useMemo,
  useState
} from "react";

import {
  UploadCloud,
  Search,
  FileCheck2,
  Download,
  Eye,
  Trash2,
  PackageCheck,
  RefreshCw,
  Truck,
  Clock3,
  ShieldCheck
} from "lucide-react";

import { fetchBookings } from "../services/bookingApi";

import {
  fetchPODs,
  uploadPODAPI,
  deletePODAPI,
  openSecurePOD
} from "../services/podApi";

import "./pod.css";

const emptyForm = {
  bookingId: "",
  receiverName: "",
  deliveredAt: "",
  remarks: ""
};

const MAX_SIZE = 5 * 1024 * 1024;

function formatDate(value) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

export default function POD() {
  const [bookings, setBookings] = useState([]);
  const [pods, setPods] = useState([]);
  const [search, setSearch] = useState("");
  const [courierFilter, setCourierFilter] = useState("");
  const [clientFilter, setClientFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [showPending, setShowPending] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");

  const loadData = useCallback(async (manual = false) => {
    if (manual) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const [bookingData, podData] = await Promise.all([
        fetchBookings(),
        fetchPODs()
      ]);

      setBookings(
        Array.isArray(bookingData) ? bookingData : []
      );

      setPods(
        Array.isArray(podData) ? podData : []
      );

      setError("");
    } catch (err) {
      console.error("LOAD POD DATA ERROR:", err);
      setError(
        err.message || "Unable to load POD data"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedBooking = bookings.find(
    (b) => String(b.id) === String(form.bookingId)
  );

  const deliveredBookings = useMemo(
    () =>
      bookings.filter(
        (b) => b.status === "Delivered"
      ),
    [bookings]
  );

  const bookingMap = useMemo(
    () => new Map(bookings.map(b => [String(b.id), b])),
    [bookings]
  );

  function courierName(b) {
    return String(
      b?.courierPartner ||
      b?.courier_partner ||
      "Unassigned"
    );
  }

  function clientName(b) {
    return String(
      b?.companyName ||
      b?.company_name ||
      (b?.clientId || b?.client_id
        ? `Client #${b.clientId || b.client_id}`
        : "Direct Booking")
    );
  }

  function localDate(value) {
    if (!value) return "";
    const d = new Date(value);
    if (!Number.isFinite(d.getTime())) return "";

    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0")
    ].join("-");
  }

  const courierOptions = [
    ...new Set(bookings.map(courierName))
  ].sort();

  const clientOptions = [
    ...new Set(bookings.map(clientName))
  ].sort();

  const filtered = pods.filter(pod => {
    const b = bookingMap.get(String(pod.bookingId));
    const q = search.trim().toLowerCase();
    const date = localDate(pod.deliveredAt);

    const matches = [
      pod.awb,
      pod.receiverName,
      pod.fileName,
      courierName(b),
      clientName(b)
    ].some(value =>
      String(value || "").toLowerCase().includes(q)
    );

    return matches &&
      (!courierFilter || courierName(b) === courierFilter) &&
      (!clientFilter || clientName(b) === clientFilter) &&
      (!fromDate || (date && date >= fromDate)) &&
      (!toDate || (date && date <= toDate));
  });

  const pendingBookings = deliveredBookings.filter(b =>
    !pods.some(p =>
      String(p.bookingId) === String(b.id)
    ) &&
    (!courierFilter || courierName(b) === courierFilter) &&
    (!clientFilter || clientName(b) === clientFilter)
  );

  function resetFilters() {
    setSearch("");
    setCourierFilter("");
    setClientFilter("");
    setFromDate("");
    setToDate("");
  }

  function exportCSV() {
    const escape = value => {
      let text = String(value ?? "");
      if (/^[\s]*[=+\-@]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };

    const rows = [
      [
        "AWB", "Courier", "Client", "Received By",
        "Delivered At", "Document", "Remarks"
      ],
      ...filtered.map(p => {
        const b = bookingMap.get(String(p.bookingId));

        return [
          p.awb,
          courierName(b),
          clientName(b),
          p.receiverName,
          formatDate(p.deliveredAt),
          p.fileName,
          p.remarks
        ];
      })
    ];

    const csv = rows.map(
      row => row.map(escape).join(",")
    ).join("\r\n");

    const url = URL.createObjectURL(
      new Blob(["\uFEFF", csv], {
        type: "text/csv;charset=utf-8"
      })
    );

    const a = document.createElement("a");
    a.href = url;
    a.download = "mumbai-express-pod-report.csv";

    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function printReceipt(pod) {
    const booking = bookingMap.get(String(pod.bookingId));

    const safe = value => String(value ?? "-")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

    const fields = [
      ["AWB Number", pod.awb],
      ["Courier", courierName(booking)],
      ["Client", clientName(booking)],
      ["Sender", booking?.senderName],
      ["Receiver", booking?.receiverName],
      ["Received By", pod.receiverName],
      ["Delivered At", formatDate(pod.deliveredAt)],
      ["Document", pod.fileName],
      ["Remarks", pod.remarks]
    ];

    const popup = window.open(
      "", "_blank", "width=850,height=900"
    );

    if (!popup) {
      alert("Allow pop-ups to print the receipt.");
      return;
    }

    popup.opener = null;

    popup.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>Mumbai Express Delivery Receipt</title>
        <style>
          *{box-sizing:border-box}
          body{font-family:Arial,sans-serif;color:#201630;padding:35px}
          .sheet{max-width:780px;margin:auto;border:1px solid #ddd;padding:30px}
          header{border-bottom:4px solid #7138ce;padding-bottom:22px}
          h1{color:#7138ce;margin:0;font-size:30px}
          h2{font-size:22px;margin-top:30px}
          small{color:#666}
          table{width:100%;border-collapse:collapse;margin:25px 0}
          td{padding:14px;border:1px solid #ddd;overflow-wrap:anywhere}
          td:first-child{width:34%;font-weight:bold;background:#f5f0ff}
          .sign{display:flex;justify-content:space-between;margin-top:65px}
          .note{margin-top:35px;font-size:12px;color:#555}
          button{background:#7138ce;color:white;border:0;padding:12px 20px;cursor:pointer}
          @media print{
            button{display:none}
            body{padding:0}
            .sheet{border:0}
          }
        </style>
      </head>
      <body>
        <div class="sheet">
          <header>
            <h1>MUMBAI EXPRESS</h1>
            <small>LOGISTICS MANAGEMENT</small>
          </header>
          <h2>Delivery Record Receipt</h2>
          <table>
            ${fields.map(([label,value]) =>
              `<tr><td>${safe(label)}</td><td>${safe(value)}</td></tr>`
            ).join("")}
          </table>
          <div class="sign">
            <span>_________________<br>Receiver Signature</span>
            <span>_________________<br>Authorized Signature</span>
          </div>
          <p class="note">
            System-generated delivery record.
            Refer to the original uploaded POD for actual delivery proof.
          </p>
          <button onclick="window.print()">Print / Save as PDF</button>
        </div>
      </body>
      </html>
    `);

    popup.document.close();
  }

  const pendingPODCount = deliveredBookings.filter(
    (booking) =>
      !pods.some(
        (pod) =>
          String(pod.bookingId) ===
          String(booking.id)
      )
  ).length;

  function selectBooking(id) {
    const booking = bookings.find(
      (b) => String(b.id) === String(id)
    );

    setForm({
      bookingId: id,
      receiverName: booking?.receiverName || "",
      deliveredAt: "",
      remarks: ""
    });
  }

  function update(e) {
    setForm((old) => ({
      ...old,
      [e.target.name]: e.target.value
    }));
  }

  function chooseFile(e) {
    const selected = e.target.files?.[0] || null;

    if (!selected) {
      setFile(null);
      return;
    }

    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf"
    ];

    if (!allowed.includes(selected.type)) {
      alert(
        "Only JPG, PNG, WEBP or PDF files are allowed."
      );

      e.target.value = "";
      setFile(null);
      return;
    }

    if (selected.size > MAX_SIZE) {
      alert("Maximum file size is 5 MB.");

      e.target.value = "";
      setFile(null);
      return;
    }

    setFile(selected);
  }

  async function handleSave(e) {
    e.preventDefault();

    if (saving) return;

    if (!selectedBooking) {
      alert("Select a booking first.");
      return;
    }

    if (selectedBooking.status !== "Delivered") {
      alert(
        "Mark this booking as Delivered before uploading POD."
      );
      return;
    }

    if (
      !file ||
      !form.receiverName.trim() ||
      !form.deliveredAt
    ) {
      alert(
        "Complete delivery details and select a POD file."
      );
      return;
    }

    if (new Date(form.deliveredAt).getTime() > Date.now()) {
      alert("Delivery time cannot be in the future.");
      return;
    }

    setSaving(true);

    try {
      const savedPOD = await uploadPODAPI(
        form,
        file
      );

      setPods((old) => [
        savedPOD,
        ...old
      ]);

      setForm(emptyForm);
      setFile(null);
      setError("");

      const input = document.getElementById(
        "pod-file-input"
      );

      if (input) input.value = "";

      alert("POD uploaded successfully.");
    } catch (err) {
      console.error("UPLOAD POD ERROR:", err);

      alert(
        err.message || "Unable to upload POD."
      );
    } finally {
      setSaving(false);
    }
  }

  async function openFile(pod, download = false) {
    try {
      await openSecurePOD(pod, download);
    } catch (error) {
      alert(error.message || "Unable to open POD");
    }
  }

  async function removePOD(pod) {
    if (
      !window.confirm(
        `Delete POD for ${pod.awb}?`
      )
    ) {
      return;
    }

    setDeletingId(pod.id);

    try {
      await deletePODAPI(pod.id);

      setPods((old) =>
        old.filter(
          (item) =>
            String(item.id) !== String(pod.id)
        )
      );

      setError("");
    } catch (err) {
      alert(
        err.message || "Unable to delete POD."
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="me-pod-page">
      {/* PAGE HEADING */}

      <div className="me-pod-heading">
        <div>
          <h2>Proof of Delivery (POD)</h2>
          <p>
            Manage delivery receipts and shipment documents
          </p>
        </div>

        <div className="me-pod-heading-icon">
          <PackageCheck size={24} />
        </div>
      </div>

      {/* KPI STATS */}

      <div className="me-pod-stats">
        <div>
          <span>Total PODs</span>
          <strong>{pods.length}</strong>
        </div>

        <div>
          <span>Delivered Bookings</span>
          <strong>{deliveredBookings.length}</strong>
        </div>

        <div>
          <span>Pending POD Upload</span>
          <strong>{pendingPODCount}</strong>
        </div>
      </div>

      {/* ERROR MESSAGE */}

      {error && (
        <div className="me-pod-error" role="alert">
          <span>{error}</span>

          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={refreshing}
          >
            Retry
          </button>
        </div>
      )}

      {/* MAIN TWO-COLUMN LAYOUT */}

      <div className="me-pod-layout">
        {/* LEFT: UPLOAD FORM */}

        <form
          className="me-pod-card me-pod-upload-card"
          onSubmit={handleSave}
        >
          <h3>
            <UploadCloud size={19} />
            Upload New POD
          </h3>

          <label>
            Select Delivered Booking *

            <select
              value={form.bookingId}
              onChange={(e) =>
                selectBooking(e.target.value)
              }
              required
            >
              <option value="">
                Select AWB / Booking
              </option>

              {deliveredBookings.map((b) => (
                <option
                  key={b.id}
                  value={b.id}
                >
                  {b.awb || b.bookingId}
                  {" - "}
                  {b.receiverName || "Receiver"}
                </option>
              ))}
            </select>
          </label>

          {deliveredBookings.length === 0 && (
            <p className="me-pod-note">
              No delivered bookings yet.
              Mark a booking as Delivered in
              All Bookings or Tracking first.
            </p>
          )}

          <label>
            Received By *

            <input
              name="receiverName"
              value={form.receiverName}
              onChange={update}
              placeholder="Name of person receiving parcel"
              required
              maxLength={150}
            />
          </label>

          <label>
            Delivery Date & Time *

            <input
              type="datetime-local"
              name="deliveredAt"
              value={form.deliveredAt}
              onChange={update}
              required
            />
          </label>

          <label>
            POD Document *

            <input
              id="pod-file-input"
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              onChange={chooseFile}
              required
            />

            <small>
              JPG, PNG, WEBP or PDF | Maximum 5 MB
            </small>
          </label>

          <label>
            Delivery Remarks

            <textarea
              name="remarks"
              value={form.remarks}
              onChange={update}
              rows={3}
              maxLength={5000}
              placeholder="Delivery notes (optional)"
            />
          </label>

          <button
            type="submit"
            className="me-pod-primary"
            disabled={
              saving ||
              loading ||
              !deliveredBookings.length
            }
          >
            <UploadCloud size={17} />

            {saving
              ? "Uploading..."
              : "Save POD"}
          </button>
        </form>

        {/* RIGHT: RECORDS + OVERVIEW */}

        <div className="me-pod-right-column">
          {/* POD RECORDS */}

          <div className="me-pod-card me-pod-list-card">
            <div className="me-pod-list-heading">
              <h3>
                <FileCheck2 size={19} />
                POD Records
              </h3>

              <span>
                {loading
                  ? "Loading..."
                  : `${filtered.length} records`}
              </span>
            </div>

            <div className="me-pod-search">
              <Search size={17} />

              <input
                placeholder="Search AWB, receiver or document..."
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
              />

              <button
                type="button"
                title="Refresh POD records"
                aria-label="Refresh POD records"
                disabled={refreshing}
                onClick={() => loadData(true)}
              >
                <RefreshCw size={17} />
              </button>
            </div>

            <div className="me-pod-advanced">

  <div className="me-pod-filter-grid">

    <label>
      Courier Partner
      <select
        value={courierFilter}
        onChange={e => setCourierFilter(e.target.value)}
      >
        <option value="">All Couriers</option>
        {courierOptions.map(name => (
          <option key={name} value={name}>{name}</option>
        ))}
      </select>
    </label>

    <label>
      Client
      <select
        value={clientFilter}
        onChange={e => setClientFilter(e.target.value)}
      >
        <option value="">All Clients</option>
        {clientOptions.map(name => (
          <option key={name} value={name}>{name}</option>
        ))}
      </select>
    </label>

    <label>
      From Delivery Date
      <input
        type="date"
        value={fromDate}
        max={toDate || undefined}
        onChange={e => setFromDate(e.target.value)}
      />
    </label>

    <label>
      To Delivery Date
      <input
        type="date"
        value={toDate}
        min={fromDate || undefined}
        onChange={e => setToDate(e.target.value)}
      />
    </label>

  </div>

  <div className="me-pod-toolbar">

    <button type="button" onClick={exportCSV}
      disabled={loading || !!error || !filtered.length}>
      <Download size={15} /> Export CSV
    </button>

    <button type="button" onClick={resetFilters}>
      <RefreshCw size={15} /> Reset
    </button>

    <button type="button"
      onClick={() => setShowPending(v => !v)}>
      <Clock3 size={15} />
      Pending POD ({pendingBookings.length})
    </button>

  </div>

  {showPending && (
    <div className="me-pod-pending-list">
      <h4>Shipments Awaiting POD</h4>
      <small>Courier and client filters applied. All dates.</small>

      {!pendingBookings.length && (
        <p>No pending POD uploads.</p>
      )}

      {pendingBookings.map(b => (
        <div className="me-pod-pending-row" key={b.id}>
          <div>
            <strong>{b.awb}</strong>
            <small>
              {b.receiverName} | {courierName(b)}
            </small>
          </div>

          <button type="button"
            onClick={() => {
              selectBooking(String(b.id));
              document.querySelector(".me-pod-upload-card")
                ?.scrollIntoView({behavior:"smooth"});
            }}>
            Upload POD
          </button>
        </div>
      ))}
    </div>
  )}

</div>

<div className="me-pod-table-wrap">
              <table className="me-pod-table">
                <thead>
                  <tr>
                    <th>AWB</th>
                    <th>Received By</th>
                    <th>Delivered At</th>
                    <th>Document</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filtered.map((pod) => (
                    <tr key={pod.id}>
                      <td>
                        <strong>{pod.awb}</strong>
                      </td>

                      <td>{pod.receiverName}</td>

                      <td>
                        {formatDate(pod.deliveredAt)}
                      </td>

                      <td>{pod.fileName}</td>

                      <td>
                        <div className="me-pod-actions">

  <button
    type="button"
    title="Print Delivery Receipt"
    aria-label={`Print receipt ${pod.awb}`}
    onClick={() => printReceipt(pod)}
  >
    <FileCheck2 size={16} />
  </button>
                          <button
                            type="button"
                            title="Preview"
                            aria-label={`Preview POD ${pod.awb}`}
                            onClick={() =>
                              openFile(pod)
                            }
                          >
                            <Eye size={16} />
                          </button>

                          <button
                            type="button"
                            title="Download"
                            aria-label={`Download POD ${pod.awb}`}
                            onClick={() =>
                              openFile(pod, true)
                            }
                          >
                            <Download size={16} />
                          </button>

                          <button
                            type="button"
                            className="danger"
                            title="Delete"
                            aria-label={`Delete POD ${pod.awb}`}
                            disabled={deletingId !== null}
                            onClick={() =>
                              removePOD(pod)
                            }
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {!loading &&
                    filtered.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="me-pod-empty"
                        >
                          <FileCheck2 size={34} />

                          <p>No POD records found</p>
                        </td>
                      </tr>
                    )}

                  {loading && (
                    <tr>
                      <td
                        colSpan={5}
                        className="me-pod-empty"
                      >
                        Loading POD records...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* DELIVERY OVERVIEW */}

          <div className="me-pod-overview">
            <div className="me-pod-overview-heading">
              <div>
                <span>DELIVERY INSIGHTS</span>
                <h3>Delivery Overview</h3>
                <p>
                  Live summary of shipment delivery documents
                </p>
              </div>

              <PackageCheck size={25} />
            </div>

            <div className="me-pod-overview-grid">
              <div>
                <Truck size={20} />
                <span>Delivered Shipments</span>
                <strong>
                  {deliveredBookings.length}
                </strong>
                <small>
                  Successfully delivered bookings
                </small>
              </div>

              <div>
                <FileCheck2 size={20} />
                <span>POD Documents</span>
                <strong>{pods.length}</strong>
                <small>
                  Uploaded delivery proofs
                </small>
              </div>

              <div>
                <Clock3 size={20} />
                <span>Awaiting POD</span>
                <strong>{pendingPODCount}</strong>
                <small>
                  Delivered bookings without proof
                </small>
              </div>
            </div>

            <div className="me-pod-overview-footer">
              <ShieldCheck size={18} />
              <span>
                POD documents help maintain delivery records
                and shipment verification.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
