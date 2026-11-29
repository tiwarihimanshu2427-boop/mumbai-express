import {
  getCouriers,
  calculateCourierRate,
  isPincodeServiceable,
  COURIER_SERVICES
} from "../../utils/courierStorage";

import {
  getAdministration
} from "../../utils/administrationStorage";

// SMART_MASTER_INTEGRATION
function readMaster(key) {
  try {
    const rows = JSON.parse(localStorage.getItem(key) || "[]");

    return Array.isArray(rows)
      ? rows.filter(row => row.status !== "Inactive")
      : [];
  } catch {
    return [];
  }
}

function uniqueOptions(values) {
  return [...new Set(values.filter(Boolean))];
}

function findMasterPin(pin) {
  return readMaster("me_master_pincodes")
    .find(row => String(row.pincode) === String(pin));
}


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

import { getAdvancedRate } from "../../utils/advancedCourierRates";
import "./newBooking.css";

const RUPEE = "\u20B9";
const ARROW = "\u2192";
const DASH = "\u2014";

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

  courierPartner: "",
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

function Field({
  label,
  name,
  form,
  update,
  ...props
}) {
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
  const [branches, setBranches] = useState([]);
  const [couriers, setCouriers] = useState(getCouriers);
  const [masterVersion, setMasterVersion] = useState(0);
  const [branchError, setBranchError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadBranches() {
      try {
        const data = await getAdministration();

        if (active) {
          setBranches(
            (data.branches || []).filter(
              row => row.status === "Active"
            )
          );
          setBranchError("");
        }
      } catch (error) {
        if (active) {
          setBranchError(error.message);
        }
      }
    }

    function refreshMasters() {
      setCouriers(getCouriers());
      setMasterVersion(value => value + 1);
    }

    loadBranches();

    window.addEventListener("administrationUpdated", loadBranches);
    window.addEventListener("couriersUpdated", refreshMasters);
    window.addEventListener("storage", refreshMasters);
    window.addEventListener("focus", refreshMasters);

    return () => {
      active = false;

      window.removeEventListener("administrationUpdated", loadBranches);
      window.removeEventListener("couriersUpdated", refreshMasters);
      window.removeEventListener("storage", refreshMasters);
      window.removeEventListener("focus", refreshMasters);
    };
  }, []);

  const activeCouriers = couriers.filter(
    row => row.status === "Active"
  );

  const selectedCourier = activeCouriers.find(
    row => row.name === form.courierPartner
  );

  const branchOptions = uniqueOptions([
    form.branch,
    ...branches.map(row => row.name)
  ]);

  const packageOptions = uniqueOptions([
    "Parcel", "Document", "Box", "Other",
    ...readMaster("me_master_package_types")
      .map(row => row.name)
  ]);

  const serviceOptions = uniqueOptions([
    "Surface", "Express", "Air",
    ...COURIER_SERVICES
  ]);

  const paymentOptions = uniqueOptions([
    "Prepaid", "COD",
    ...readMaster("me_master_payment_modes")
      .map(row => row.type === "COD" ? "COD" : row.name)
  ]);

  const advancedEstimate = selectedCourier &&
    selectedCourier.serviceType === form.serviceType
    ? getAdvancedRate(
        selectedCourier,
        form.weight,
        form.receiverPincode
      )
    : null;

  const estimatedRate =
    advancedEstimate?.coverage === "Not Serviceable"
      ? null
      : advancedEstimate?.amount ?? null;

  const destinationPin = findMasterPin(
    form.receiverPincode
  );

  function applyCourierRate() {
    if (
      estimatedRate === null ||
      !Number.isFinite(estimatedRate) ||
      estimatedRate < 0
    ) {
      alert("Select a courier and enter valid weight.");
      return;
    }

    setForm(old => ({
      ...old,
      shippingCharge: String(estimatedRate)
    }));
  }


  const [recent, setRecent] = useState([]);
  const [loadingRecent, setLoadingRecent] = useState(true);
  const [recentError, setRecentError] = useState("");
  const [recentSearch, setRecentSearch] = useState("");

  const [pinStatus, setPinStatus] = useState({
    sender: "",
    receiver: ""
  });

  // LOAD RECENT BOOKINGS

  useEffect(() => {
    let active = true;

    async function loadRecent() {
      try {
        const bookings = await fetchBookings();

        if (active) {
          setRecent(
            Array.isArray(bookings) ? bookings : []
          );
          setRecentError("");
        }
      } catch (error) {
        if (active) {
          setRecentError(
            error.message ||
              "Could not load recent bookings."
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

  // UPDATE FORM

  function update(e) {
    const { name, value } = e.target;

    setForm((old) => ({
      ...old,
      [name]: value
    }));
  }

  // PINCODE AUTO LOOKUP

  useEffect(() => {
    const controllers = [];
    const timers = [];

    for (const person of ["sender", "receiver"]) {
      const pin = form[`${person}Pincode`];

      if (!/^[1-9]\d{5}$/.test(pin)) {
        setPinStatus((old) => ({
          ...old,
          [person]: ""
        }));
        continue;
      }

      const controller = new AbortController();
      controllers.push(controller);

      const timer = setTimeout(async () => {
        setPinStatus((old) => ({
          ...old,
          [person]: "Looking up PIN..."
        }));

        try {
          const masterPin = findMasterPin(pin);

          if (masterPin?.city && masterPin?.state) {
            if (controller.signal.aborted) return;

            setForm(old => {
              if (old[`${person}Pincode`] !== pin) {
                return old;
              }

              return {
                ...old,
                [`${person}City`]: masterPin.city,
                [`${person}State`]: masterPin.state
              };
            });

            setPinStatus(old => ({
              ...old,
              [person]: masterPin.zone
                ? `Master location found - ${masterPin.zone}`
                : "Master location found"
            }));

            return;
          }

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

          const city =
            office.District ||
            office.Block ||
            office.Name;

          const state = office.State;

          if (
            !city ||
            !state ||
            controller.signal.aborted
          ) {
            return;
          }

          setForm((old) => {
            if (
              old[`${person}Pincode`] !== pin
            ) {
              return old;
            }

            return {
              ...old,
              [`${person}City`]: city,
              [`${person}State`]: state
            };
          });

          setPinStatus((old) => ({
            ...old,
            [person]: "Location found"
          }));
        } catch (error) {
          if (controller.signal.aborted) return;

          setPinStatus((old) => ({
            ...old,
            [person]:
              error.message || "Lookup failed"
          }));
        }
      }, 450);

      timers.push(timer);
    }

    return () => {
      timers.forEach(clearTimeout);
      controllers.forEach((c) => c.abort());
    };
  }, [
    form.senderPincode,
    form.receiverPincode
  ]);

  // VALIDATION

  const validPhone = (value) =>
    /^\d{10}$/.test(value);

  const validPin = (value) =>
    /^[1-9]\d{5}$/.test(value);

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
          (key) =>
            !String(form[key] || "").trim()
        )
      ) {
        alert(
          "Please complete all sender and receiver details."
        );
        return false;
      }

      if (
        !validPhone(form.senderPhone) ||
        !validPhone(form.receiverPhone)
      ) {
        alert(
          "Enter valid 10-digit mobile numbers."
        );
        return false;
      }

      if (
        !validPin(form.senderPincode) ||
        !validPin(form.receiverPincode)
      ) {
        alert(
          "Enter valid 6-digit pincodes."
        );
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
        alert(
          "Enter valid parcel weight and pieces."
        );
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
            (
              !Number.isFinite(Number(form[key])) ||
              Number(form[key]) < 0
            )
        )
      ) {
        alert(
          "Enter valid shipment measurements and value."
        );
        return false;
      }
    }

    if (step === 2) {
      if (
        form.shippingCharge === "" ||
        !Number.isFinite(
          Number(form.shippingCharge)
        ) ||
        Number(form.shippingCharge) < 0
      ) {
        alert(
          "Enter a valid shipping charge."
        );
        return false;
      }

      if (
        form.paymentMode === "COD" &&
        (
          form.codAmount === "" ||
          !Number.isFinite(
            Number(form.codAmount)
          ) ||
          Number(form.codAmount) < 0
        )
      ) {
        alert(
          "Enter a valid COD amount."
        );
        return false;
      }
    }

    return true;
  }

  function next() {
    if (validateStep()) {
      setStep((current) =>
        Math.min(current + 1, 3)
      );
    }
  }

  // CREATE BOOKING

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
        declaredValue:
          Number(form.declaredValue) || 0,
        shippingCharge:
          Number(form.shippingCharge),
        codAmount:
          form.paymentMode === "COD"
            ? Number(form.codAmount)
            : 0
      };

      const booking = await createBookingAPI(payload);

      if (!booking?.awb) {
        throw new Error(
          "Booking saved, but AWB was not returned."
        );
      }

      alert(
        `Booking created successfully!\nAWB: ${booking.awb}`
      );

      navigate("/bookings");
    } catch (error) {
      console.error(
        "BOOKING SAVE ERROR:",
        error
      );

      alert(
        error.message ||
          "Booking could not be saved."
      );
    } finally {
      setSaving(false);
    }
  }

  // FILTER RECENT BOOKINGS

  const filteredRecent = recent
    .filter((booking) => {
      const query =
        recentSearch.trim().toLowerCase();

      return [
        booking.bookingId,
        booking.awb,
        booking.senderName,
        booking.receiverName
      ].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(query)
      );
    })
    .slice(0, 6);

  return (
    <div className="me-booking-page">

      {/* PAGE HEADING */}

      <div className="me-page-heading">
        <div>
          <h2>New Booking</h2>
          <p>
            Create and manage courier shipments
          </p>
        </div>

        <button
          type="button"
          className="me-outline-btn"
          onClick={() => navigate("/bookings")}
        >
          All Bookings
        </button>
      </div>

      {/* WELCOME BANNER */}

      <div className="me-welcome">
        <div>
          <strong>
            Create a New Shipment
          </strong>

          <p>
            Fill the four steps below
            {" "}{DASH}{" "}
            sender & receiver, shipment,
            charges, then notes.
          </p>
        </div>

        <Package size={32} />
      </div>

      {/* BOOKING STEPS */}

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

      {/* MAIN LAYOUT */}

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

          {/* STEP 1: SENDER & RECEIVER */}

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
{branchError && (
  <small className="me-help">{branchError}</small>
)}

                  <select
                    name="branch"
                    value={form.branch}
                    onChange={update}
                  >
                    {branchOptions.map(name => (
  <option key={name} value={name}>{name}</option>
))}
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
                {[
                  "Domestic",
                  "International"
                ].map((type) => (
                  <label key={type}>
                    <input
                      type="radio"
                      name="bookingType"
                      value={type}
                      checked={
                        form.bookingType === type
                      }
                      onChange={update}
                    />
                    {type}
                  </label>
                ))}
              </div>

              <div className="me-grid">
                {[
                  "sender",
                  "receiver"
                ].map((person) => (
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
                      <div key={key}>
                        <Field
                          label={label}
                          name={`${person}${key}`}
                          form={form}
                          update={update}
                          placeholder={`Enter ${label.toLowerCase()}`}
                          required
                          {...(
                            key === "Phone"
                              ? {
                                  type: "tel",
                                  maxLength: 10,
                                  inputMode: "numeric"
                                }
                              : {}
                          )}
                          {...(
                            key === "Pincode"
                              ? {
                                  maxLength: 6,
                                  inputMode: "numeric"
                                }
                              : {}
                          )}
                        />

                        {key === "Pincode" &&
                          pinStatus[person] && (
                            <p
                              className="me-help"
                              role="status"
                            >
                              {pinStatus[person]}
                            </p>
                          )}
                      </div>
                    ))}
                  </section>
                ))}
              </div>
            </>
          )}

          {/* STEP 2: SHIPMENT */}

          {step === 1 && (
            <>
              <h4 className="me-subheading">
                Shipment Details
              </h4>

              <div className="me-grid">

                                <label className="me-field">
                  <span>Courier Partner</span>

                  <select
                    name="courierPartner"
                    value={form.courierPartner}
                    onChange={(event) => {
                      const name = event.target.value;

                      const courier = activeCouriers.find(
                        row => row.name === name
                      );

                      setForm(old => ({
                        ...old,
                        courierPartner: name,
                        serviceType:
                          courier?.serviceType || old.serviceType
                      }));
                    }}
                  >
                    <option value="">Select Courier Partner</option>

                    {activeCouriers.map(courier => (
                      <option
                        key={courier.id}
                        value={courier.name}
                      >
                        {courier.name}
                      </option>
                    ))}
                  </select>

                  {activeCouriers.length === 0 && (
                    <small className="me-help">
                      Add a courier in Master Setup first.
                    </small>
                  )}
                </label>

                <div className="me-field">
                  <span>Destination Serviceability</span>

                  <p className="me-help">
                    {selectedCourier
                      ? isPincodeServiceable(
                          selectedCourier,
                          form.receiverPincode
                        )
                        ? "Pincode listed as serviceable"
                        : "Pincode not listed - verify coverage"
                      : "Select a courier to check coverage"}
                  </p>

                  {destinationPin?.zone && (
                    <p className="me-help">
                      Zone: {destinationPin.zone}
                    </p>
                  )}

                  {destinationPin?.serviceability && (
                    <p className="me-help">
                      Master status: {destinationPin.serviceability}
                    </p>
                  )}
                </div>
<label className="me-field">
                  <span>Package Type</span>

                  <select
                    name="packageType"
                    value={form.packageType}
                    onChange={update}
                  >
                    {packageOptions.map(name => (
  <option key={name} value={name}>{name}</option>
))}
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
                    {serviceOptions.map(name => (
  <option key={name} value={name}>{name}</option>
))}
                  </select>
                </label>

                {[
                  "length",
                  "width",
                  "height"
                ].map((key) => (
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
                  label={`Declared Value (${RUPEE})`}
                  name="declaredValue"
                  type="number"
                  min="0"
                  form={form}
                  update={update}
                />
              </div>
            </>
          )}

          {/* STEP 3: CHARGES & BILLING */}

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
                    {paymentOptions.map(name => (
  <option key={name} value={name}>{name}</option>
))}
                  </select>
                </label>

                <Field
                  label={`Shipping Charge (${RUPEE})`}
                  name="shippingCharge"
                  type="number"
                  min="0"
                  step="0.01"
                  form={form}
                  update={update}
                />

                {form.paymentMode === "COD" && (
                  <Field
                    label={`COD Collection (${RUPEE})`}
                    name="codAmount"
                    type="number"
                    min="0"
                    step="0.01"
                    form={form}
                    update={update}
                  />
                )}
              </div>

                            <div className="me-review">
                <h4>Rate Master Estimate</h4>

                <p>
                  Courier: {form.courierPartner || "Not selected"}
                </p>

                <p>
                  Estimated shipping charge: {
                    estimatedRate === null
                      ? "Not available"
                      : RUPEE + estimatedRate.toFixed(2)
                  }
                </p>

                <button
                  type="button"
                  className="me-primary-btn"
                  disabled={estimatedRate === null}
                  onClick={applyCourierRate}
                >
                  Apply Estimated Rate
                </button>

                <p className="me-help">
                  Estimate excludes additional taxes,
                  fuel and handling charges.
                </p>
              </div>
<div className="me-total">
                <span>
                  Shipping Fee Payable
                </span>

                <strong>
                  {RUPEE}
                  {(Number(form.shippingCharge) || 0)
                    .toLocaleString("en-IN")}
                </strong>
              </div>

              <p className="me-help">
                COD collection is separate from
                the shipping fee.
              </p>
            </>
          )}

          {/* STEP 4: NOTES & HANDLING */}

          {step === 3 && (
            <>
              <h4 className="me-subheading">
                Notes & Handling
              </h4>

              <label className="me-field">
                <span>
                  Special Instructions
                </span>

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

                <p>
                  Sender: {form.senderName}
                </p>

                <p>
                  Receiver: {form.receiverName}
                </p>

                <p>
                  Route: {form.senderCity}
                  {" "}{ARROW}{" "}
                  {form.receiverCity}
                </p>

                <p>
                  Weight: {form.weight} kg
                </p>

                <p>
                  Shipping: {RUPEE}
                  {form.shippingCharge}
                </p>
              </div>
            </>
          )}

          {/* FORM FOOTER */}

          <div className="me-form-footer">
            <button
              type="button"
              className="me-outline-btn"
              disabled={step === 0 || saving}
              onClick={() =>
                setStep((current) =>
                  Math.max(current - 1, 0)
                )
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

        {/* RECENT BOOKINGS */}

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
              <p
                className="me-help"
                role="alert"
              >
                {recentError}
              </p>
            )}

            {!loadingRecent &&
              filteredRecent.map((booking) => (
                <div
                  className="me-recent-item"
                  key={
                    booking.id ||
                    booking.awb ||
                    booking.bookingId
                  }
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
                    {booking.senderCity || DASH}
                    {" "}{ARROW}{" "}
                    {booking.receiverCity || DASH}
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
