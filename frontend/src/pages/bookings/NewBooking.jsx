
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Package,
  Truck,
  FileText,
  CreditCard
} from "lucide-react";

import {
  createBookingAPI,
  fetchBookings
} from "../../services/bookingApi";

import "./newBooking.css";

const steps = [
  "Sender & Receiver",
  "Shipment",
  "Charges & Billing",
  "Notes & Handling"
];

const initial = {
  awb: "",
  bookingDate: new Date().toLocaleDateString("en-CA"),
  branch: "Main Branch",
  bookingType: "Domestic",
  customerType: "Walk-in / Cash",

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

  packageType: "Parcel",
  weight: "",
  length: "",
  width: "",
  height: "",
  pieces: "1",
  declaredValue: "",
  serviceType: "Surface",

  paymentMode: "Prepaid",
  shippingCharge: "",
  codAmount: "",
  remarks: ""
};

function Field({ label, name, form, update, ...props }) {
  return (
    <label className="me-field">
      <span>{label}</span>
      <input
        name={name}
        value={form[name]}
        onChange={update}
        {...props}
      />
    </label>
  );
}

export default function NewBooking() {
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [recent, setRecent] = useState([]);
  const [loadingRecent, setLoadingRecent] = useState(true);
  const [recentError, setRecentError] = useState("");
  const [recentSearch, setRecentSearch] = useState("");

  useEffect(() => {
    let active = true;

    async function loadRecent() {
      try {
        const bookings = await fetchBookings();

        if (active) {
          setRecent(Array.isArray(bookings) ? bookings : []);
          setRecentError("");
        }
      } catch (error) {
        if (active) {
          setRecentError(
            error.message || "Could not load recent bookings."
          );
        }
      } finally {
        if (active) {
          setLoadingRecent(false);
        }
      }
    }

    loadRecent();

    return () => {
      active = false;
    };
  }, []);

  function update(e) {
    const { name, value } = e.target;

    setForm((old) => ({
      ...old,
      [name]: value
    }));
  }

  const [pinStatus, setPinStatus] = useState({
    sender: "",
    receiver: ""
  });

  useEffect(() => {
    const controllers = [];
    const timers = [];

    for (const person of ["sender", "receiver"]) {
      const pin = form[`${person}Pincode`];

      if (!/^[1-9]\d{5}$/.test(pin)) {
        setPinStatus(old => ({ ...old, [person]: "" }));
        continue;
      }

      const controller = new AbortController();
      controllers.push(controller);

      const timer = setTimeout(async () => {
        setPinStatus(old => ({
          ...old,
          [person]: "Looking up PIN..."
        }));

        try {
          const response = await fetch(
            `https://api.postalpincode.in/pincode/${pin}`,
            { signal: controller.signal }
          );

          if (!response.ok) {
            throw new Error("PIN lookup unavailable");
          }

          const data = await response.json();
          const result = data?.[0];

          if (
            result?.Status !== "Success" ||
            !result.PostOffice?.length
          ) {
            throw new Error("Invalid PIN code");
          }

          const office = result.PostOffice[0];
          const city = office.District || office.Block || office.Name;
          const state = office.State;

          if (!city || !state || controller.signal.aborted) return;

          setForm(old => {
            if (old[`${person}Pincode`] !== pin) return old;

            return {
              ...old,
              [`${person}City`]: city,
              [`${person}State`]: state
            };
          });

          setPinStatus(old => ({
            ...old,
            [person]: "Location found"
          }));
        } catch (error) {
          if (controller.signal.aborted) return;

          setPinStatus(old => ({
            ...old,
            [person]: error.message || "Lookup failed"
          }));
        }
      }, 450);

      timers.push(timer);
    }

    return () => {
      timers.forEach(clearTimeout);
      controllers.forEach(c => c.abort());
    };
  }, [form.senderPincode, form.receiverPincode]);

  const validPhone = (value) => /^\d{10}$/.test(value);
  const validPin = (value) => /^\d{6}$/.test(value);

  function validateStep() {
    if (step === 0) {
      const required = [
        "senderName",
        "senderPhone",
        "senderAddress",
        "senderCity",
        "senderState",
        "senderPincode",
        "receiverName",
        "receiverPhone",
        "receiverAddress",
        "receiverCity",
        "receiverState",
        "receiverPincode"
      ];

      if (
        required.some(
          (key) => !String(form[key] || "").trim()
        )
      ) {
        alert("Please complete all sender and receiver details.");
        return false;
      }

      if (
        !validPhone(form.senderPhone) ||
        !validPhone(form.receiverPhone)
      ) {
        alert("Enter valid 10-digit mobile numbers.");
        return false;
      }

      if (
        !validPin(form.senderPincode) ||
        !validPin(form.receiverPincode)
      ) {
        alert("Enter valid 6-digit pincodes.");
        return false;
      }
    }

    if (step === 1) {
      if (
        !Number.isFinite(Number(form.weight)) ||
        Number(form.weight) <= 0 ||
        !Number.isInteger(Number(form.pieces)) ||
        Number(form.pieces) < 1
      ) {
        alert("Enter valid parcel weight and pieces.");
        return false;
      }

      const optionalNumbers = [
        "length",
        "width",
        "height",
        "declaredValue"
      ];

      if (
        optionalNumbers.some(
          (key) =>
            form[key] !== "" &&
            (!Number.isFinite(Number(form[key])) ||
              Number(form[key]) < 0)
        )
      ) {
        alert("Enter valid shipment measurements and value.");
        return false;
      }
    }

    if (step === 2) {
      if (
        form.shippingCharge === "" ||
        !Number.isFinite(Number(form.shippingCharge)) ||
        Number(form.shippingCharge) < 0
      ) {
        alert("Enter a valid shipping charge.");
        return false;
      }

      if (
        form.paymentMode === "COD" &&
        (form.codAmount === "" ||
          !Number.isFinite(Number(form.codAmount)) ||
          Number(form.codAmount) < 0)
      ) {
        alert("Enter a valid COD amount.");
        return false;
      }
    }

    return true;
  }

  function next() {
    if (validateStep()) {
      setStep((current) => Math.min(current + 1, 3));
    }
  }

  async function save() {
    if (saving || !validateStep()) return;

    setSaving(true);

    try {
      const payload = {
        ...form,
        weight: Number(form.weight),
        pieces: Number(form.pieces),
        length: Number(form.length) || 0,
        width: Number(form.width) || 0,
        height: Number(form.height) || 0,
        declaredValue: Number(form.declaredValue) || 0,
        shippingCharge: Number(form.shippingCharge),
        codAmount:
          form.paymentMode === "COD"
            ? Number(form.codAmount)
            : 0
      };

      const booking = await createBookingAPI(payload);

      if (!booking?.awb) {
        throw new Error("Booking saved, but AWB was not returned.");
      }

      alert(
        `Booking created successfully!\nAWB: ${booking.awb}`
      );

      navigate("/bookings");
    } catch (error) {
      console.error("BOOKING SAVE ERROR:", error);

      alert(
        error.message || "Booking could not be saved."
      );
    } finally {
      setSaving(false);
    }
  }

  const filteredRecent = recent
    .filter((booking) => {
      const query = recentSearch.trim().toLowerCase();

      return [
        booking.bookingId,
        booking.awb,
        booking.senderName,
        booking.receiverName
      ].some((value) =>
        String(value || "").toLowerCase().includes(query)
      );
    })
    .slice(0, 6);

  return (
    <div className="me-booking-page">
      <div className="me-page-heading">
        <div>
          <h2>New Booking</h2>
          <p>Create and manage courier shipments</p>
        </div>

        <button
          type="button"
          className="me-outline-btn"
          onClick={() => navigate("/bookings")}
        >
          All Bookings
        </button>
      </div>

      <div className="me-welcome">
        <div>
          <strong>Create a New Shipment</strong>
          <p>
            Fill the four steps below â€” sender & receiver,
            shipment, charges, then notes.
          </p>
        </div>

        <Package size={32} />
      </div>

      <div className="me-steps">
        {steps.map((item, index) => (
          <button
            key={item}
            type="button"
            className={`me-step ${
              step === index ? "active" : ""
            } ${step > index ? "done" : ""}`}
            onClick={() => {
              if (index <= step) {
                setStep(index);
              }
            }}
          >
            <span className="me-step-circle">
              {step > index ? (
                <Check size={14} />
              ) : (
                index + 1
              )}
            </span>

            <span>{item}</span>
          </button>
        ))}
      </div>

      <div className="me-booking-layout">
        <main className="me-form-card">
          <div className="me-card-heading">
            <div>
              <small>STEP {step + 1}</small>
              <h3>{steps[step]}</h3>
            </div>

            {step === 0 && <Truck size={22} />}
            {step === 1 && <Package size={22} />}
            {step === 2 && <CreditCard size={22} />}
            {step === 3 && <FileText size={22} />}
          </div>

          {step === 0 && (
            <>
              <h4 className="me-subheading">
                Basic Details
              </h4>

              <div className="me-grid">
                <Field
                  label="AWB / Reference (Optional)"
                  name="awb"
                  form={form}
                  update={update}
                  placeholder="Auto-generated if empty"
                  disabled
                />

                <Field
                  label="Booking Date"
                  name="bookingDate"
                  type="date"
                  form={form}
                  update={update}
                />

                <label className="me-field">
                  <span>Branch</span>
                  <select
                    name="branch"
                    value={form.branch}
                    onChange={update}
                  >
                    <option>Main Branch</option>
                  </select>
                </label>

                <label className="me-field">
                  <span>Customer Type</span>
                  <select
                    name="customerType"
                    value={form.customerType}
                    onChange={update}
                  >
                    <option>Walk-in / Cash</option>
                    <option>Account</option>
                  </select>
                </label>
              </div>

              <div className="me-choice-row">
                {["Domestic", "International"].map((type) => (
                  <label key={type}>
                    <input
                      type="radio"
                      name="bookingType"
                      value={type}
                      checked={form.bookingType === type}
                      onChange={update}
                    />
                    {type}
                  </label>
                ))}
              </div>

              <div className="me-grid">
                {["sender", "receiver"].map((person) => (
                  <section
                    key={person}
                    className="me-person"
                  >
                    <h4>
                      {person === "sender"
                        ? "Sender / Consignor"
                        : "Receiver / Consignee"}
                    </h4>

                    {[
                      ["Name", "Name"],
                      ["Phone", "Mobile Number"],
                      ["Address", "Full Address"],
                      ["City", "City"],
                      ["State", "State"],
                      ["Pincode", "Pincode"]
                    ].map(([key, label]) => (
                      <Field
                        key={key}
                        label={label}
                        name={`${person}${key}`}
                        form={form}
                        update={update}
                        placeholder={`Enter ${label.toLowerCase()}`}
                        required
                      />
                    ))}
                  </section>
                ))}
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <h4 className="me-subheading">
                Shipment Details
              </h4>

              <div className="me-grid">
                <label className="me-field">
                  <span>Package Type</span>
                  <select
                    name="packageType"
                    value={form.packageType}
                    onChange={update}
                  >
                    <option>Parcel</option>
                    <option>Document</option>
                    <option>Box</option>
                    <option>Other</option>
                  </select>
                </label>

                <Field
                  label="Number of Pieces"
                  name="pieces"
                  type="number"
                  min="1"
                  step="1"
                  form={form}
                  update={update}
                />

                <Field
                  label="Actual Weight (kg)"
                  name="weight"
                  type="number"
                  min="0.001"
                  step="0.001"
                  form={form}
                  update={update}
                />

                <label className="me-field">
                  <span>Service Type</span>
                  <select
                    name="serviceType"
                    value={form.serviceType}
                    onChange={update}
                  >
                    <option>Surface</option>
                    <option>Express</option>
                    <option>Air</option>
                  </select>
                </label>

                {["length", "width", "height"].map((key) => (
                  <Field
                    key={key}
                    label={`${key.toUpperCase()} (cm)`}
                    name={key}
                    type="number"
                    min="0"
                    step="0.1"
                    form={form}
                    update={update}
                  />
                ))}

                <Field
                  label="Declared Value (â‚¹)"
                  name="declaredValue"
                  type="number"
                  min="0"
                  form={form}
                  update={update}
                />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h4 className="me-subheading">
                Charges & Billing
              </h4>

              <div className="me-grid">
                <label className="me-field">
                  <span>Payment Mode</span>
                  <select
                    name="paymentMode"
                    value={form.paymentMode}
                    onChange={update}
                  >
                    <option>Prepaid</option>
                    <option>COD</option>
                  </select>
                </label>

                <Field
                  label="Shipping Charge (â‚¹)"
                  name="shippingCharge"
                  type="number"
                  min="0"
                  step="0.01"
                  form={form}
                  update={update}
                />

                {form.paymentMode === "COD" && (
                  <Field
                    label="COD Collection (â‚¹)"
                    name="codAmount"
                    type="number"
                    min="0"
                    step="0.01"
                    form={form}
                    update={update}
                  />
                )}
              </div>

              <div className="me-total">
                <span>Shipping Fee Payable</span>
                <strong>
                  â‚¹
                  {(Number(form.shippingCharge) || 0)
                    .toLocaleString("en-IN")}
                </strong>
              </div>

              <p className="me-help">
                COD collection is separate from the
                shipping fee.
              </p>
            </>
          )}

          {step === 3 && (
            <>
              <h4 className="me-subheading">
                Notes & Handling
              </h4>

              <label className="me-field">
                <span>Special Instructions</span>
                <textarea
                  name="remarks"
                  rows={5}
                  value={form.remarks}
                  onChange={update}
                  placeholder="Delivery notes, handling instructions..."
                />
              </label>

              <div className="me-review">
                <h4>Booking Summary</h4>

                <p>Sender: {form.senderName}</p>
                <p>Receiver: {form.receiverName}</p>
                <p>
                  Route: {form.senderCity} â†’{" "}
                  {form.receiverCity}
                </p>
                <p>Weight: {form.weight} kg</p>
                <p>Shipping: â‚¹{form.shippingCharge}</p>
              </div>
            </>
          )}

          <div className="me-form-footer">
            <button
              type="button"
              className="me-outline-btn"
              disabled={step === 0 || saving}
              onClick={() =>
                setStep((current) => current - 1)
              }
            >
              <ArrowLeft size={16} />
              Previous
            </button>

            {step < 3 ? (
              <button
                type="button"
                className="me-primary-btn"
                onClick={next}
              >
                Next Step
                <ArrowRight size={16} />
              </button>
            ) : (
              <button
                type="button"
                className="me-primary-btn"
                onClick={save}
                disabled={saving}
              >
                <Check size={16} />
                {saving
                  ? "Saving..."
                  : "Create Booking"}
              </button>
            )}
          </div>
        </main>

        <aside className="me-recent-card">
          <div className="me-recent-title">
            <h3>Recent Bookings</h3>
            <span>{recent.length}</span>
          </div>

          <input
            className="me-recent-search"
            value={recentSearch}
            onChange={(e) =>
              setRecentSearch(e.target.value)
            }
            placeholder="Search bookings..."
          />

          <div className="me-recent-list">
            {loadingRecent && (
              <p className="me-help">
                Loading bookings...
              </p>
            )}

            {recentError && (
              <p className="me-help" role="alert">
                {recentError}
              </p>
            )}

            {!loadingRecent &&
              filteredRecent.map((booking) => (
                <div
                  className="me-recent-item"
                  key={booking.id}
                >
                  <div>
                    <strong>
                      {booking.awb ||
                        booking.bookingId}
                    </strong>

                    <small>
                      {booking.status}
                    </small>
                  </div>

                  <p>
                    {booking.senderCity || "â€”"} â†’{" "}
                    {booking.receiverCity || "â€”"}
                  </p>

                  <small>
                    {booking.createdAt
                      ? new Date(
                          booking.createdAt
                        ).toLocaleDateString("en-IN")
                      : ""}
                  </small>
                </div>
              ))}

            {!loadingRecent &&
              !recentError &&
              recent.length === 0 && (
                <p className="me-help">
                  No bookings yet. Your new bookings
                  will appear here.
                </p>
              )}

            {!loadingRecent &&
              !recentError &&
              recent.length > 0 &&
              filteredRecent.length === 0 && (
                <p className="me-help">
                  No matching bookings found.
                </p>
              )}
          </div>
        </aside>
      </div>
    </div>
  );
}

