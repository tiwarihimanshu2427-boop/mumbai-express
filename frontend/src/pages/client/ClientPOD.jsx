import { useEffect, useState } from "react";
import {
  FileCheck2,
  Eye,
  Download,
  ShieldCheck,
  RefreshCw
} from "lucide-react";

const API = (
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000"
).replace(/\/+$/, "");

function headers() {
  const token = sessionStorage.getItem("me_client_token");

  if (!token) {
    throw new Error("Please login again.");
  }

  return {
    Authorization: `Bearer ${token}`
  };
}

export default function ClientPOD({ awb }) {
  const [pods, setPods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null);
  const [refresh, setRefresh] = useState(0);

  const endpoint =
    `${API}/api/client/bookings/${encodeURIComponent(awb)}/pods`;

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError("");
      setPods([]);

      try {
        const response = await fetch(endpoint, {
          headers: headers(),
          signal: controller.signal,
          cache: "no-store"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || "Unable to load POD"
          );
        }

        if (!controller.signal.aborted) {
          setPods(Array.isArray(data.pods) ? data.pods : []);
        }

      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    load();

    return () => controller.abort();

  }, [endpoint, refresh]);

  async function openDocument(pod, download = false) {
    setBusy(pod.id);
    setError("");

    let popup = null;

    try {
      if (!download) {
        popup = window.open("", "_blank");

        if (!popup) {
          throw new Error("Please allow browser pop-ups.");
        }

        popup.opener = null;
        popup.document.body.textContent = "Loading document...";
      }

      const response = await fetch(
        `${endpoint}/${encodeURIComponent(pod.id)}/file` +
        (download ? "?download=1" : ""),
        {
          headers: headers(),
          cache: "no-store"
        }
      );

      if (!response.ok) {
        throw new Error("Unable to access POD document.");
      }

      const blob = await response.blob();

      if (![
        "image/jpeg",
        "image/png",
        "image/webp",
        "application/pdf"
      ].includes(blob.type)) {
        throw new Error("Unsupported document type.");
      }

      const url = URL.createObjectURL(blob);

      if (download) {
        const link = document.createElement("a");

        link.href = url;
        link.download = pod.fileName || "delivery-proof";

        document.body.appendChild(link);
        link.click();
        link.remove();

      } else {
        popup.location.replace(url);
      }

      setTimeout(() => URL.revokeObjectURL(url), 120000);

    } catch (err) {
      popup?.close();
      setError(err.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="client-pod-panel">

      <div className="client-pod-heading">
        <div>
          <h3>
            <FileCheck2 size={21} />
            Proof of Delivery
          </h3>
          <p>View your shipment delivery documents.</p>
        </div>

        <button
          type="button"
          onClick={() => setRefresh(v => v + 1)}
          disabled={loading}
          title="Refresh documents"
        >
          <RefreshCw size={17} />
        </button>
      </div>

      {error && (
        <p className="client-pod-error" role="alert">
          {error}
        </p>
      )}

      {loading && <p>Loading delivery documents...</p>}

      {!loading && !error && !pods.length && (
        <div className="client-pod-empty">
          <FileCheck2 size={34} />
          <strong>No POD available yet</strong>
          <p>
            Your delivery document will appear here
            after it is uploaded by Mumbai Express.
          </p>
        </div>
      )}

      {pods.map(pod => (
        <article className="client-pod-document" key={pod.id}>
          <div className="client-pod-info">
            <FileCheck2 size={25} />

            <div>
              <strong>{pod.fileName}</strong>
              <p>Received by: {pod.receiverName}</p>
              <small>
                Delivered: {
                  new Date(pod.deliveredAt)
                    .toLocaleString("en-IN")
                }
              </small>
            </div>
          </div>

          <div className="client-pod-actions">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => openDocument(pod)}
            >
              <Eye size={16} /> Preview
            </button>

            <button
              type="button"
              disabled={busy !== null}
              onClick={() => openDocument(pod, true)}
            >
              <Download size={16} /> Download
            </button>
          </div>
        </article>
      ))}

      <div className="client-pod-security">
        <ShieldCheck size={17} />
        Secure shipment documents
      </div>

    </section>
  );
}