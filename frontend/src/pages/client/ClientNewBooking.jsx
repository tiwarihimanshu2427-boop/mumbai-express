
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  Loader2,
  MapPin,
  Package,
  Plus,
  Send,
  ShieldCheck,
  Truck,
  UserRound
} from "lucide-react";

import "./clientNewBooking.css";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const initialForm = {
  senderName: "",
  senderPhone: "",
  senderAddress: "",
  senderCity: "",
  senderState: "",
  senderPincode: "",
  receiverName: "",
  receiverPhone: "",
  receiverAddress: "",
  receiverCity: "",
  receiverState: "",
  receiverPincode: "",
  weight: "",
  pieces: "1",
  remarks: ""
};

// India Post public PIN lookup service
async function lookupPincode(pin, signal) {
  const response = await fetch(
    `https://api.postalpincode.in/pincode/${pin}`,
    { signal }
  );

  if (!response.ok) {
    throw new Error("PIN lookup service unavailable.");
  }

  const data = await response.json();
  const result = data?.[0];

  if (
    result?.Status !== "Success" ||
    !Array.isArray(result.PostOffice) ||
    result.PostOffice.length === 0
  ) {
    throw new Error("PIN Code not found.");
  }

  const offices = result.PostOffice;

  // Prefer a delivery post office when available
  const office =
    offices.find(item => item.DeliveryStatus === "Delivery") ||
    offices[0];

  return {
    city:
      office.Block ||
      office.District ||
      office.Name ||
      "",
    district: office.District || "",
    state: office.State || ""
  };
}

