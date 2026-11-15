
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
  RefreshCw
} from "lucide-react";

import { fetchBookings } from "../services/bookingApi";

import {
  fetchPODs,
  uploadPODAPI,
  deletePODAPI,
  getPODFileURL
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
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

export default function POD() {
  const [bookings, setBookings] = useState([]);
  const [pods, setPods] = useState([]);
  const [search, setSearch] = useState("");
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

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();

    return pods.filter((pod) =>
      [
        pod.awb,
        pod.receiverName,
        pod.fileName,
        pod.bookingId
      ].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(q)
      )
    );
  }, [pods, search]);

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

  function openFile(pod, download = false) {
    const url = getPODFileURL(
      pod.id,
      download
    );

    if (download) {
      const link = document.createElement("a");

      link.href = url;
      link.download = pod.fileName;

      document.body.appendChild(link);
      link.click();
      link.remove();

      return;
    }

    const opened = window.open(
      url,
      "_blank",
      "noopener,noreferrer"
    );

    if (!opened) {
      alert("Allow pop-ups to preview this file.");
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

      <div className="me-pod-stats">
        <div>
          <span>Total PODs</span>
          <strong>{pods.length}</strong>
        </div>

        <div>
          <span>Delivered Bookings</span>
          <strong>
            {deliveredBookings.length}
          </strong>
        </div>

        <div>
          <span>Pending POD Upload</span>
          <strong>{pendingPODCount}</strong>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: 14,
            marginBottom: 16,
            background: "#fff3f0",
            color: "#b42318",
            borderRadius: 10
          }}
        >
          {error}

          <button
            type="button"
            onClick={() => loadData(true)}
            style={{ marginLeft: 12 }}
          >
            Retry
          </button>
        </div>
      )}

      <div className="me-pod-layout">
        <form
          className="me-pod-card"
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
                  {" — "}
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
              JPG, PNG, WEBP or PDF • Maximum 5 MB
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
              disabled={refreshing}
              onClick={() => loadData(true)}
              style={{
                border: 0,
                background: "transparent",
                cursor: "pointer"
              }}
            >
              <RefreshCw size={17} />
            </button>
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

                    <td>
                      {pod.fileName}
                    </td>

                    <td>
                      <div className="me-pod-actions">
                        <button
                          type="button"
                          title="Preview"
                          onClick={() =>
                            openFile(pod)
                          }
                        >
                          <Eye size={16} />
                        </button>

                        <button
                          type="button"
                          title="Download"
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
                          disabled={
                            deletingId !== null
                          }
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

                        <p>
                          No POD records found
                        </p>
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
      </div>
    </div>
  );
}
