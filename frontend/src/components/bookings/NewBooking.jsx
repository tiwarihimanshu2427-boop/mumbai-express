
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  UserRound,
  MapPin,
  Package,
  Truck,
  IndianRupee,
  Save,
  RotateCcw
} from "lucide-react";
import { createBooking } from "../../utils/bookingStorage";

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
  packageType: "Parcel",
  weight: "",
  length: "",
  width: "",
  height: "",
  declaredValue: "",
  serviceType: "Surface",
  paymentMode: "Prepaid",
  codAmount: "",
  shippingCharge: "",
  remarks: ""
};

export default function NewBooking() {
  const navigate = useNavigate();
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);

  const update = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const shipping = Number(form.shippingCharge) || 0;
  const cod = form.paymentMode === "COD"
    ? Number(form.codAmount) || 0
    : 0;

  const handleSubmit = (event) => {
    event.preventDefault();

    if (saving) return;

    if (!/^\d{10}$/.test(form.senderPhone) ||
        !/^\d{10}$/.test(form.receiverPhone)) {
      alert("Please enter valid 10-digit mobile numbers.");
      return;
    }

    if (!/^\d{6}$/.test(form.senderPincode) ||
        !/^\d{6}$/.test(form.receiverPincode)) {
      alert("Please enter valid 6-digit pincodes.");
      return;
    }

    if (Number(form.weight) <= 0) {
      alert("Parcel weight must be greater than zero.");
      return;
    }

    setSaving(true);

    try {
      const booking = createBooking({
        ...form,
        weight: Number(form.weight),
        length: Number(form.length) || 0,
        width: Number(form.width) || 0,
        height: Number(form.height) || 0,
        declaredValue: Number(form.declaredValue) || 0,
        shippingCharge: shipping,
        codAmount: cod
      });

      alert(`Booking created successfully!\nBooking ID: ${booking.bookingId}`);
      navigate("/bookings");
    } catch (error) {
      alert(error.message || "Unable to save booking.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="booking-page">
      <div className="booking-page-heading">
        <div>
          <h1>Create New Booking</h1>
          <p>Enter shipment information to create a new courier booking.</p>
        </div>
        <span className="booking-page-tag">Mumbai Express</span>
      </div>

      <form onSubmit={handleSubmit} className="booking-form">
        <div className="booking-two-columns">
          <section className="booking-section">
            <div className="booking-section-title">
              <UserRound size={20} />
              <h3>Sender Details</h3>
            </div>

            <div className="booking-fields">
              <label>
                Sender Name *
                <input name="senderName" value={form.senderName}
                  onChange={update} placeholder="Enter sender name" required />
              </label>

              <label>
                Mobile Number *
                <input name="senderPhone" value={form.senderPhone}
                  onChange={update} placeholder="10-digit mobile"
                  inputMode="numeric" maxLength={10} required />
              </label>

              <label className="field-full">
                Pickup Address *
                <textarea name="senderAddress" value={form.senderAddress}
                  onChange={update} placeholder="Complete pickup address"
                  rows={3} required />
              </label>

              <label>
                City *
                <input name="senderCity" value={form.senderCity}
                  onChange={update} required />
              </label>

              <label>
                State *
                <input name="senderState" value={form.senderState}
                  onChange={update} required />
              </label>

              <label>
                Pincode *
                <input name="senderPincode" value={form.senderPincode}
                  onChange={update} inputMode="numeric"
                  maxLength={6} required />
              </label>
            </div>
          </section>

          <section className="booking-section">
            <div className="booking-section-title">
              <MapPin size={20} />
              <h3>Receiver Details</h3>
            </div>

            <div className="booking-fields">
              <label>
                Receiver Name *
                <input name="receiverName" value={form.receiverName}
                  onChange={update} placeholder="Enter receiver name" required />
              </label>

              <label>
                Mobile Number *
                <input name="receiverPhone" value={form.receiverPhone}
                  onChange={update} placeholder="10-digit mobile"
                  inputMode="numeric" maxLength={10} required />
              </label>

              <label className="field-full">
                Delivery Address *
                <textarea name="receiverAddress" value={form.receiverAddress}
                  onChange={update} placeholder="Complete delivery address"
                  rows={3} required />
              </label>

              <label>
                City *
                <input name="receiverCity" value={form.receiverCity}
                  onChange={update} required />
              </label>

              <label>
                State *
                <input name="receiverState" value={form.receiverState}
                  onChange={update} required />
              </label>

              <label>
                Pincode *
                <input name="receiverPincode" value={form.receiverPincode}
                  onChange={update} inputMode="numeric"
                  maxLength={6} required />
              </label>
            </div>
          </section>
        </div>

        <section className="booking-section">
          <div className="booking-section-title">
            <Package size={20} />
            <h3>Parcel Information</h3>
          </div>

          <div className="booking-fields four-columns">
            <label>
              Package Type
              <select name="packageType" value={form.packageType} onChange={update}>
                <option>Parcel</option>
                <option>Document</option>
                <option>Box</option>
                <option>Other</option>
              </select>
            </label>

            <label>
              Weight (kg) *
              <input type="number" name="weight" value={form.weight}
                onChange={update} min="0.001" step="0.001"
                placeholder="0.5" required />
            </label>

            <label>
              Length (cm)
              <input type="number" name="length" value={form.length}
                onChange={update} min="0" step="0.1" placeholder="20" />
            </label>

            <label>
              Width (cm)
              <input type="number" name="width" value={form.width}
                onChange={update} min="0" step="0.1" placeholder="15" />
            </label>

            <label>
              Height (cm)
              <input type="number" name="height" value={form.height}
                onChange={update} min="0" step="0.1" placeholder="10" />
            </label>

            <label>
              Declared Value (₹)
              <input type="number" name="declaredValue"
                value={form.declaredValue} onChange={update}
                min="0" step="0.01" placeholder="1000" />
            </label>
          </div>
        </section>

        <section className="booking-section">
          <div className="booking-section-title">
            <Truck size={20} />
            <h3>Shipping & Payment</h3>
          </div>

          <div className="booking-fields four-columns">
            <label>
              Service Type
              <select name="serviceType" value={form.serviceType} onChange={update}>
                <option>Surface</option>
                <option>Express</option>
                <option>Air</option>
              </select>
            </label>

            <label>
              Payment Mode
              <select name="paymentMode" value={form.paymentMode} onChange={update}>
                <option>Prepaid</option>
                <option>COD</option>
              </select>
            </label>

            {form.paymentMode === "COD" && (
              <label>
                COD Collection Amount (₹)
                <input type="number" name="codAmount"
                  value={form.codAmount} onChange={update}
                  min="0" step="0.01" required />
              </label>
            )}

            <label>
              Shipping Charge (₹) *
              <input type="number" name="shippingCharge"
                value={form.shippingCharge} onChange={update}
                min="0" step="0.01" required />
            </label>

            <label className="field-full">
              Remarks
              <textarea name="remarks" value={form.remarks}
                onChange={update} rows={2}
                placeholder="Special delivery instructions (optional)" />
            </label>
          </div>
        </section>

        <section className="booking-section charge-summary">
          <div className="booking-section-title">
            <IndianRupee size={20} />
            <h3>Booking Summary</h3>
          </div>

          <div className="charge-row">
            <span>Shipping Charge</span>
            <strong>₹{shipping.toLocaleString("en-IN")}</strong>
          </div>

          <div className="charge-row">
            <span>COD Collection (if applicable)</span>
            <strong>₹{cod.toLocaleString("en-IN")}</strong>
          </div>

          <div className="charge-row charge-total">
            <span>Shipping Fee Payable</span>
            <strong>₹{shipping.toLocaleString("en-IN")}</strong>
          </div>

          <p className="charge-note">
            COD collection is separate from the shipping fee.
            Shipping rates are entered manually until courier API integration.
          </p>
        </section>

        <div className="booking-form-actions">
          <button type="button" className="booking-reset"
            onClick={() => setForm({ ...initialForm })}>
            <RotateCcw size={17} /> Reset Form
          </button>

          <button type="submit" className="booking-save" disabled={saving}>
            <Save size={17} />
            {saving ? "Saving..." : "Create Booking"}
          </button>
        </div>
      </form>
    </div>
  );
}
