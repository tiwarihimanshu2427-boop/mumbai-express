import { useEffect, useRef, useState } from "react";
import JsBarcode from "jsbarcode";
import { X, Printer, Truck, Copy } from "lucide-react";
import "./consignmentNote.css";

const show = value =>
  String(value ?? "").trim() || "—";

const money = value => {
  if (value == null || value === "") return "—";
  const n = Number(value);
  return Number.isFinite(n)
    ? n.toLocaleString("en-IN", {
        style: "currency",
        currency: "INR"
      })
    : "—";
};

function Address({ booking, person, title }) {
  return (
    <section className="mcn-address">
      <h4>{title}</h4>
      <strong>{show(booking[person + "Name"])}</strong>
      <p>{show(booking[person + "Address"])}</p>
      <p>
        {[
          booking[person + "City"],
          booking[person + "State"],
          booking[person + "Pincode"]
        ].filter(Boolean).join(", ") || "—"}
      </p>
      <p>Phone: {show(booking[person + "Phone"])}</p>
    </section>
  );
}

export default function ConsignmentNote({
  booking: b,
  onClose
}) {
  const barcode = useRef(null);
  const [barcodeError, setBarcodeError] = useState(false);
  const [notice, setNotice] = useState("");

  const awb = String(b.awb || b.bookingId || "");
  const date = b.bookingDate || b.createdAt;
  const amount = b.shippingCharge ?? b.amount;

  useEffect(() => {
    try {
      if (!awb) throw new Error("Missing AWB");

      JsBarcode(barcode.current, awb, {
        format: "CODE128",
        width: 1.5,
        height: 42,
        displayValue: true,
        fontSize: 12,
        margin: 10
      });

      setBarcodeError(false);
    } catch {
      setBarcodeError(true);
    }
  }, [awb]);

  useEffect(() => {
    function keydown(event) {
      if (event.key === "Escape") onClose();
    }

    document.body.classList.add("mcn-printing");
    window.addEventListener("keydown", keydown);

    return () => {
      document.body.classList.remove("mcn-printing");
      window.removeEventListener("keydown", keydown);
    };
  }, [onClose]);

  async function copyAWB() {
    try {
      await navigator.clipboard.writeText(awb);
      setNotice("AWB copied successfully.");
    } catch {
      setNotice("Unable to copy AWB.");
    }
  }

  return (
    <div className="mcn-overlay">
      <section
        className="mcn-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Print Consignment Note"
      >
        <header className="mcn-toolbar">
          <div>
            <h2>Print Consignment Note</h2>
            <p>Shipment reference: {show(awb)}</p>
          </div>

          <button onClick={onClose} aria-label="Close">
            <X size={21} />
          </button>
        </header>

        <div className="mcn-workspace">
          <article className="mcn-paper">
            <header className="mcn-brand">
              <div className="mcn-logo">
                <Truck size={32} />
              </div>

              <div>
                <h1>MUMBAI EXPRESS</h1>
                <p>COURIER & LOGISTICS SERVICES</p>
              </div>
            </header>

            <h2 className="mcn-title">
              CONSIGNMENT NOTE
            </h2>

            <div className="mcn-reference">
              <div>
                <small>AWB / DOCKET NUMBER</small>
                <h3>{show(awb)}</h3>
                <p>
                  Booking Date: {
                    date ? show(String(date).slice(0, 10)) : "—"
                  }
                </p>
                <p>Branch: {show(b.branch)}</p>
              </div>

              <div className="mcn-barcode">
                <svg
                  ref={barcode}
                  style={{ display: barcodeError ? "none" : "block" }}
                />
                {barcodeError && <p>Barcode unavailable</p>}
              </div>
            </div>

            <div className="mcn-address-grid">
              <Address
                booking={b}
                person="sender"
                title="CONSIGNOR (FROM)"
              />

              <Address
                booking={b}
                person="receiver"
                title="CONSIGNEE (TO)"
              />
            </div>

            <h4 className="mcn-section-title">
              SHIPMENT DETAILS
            </h4>

            <table className="mcn-table">
              <tbody>
                <tr>
                  <th>Package Type</th>
                  <td>{show(b.packageType)}</td>
                  <th>Box / Pieces</th>
                  <td>{show(b.pieces)}</td>
                </tr>

                <tr>
                  <th>Weight (kg)</th>
                  <td>{show(b.weight)}</td>
                  <th>Service Type</th>
                  <td>{show(b.serviceType)}</td>
                </tr>

                <tr>
                  <th>Courier</th>
                  <td>{show(b.courierPartner)}</td>
                  <th>Payment Mode</th>
                  <td>{show(b.paymentMode)}</td>
                </tr>

                <tr>
                  <th>Declared Value</th>
                  <td>{money(b.declaredValue)}</td>
                  <th>COD Amount</th>
                  <td>{money(b.codAmount)}</td>
                </tr>
              </tbody>
            </table>

            <h4 className="mcn-section-title">
              CHARGE DETAILS
            </h4>

            <table className="mcn-table mcn-charges">
              <tbody>
                <tr>
                  <td>Recorded Shipping Charge</td>
                  <td>{money(amount)}</td>
                </tr>
                <tr>
                  <td>Fuel Surcharge</td>
                  <td>{money(b.fuelCharge)}</td>
                </tr>
                <tr>
                  <td>Insurance Charge</td>
                  <td>{money(b.insuranceCharge)}</td>
                </tr>
                <tr>
                  <td>Other Charges</td>
                  <td>{money(b.otherCharge)}</td>
                </tr>
                <tr className="mcn-total">
                  <td>Total Recorded Charge</td>
                  <td>{money(amount)}</td>
                </tr>
              </tbody>
            </table>

            <div className="mcn-remarks">
              <strong>Account:</strong>{" "}
              {show(b.companyName || b.contactName)}
              <br />
              <strong>Client ID:</strong>{" "}
              {show(b.clientId)}
              <br />
              <strong>Remarks:</strong>{" "}
              {show(b.remarks)}
            </div>

            <div className="mcn-signatures">
              <span>Consignor Signature</span>
              <span>Authorized Signature</span>
            </div>

            <footer className="mcn-paper-footer">
              Thank you for choosing Mumbai Express
              <p>Shipment receipt / Not a tax invoice</p>
            </footer>
          </article>
        </div>

        <footer className="mcn-actions">
          <span role="status">{notice}</span>

          <button onClick={copyAWB} disabled={!awb}>
            <Copy size={16} /> Copy AWB
          </button>

          <button
            className="mcn-primary"
            onClick={() => window.print()}
          >
            <Printer size={17} /> Print Memo
          </button>

          <button onClick={onClose}>Close</button>
        </footer>
      </section>
    </div>
  );
}
