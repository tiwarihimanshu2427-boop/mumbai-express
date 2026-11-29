import { useState } from "react";
import {
  Package,
  Truck,
  CheckCircle2,
  Copy,
  Printer,
  RefreshCw,
  MapPin,
  Clock3
} from "lucide-react";

import "./trackingTools.css";

function formatDate(value) {
  if (!value) return "Not recorded";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Not recorded"
    : date.toLocaleString("en-IN");
}

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export default function TrackingTools({
  booking,
  events = [],
  onRefresh,
  busy = false,
  historyAvailable = false
}) {
  const [message, setMessage] = useState("");

  const awb = booking.awb || booking.bookingId || "";
  const status = booking.status || "Unknown";

  const origin =
    booking.senderCity ||
    booking.sender_city ||
    booking.origin ||
    "Not recorded";

  const destination =
    booking.receiverCity ||
    booking.receiver_city ||
    booking.destination_city ||
    booking.destination ||
    "Not recorded";

  const courier =
    booking.courierPartner ||
    booking.courier_partner ||
    "Not assigned";

  const service =
    booking.serviceType ||
    booking.service_type ||
    "Not recorded";

  const stages = [
    { name: "Pending", icon: Package },
    { name: "In Transit", icon: Truck },
    { name: "Delivered", icon: CheckCircle2 }
  ];

  const currentIndex = stages.findIndex(
    stage =>
      stage.name.toLowerCase() ===
      status.toLowerCase()
  );

  const history = [...events].reverse();
  const latest = history[0];

  async function copyAwb() {
    try {
      await navigator.clipboard.writeText(awb);
      setMessage("AWB copied successfully.");
    } catch {
      setMessage("Unable to copy. Please select the AWB manually.");
    }
  }

  function printTracking() {
    const popup = window.open(
      "",
      "_blank",
      "width=950,height=800"
    );

    if (!popup) {
      setMessage("Allow browser popups to print.");
      return;
    }

    popup.document.write(`
      <!doctype html>
      <html>
      <head>
        <title>Tracking - ${esc(awb)}</title>
        <style>
          body {
            font-family: Arial;
            padding: 28px;
            color: #222;
          }
          h1 { color: #542c88; }
          .details {
            padding: 18px;
            border: 1px solid #ccc;
            border-radius: 10px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
          }
          th, td {
            border: 1px solid #ccc;
            padding: 10px;
            text-align: left;
            overflow-wrap: anywhere;
          }
          th { background: #eee; }
          tr { break-inside: avoid; }
          @page { size: A4; margin: 12mm; }
        </style>
      </head>
      <body>
        <h1>MUMBAI EXPRESS</h1>
        <p>Logistics Management System</p>
        <h2>Shipment Tracking Report</h2>

        <div class="details">
          <p><b>AWB:</b> ${esc(awb)}</p>
          <p><b>Status:</b> ${esc(status)}</p>
          <p><b>Origin:</b> ${esc(origin)}</p>
          <p><b>Destination:</b> ${esc(destination)}</p>
          <p><b>Courier:</b> ${esc(courier)}</p>
          <p><b>Service:</b> ${esc(service)}</p>
          <p><b>Printed:</b> ${esc(formatDate(new Date()))}</p>
        </div>

        <h3>Tracking History</h3>

        ${
          historyAvailable && history.length
            ? `
              <table>
                <thead>
                  <tr>
                    <th>Date & Time</th>
                    <th>Status</th>
                    <th>Event</th>
                    <th>Location</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  ${history.map(event => `
                    <tr>
                      <td>${esc(formatDate(
                        event.createdAt || event.created_at
                      ))}</td>
                      <td>${esc(event.status)}</td>
                      <td>${esc(event.title)}</td>
                      <td>${esc(event.location || "Not recorded")}</td>
                      <td>${esc(event.description || "")}</td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            `
            : `<p>${
                historyAvailable
                  ? "No tracking events recorded."
                  : "Detailed event history is not available in this view."
              }</p>`
        }

        <p>Based on recorded Mumbai Express shipment data.</p>
        <p>This report is not proof of delivery.</p>
      </body>
      </html>
    `);

    popup.document.close();
    popup.focus();
    popup.print();
  }

  return (
    <section className="mxt-tools">

      <div className="mxt-heading">
        <div>
          <span>SHIPMENT OVERVIEW</span>
          <h3>Shipment Progress</h3>
        </div>

        <span className="mxt-current">
          {status}
        </span>
      </div>

      <div className="mxt-progress">
        {stages.map((stage, index) => {
          const Icon = stage.icon;

          return (
            <div
              key={stage.name}
              className={`mxt-stage ${
                index === currentIndex ? "current" : ""
              }`}
            >
              <div className="mxt-stage-icon">
                <Icon size={23} />
              </div>

              <strong>{stage.name}</strong>

              <small>
                {index === currentIndex
                  ? "Current status"
                  : "Status option"}
              </small>
            </div>
          );
        })}
      </div>

      <div className="mxt-route">
        <div>
          <span>Origin</span>
          <strong>{origin}</strong>
        </div>

        <div className="mxt-route-icon">
          <Truck size={27} />
        </div>

        <div>
          <span>Destination</span>
          <strong>{destination}</strong>
        </div>
      </div>

      <div className="mxt-info">
        <div>
          <span>Courier Partner</span>
          <strong>{courier}</strong>
        </div>

        <div>
          <span>Service Type</span>
          <strong>{service}</strong>
        </div>

        <div>
          <span>Tracking Number</span>
          <strong>{awb}</strong>
        </div>

        <div>
          <span>Recorded Events</span>
          <strong>
            {historyAvailable ? history.length : "Unavailable"}
          </strong>
        </div>
      </div>

      {historyAvailable && latest && (
        <div className="mxt-latest">
          <Clock3 size={22} />

          <div>
            <span>LATEST RECORDED EVENT</span>
            <h4>{latest.title || latest.status}</h4>

            <p>
              <MapPin size={14} />
              {latest.location || "Location not recorded"}
            </p>

            <small>
              {formatDate(
                latest.createdAt || latest.created_at
              )}
            </small>
          </div>
        </div>
      )}

      <div className="mxt-actions">

        <button
          type="button"
          onClick={copyAwb}
          disabled={!awb}
        >
          <Copy size={17} />
          Copy AWB
        </button>

        <button
          type="button"
          onClick={printTracking}
        >
          <Printer size={17} />
          Print / Save PDF
        </button>

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={busy}
          >
            <RefreshCw size={17} />
            {busy ? "Refreshing..." : "Refresh Tracking"}
          </button>
        )}

      </div>

      {message && (
        <p className="mxt-message" role="status">
          {message}
        </p>
      )}

      <p className="mxt-note">
        Progress shows the current recorded status.
        It does not represent live GPS location.
      </p>

    </section>
  );
}