export default function ClientNewBooking() {
  const navigate = useNavigate();

  const [form, setForm] = useState({ ...initialForm });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [createdBooking, setCreatedBooking] = useState(null);
  const [copied, setCopied] = useState(false);

  const [pinStatus, setPinStatus] = useState({
    sender: "idle",
    receiver: "idle"
  });

  const [pinMessages, setPinMessages] = useState({
    sender: "",
    receiver: ""
  });

  const pinCache = useRef(new Map());

  // =====================================
  // FORM UPDATE
  // =====================================

  function updateForm(event) {
    const { name, value } = event.target;

    if (name === "senderPincode" || name === "receiverPincode") {
      const pin = value.replace(/\D/g, "").slice(0, 6);
      const sender = name === "senderPincode";
      const prefix = sender ? "sender" : "receiver";
      const side = sender ? "sender" : "receiver";

      setForm(previous => ({
        ...previous,
        [name]: pin,
        [`${prefix}City`]: "",
        [`${prefix}State`]: ""
      }));

      setPinStatus(previous => ({
        ...previous,
        [side]: "idle"
      }));

      setPinMessages(previous => ({
        ...previous,
        [side]: ""
      }));
    } else {
      setForm(previous => ({
        ...previous,
        [name]: value
      }));
    }

    if (error) setError("");
  }

  // =====================================
  // PIN LOOKUP: SENDER
  // =====================================

  useEffect(() => {
    const pin = form.senderPincode;

    if (!/^[1-9]\d{5}$/.test(pin)) return;

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setPinStatus(previous => ({
        ...previous,
        sender: "loading"
      }));

      try {
        let location = pinCache.current.get(pin);

        if (!location) {
          location = await lookupPincode(
            pin,
            controller.signal
          );

          pinCache.current.set(pin, location);
        }

        if (controller.signal.aborted) return;

        setForm(previous => {
          if (previous.senderPincode !== pin) return previous;

          return {
            ...previous,
            senderCity: location.city,
            senderState: location.state
          };
        });

        setPinStatus(previous => ({
          ...previous,
          sender: "success"
        }));

        setPinMessages(previous => ({
          ...previous,
          sender: "City and State auto-filled successfully."
        }));
      } catch (err) {
        if (controller.signal.aborted) return;

        setPinStatus(previous => ({
          ...previous,
          sender: "error"
        }));

        setPinMessages(previous => ({
          ...previous,
          sender:
            err.message ||
            "Unable to find PIN Code. Enter details manually."
        }));
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [form.senderPincode]);

  // =====================================
  // PIN LOOKUP: RECEIVER
  // =====================================

  useEffect(() => {
    const pin = form.receiverPincode;

    if (!/^[1-9]\d{5}$/.test(pin)) return;

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setPinStatus(previous => ({
        ...previous,
        receiver: "loading"
      }));

      try {
        let location = pinCache.current.get(pin);

        if (!location) {
          location = await lookupPincode(
            pin,
            controller.signal
          );

          pinCache.current.set(pin, location);
        }

        if (controller.signal.aborted) return;

        setForm(previous => {
          if (previous.receiverPincode !== pin) return previous;

          return {
            ...previous,
            receiverCity: location.city,
            receiverState: location.state
          };
        });

        setPinStatus(previous => ({
          ...previous,
          receiver: "success"
        }));

        setPinMessages(previous => ({
          ...previous,
          receiver: "City and State auto-filled successfully."
        }));
      } catch (err) {
        if (controller.signal.aborted) return;

        setPinStatus(previous => ({
          ...previous,
          receiver: "error"
        }));

        setPinMessages(previous => ({
          ...previous,
          receiver:
            err.message ||
            "Unable to find PIN Code. Enter details manually."
        }));
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [form.receiverPincode]);

  // =====================================
  // FORM VALIDATION
  // =====================================

  function validate() {
    const required = [
      "senderName",
      "senderAddress",
      "receiverName",
      "receiverAddress",
      "receiverCity",
      "receiverPincode"
    ];

    if (
      required.some(
        key => !String(form[key]).trim()
      )
    ) {
      return "Please fill all required fields.";
    }

    const phonePattern = /^\+?[0-9]{10,15}$/;

    if (
      form.senderPhone.trim() &&
      !phonePattern.test(form.senderPhone.trim())
    ) {
      return "Enter a valid sender phone number.";
    }

    if (
      form.receiverPhone.trim() &&
      !phonePattern.test(form.receiverPhone.trim())
    ) {
      return "Enter a valid receiver phone number.";
    }

    if (
      form.senderPincode.trim() &&
      !/^[1-9]\d{5}$/.test(form.senderPincode.trim())
    ) {
      return "Sender PIN Code must contain 6 valid digits.";
    }

    if (
      !/^[1-9]\d{5}$/.test(form.receiverPincode.trim())
    ) {
      return "Receiver PIN Code must contain 6 valid digits.";
    }

    if (
      pinStatus.receiver === "loading" ||
      pinStatus.sender === "loading"
    ) {
      return "Please wait for PIN Code lookup to finish.";
    }

    if (
      form.weight.trim() === "" ||
      !Number.isFinite(Number(form.weight)) ||
      Number(form.weight) <= 0
    ) {
      return "Enter a valid package weight.";
    }

    if (
      !Number.isInteger(Number(form.pieces)) ||
      Number(form.pieces) < 1
    ) {
      return "Enter a valid number of pieces.";
    }

    return "";
  }

  // =====================================
  // CREATE BOOKING
  // =====================================

  async function submitBooking(event) {
    event.preventDefault();

    if (loading) return;

    const validationError = validate();

    if (validationError) {
      setError(validationError);
      return;
    }

    const token = sessionStorage.getItem(
      "me_client_token"
    );

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    setLoading(true);
    setError("");

    try {
      const payload = {
        ...Object.fromEntries(
          Object.entries(form).map(([key, value]) => [
            key,
            typeof value === "string"
              ? value.trim()
              : value
          ])
        ),
        weight: Number(form.weight),
        pieces: Number(form.pieces)
      };

      const response = await fetch(
        `${API}/api/client/bookings`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        }
      );

      const data = await response.json();

      if (
        response.status === 401 ||
        response.status === 403
      ) {
        sessionStorage.removeItem(
          "me_client_token"
        );

        sessionStorage.removeItem(
          "me_client_user"
        );

        navigate("/login", { replace: true });
        return;
      }

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to create booking."
        );
      }

      const booking = data.booking || data.data;

      if (!booking?.awb) {
        throw new Error(
          "Booking response did not include an AWB. Check My Shipments before trying again."
        );
      }

      setCreatedBooking(booking);

      window.dispatchEvent(
        new Event("me-notifications-refresh")
      );
    } catch (err) {
      setError(
        err instanceof TypeError
          ? "Unable to connect to backend server."
          : err.message || "Booking request failed."
      );
    } finally {
      setLoading(false);
    }
  }

  // =====================================
  // COPY AWB
  // =====================================

  async function copyAWB() {
    if (!createdBooking?.awb) return;

    try {
      await navigator.clipboard.writeText(
        String(createdBooking.awb)
      );

      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  // =====================================
  // RESET BOOKING
  // =====================================

  function createAnotherBooking() {
    setForm({ ...initialForm });
    setCreatedBooking(null);
    setError("");
    setCopied(false);

    setPinStatus({
      sender: "idle",
      receiver: "idle"
    });

    setPinMessages({
      sender: "",
      receiver: ""
    });
  }

  // =====================================
  // SUCCESS SCREEN
  // =====================================

  if (createdBooking) {
    return (
      <div className="cnb-page">
        <div className="cnb-success">
          <div className="cnb-success-icon">
            <CheckCircle2 size={38} />
          </div>

          <h1>Booking Created Successfully!</h1>

          <p>
            Your courier shipment request has been
            submitted to Mumbai Express.
          </p>

          <div className="cnb-awb-box">
            <span>Your AWB Number</span>

            <strong>{createdBooking.awb}</strong>

            <button
              type="button"
              onClick={copyAWB}
              className="cnb-secondary-button"
              style={{ marginTop: 12 }}
            >
              <Copy size={16} />
              {copied ? "Copied!" : "Copy AWB"}
            </button>
          </div>

          <p className="cnb-note">
            Shipping charges and booking confirmation
            will be handled by the Mumbai Express team.
          </p>

          <div className="cnb-success-actions">
            <Link
              to="/client/shipments"
              className="cnb-primary-button"
            >
              <Package size={18} />
              View My Shipments
            </Link>

            <button
              type="button"
              className="cnb-secondary-button"
              onClick={createAnotherBooking}
            >
              <Plus size={18} />
              New Booking
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =====================================
  // BOOKING FORM
  // =====================================

  return (
    <div className="cnb-page">
      <div className="cnb-header">
        <div>
          <Link
            to="/client/dashboard"
            className="cnb-back"
          >
            <ArrowLeft size={16} />
            Dashboard
          </Link>

          <div className="cnb-heading">
            <div className="cnb-heading-icon">
              <Truck size={25} />
            </div>

            <div>
              <h1>Create Booking</h1>
              <p>
                Create a new Mumbai Express courier
                shipment request.
              </p>
            </div>
          </div>
        </div>

        <Link
          to="/client/shipments"
          className="cnb-view-link"
        >
          My Shipments
          <ArrowRight size={17} />
        </Link>
      </div>

      <form onSubmit={submitBooking}>

        {/* SENDER DETAILS */}
        <section className="cnb-card">
          <div className="cnb-card-header">
            <div className="cnb-card-icon">
              <UserRound size={20} />
            </div>

            <div>
              <h2>Sender Details</h2>
              <p>
                Enter the shipment pickup information.
              </p>
            </div>
          </div>

          <div className="cnb-form-grid">
            <label>
              Sender Name *
              <input
                name="senderName"
                value={form.senderName}
                onChange={updateForm}
                placeholder="Sender full name"
                required
              />
            </label>

            <label>
              Sender Phone
              <input
                name="senderPhone"
                type="tel"
                value={form.senderPhone}
                onChange={updateForm}
                placeholder="10-digit mobile number"
              />
            </label>

            <label className="cnb-full">
              Pickup Address *
              <textarea
                name="senderAddress"
                value={form.senderAddress}
                onChange={updateForm}
                placeholder="House number, street, landmark..."
                rows={3}
                required
              />
            </label>

            <label>
              Pickup City
              <input
                name="senderCity"
                value={form.senderCity}
                onChange={updateForm}
                placeholder="Auto-filled from PIN Code"
              />
            </label>

            <label>
              Pickup State
              <input
                name="senderState"
                value={form.senderState}
                onChange={updateForm}
                placeholder="Auto-filled from PIN Code"
              />
            </label>

            <label>
              Pickup PIN Code
              <input
                name="senderPincode"
                value={form.senderPincode}
                onChange={updateForm}
                placeholder="6-digit PIN code"
                inputMode="numeric"
                maxLength={6}
              />

              {pinStatus.sender === "loading" && (
                <small style={{ color: "#6366f1" }}>
                  Looking up PIN Code...
                </small>
              )}

              {pinStatus.sender === "success" && (
                <small style={{ color: "#16a34a" }}>
                  {pinMessages.sender}
                </small>
              )}

              {pinStatus.sender === "error" && (
                <small style={{ color: "#dc2626" }}>
                  {pinMessages.sender} You can enter City and State manually.
                </small>
              )}
            </label>
          </div>
        </section>

        {/* RECEIVER DETAILS */}
        <section className="cnb-card">
          <div className="cnb-card-header">
            <div className="cnb-card-icon">
              <MapPin size={20} />
            </div>

            <div>
              <h2>Receiver Details</h2>
              <p>
                Enter the shipment delivery information.
              </p>
            </div>
          </div>

          <div className="cnb-form-grid">
            <label>
              Receiver Name *
              <input
                name="receiverName"
                value={form.receiverName}
                onChange={updateForm}
                placeholder="Receiver full name"
                required
              />
            </label>

            <label>
              Receiver Phone
              <input
                name="receiverPhone"
                type="tel"
                value={form.receiverPhone}
                onChange={updateForm}
                placeholder="Receiver mobile number"
              />
            </label>

            <label className="cnb-full">
              Delivery Address *
              <textarea
                name="receiverAddress"
                value={form.receiverAddress}
                onChange={updateForm}
                placeholder="Full delivery address..."
                rows={3}
                required
              />
            </label>

            <label>
              Destination City *
              <input
                name="receiverCity"
                value={form.receiverCity}
                onChange={updateForm}
                placeholder="Auto-filled from PIN Code"
                required
              />
            </label>

            <label>
              Destination State
              <input
                name="receiverState"
                value={form.receiverState}
                onChange={updateForm}
                placeholder="Auto-filled from PIN Code"
              />
            </label>

            <label>
              Destination PIN Code *
              <input
                name="receiverPincode"
                value={form.receiverPincode}
                onChange={updateForm}
                placeholder="6-digit PIN code"
                inputMode="numeric"
                maxLength={6}
                required
              />

              {pinStatus.receiver === "loading" && (
                <small style={{ color: "#6366f1" }}>
                  Looking up PIN Code...
                </small>
              )}

              {pinStatus.receiver === "success" && (
                <small style={{ color: "#16a34a" }}>
                  {pinMessages.receiver}
                </small>
              )}

              {pinStatus.receiver === "error" && (
                <small style={{ color: "#dc2626" }}>
                  {pinMessages.receiver} You can enter City and State manually.
                </small>
              )}
            </label>
          </div>
        </section>

        {/* PACKAGE DETAILS */}
        <section className="cnb-card">
          <div className="cnb-card-header">
            <div className="cnb-card-icon">
              <Package size={20} />
            </div>

            <div>
              <h2>Package Details</h2>
              <p>
                Provide package weight and quantity.
              </p>
            </div>
          </div>

          <div className="cnb-form-grid">
            <label>
              Weight (kg) *
              <input
                type="number"
                name="weight"
                value={form.weight}
                onChange={updateForm}
                min="0.001"
                step="0.001"
                placeholder="0.5"
                required
              />
            </label>

            <label>
              Number of Pieces *
              <input
                type="number"
                name="pieces"
                value={form.pieces}
                onChange={updateForm}
                min="1"
                step="1"
                required
              />
            </label>

            <label className="cnb-full">
              Additional Remarks
              <textarea
                name="remarks"
                value={form.remarks}
                onChange={updateForm}
                rows={3}
                placeholder="Special delivery instructions..."
              />
            </label>
          </div>
        </section>

        {/* SUBMIT */}
        <div className="cnb-footer">
          <div>
            <strong>
              Ready to create your shipment?
            </strong>

            <p>
              Shipping charges will be confirmed separately.
            </p>
          </div>

          <button
            type="submit"
            className="cnb-primary-button"
            disabled={
              loading ||
              pinStatus.sender === "loading" ||
              pinStatus.receiver === "loading"
            }
          >
            {loading ? (
              <>
                <Loader2
                  size={18}
                  className="cnb-spin"
                />
                Creating...
              </>
            ) : (
              <>
                <Send size={18} />
                Create Booking
              </>
            )}
          </button>
        </div>

        {error && (
          <div className="cnb-error" role="alert">
            {error}
          </div>
        )}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            color: "#64748b",
            fontSize: 12,
            marginTop: 16
          }}
        >
          <ShieldCheck size={16} />
          Your booking is submitted securely to Mumbai Express.
        </div>
      </form>
    </div>
  );
}
