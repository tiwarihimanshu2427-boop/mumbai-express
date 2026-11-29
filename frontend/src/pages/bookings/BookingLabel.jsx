
import { useEffect, useRef, useState } from "react";
import JsBarcode from "jsbarcode";
import {
  ArrowLeft,
  Printer,
  RotateCcw,
  Settings2,
  Pencil,
  X,
  Save,
  Package,
  Barcode,
  CheckCircle2,
  Upload,
  Image as ImageIcon,
  Trash2
} from "lucide-react";

import "./bookingLabel.css";

const defaults = {
  format: "shipping",
  perPage: 4,
  branding: "name",
  companyName: "MUMBAI EXPRESS",
  companyAddress: "",
  companyPhone: "",
  companyEmail: "",
  careMessage: "MOST URGENT DOCUMENT",
  parcelContent: "Document",
  showBarcode: true,
  showParcelContent: true,
  showReturnAddress: true
};

const destinationFields = [
  ["receiverName", "Receiver Name"],
  ["receiverPhone", "Mobile Number"],
  ["receiverAddress", "Delivery Address"],
  ["receiverCity", "City"],
  ["receiverState", "State"],
  ["receiverPincode", "Pincode"]
];

function text(value, fallback = "—") {
  return String(value ?? "").trim() || fallback;
}

function BarcodeView({ awb }) {
  const ref = useRef(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!ref.current || !awb) return;

    try {
      JsBarcode(ref.current, String(awb), {
        format: "CODE128",
        width: 1.35,
        height: 43,
        displayValue: true,
        fontSize: 10,
        fontOptions: "bold",
        margin: 3,
        textMargin: 4,
        background: "#ffffff",
        lineColor: "#101828"
      });

      setError(false);
    } catch (err) {
      console.error("Barcode generation failed:", err);
      setError(true);
    }
  }, [awb]);

  return (
    <div className="mbl-barcode">
      {error ? (
        <span className="mbl-barcode-error">
          Barcode unavailable
        </span>
      ) : (
        <svg
          ref={ref}
          aria-label={`Barcode for ${awb}`}
        />
      )}
    </div>
  );
}

function SettingField({
  label,
  value,
  onChange,
  multiline = false,
  placeholder = ""
}) {
  return (
    <label className="mbl-field">
      <span>{label}</span>

      {multiline ? (
        <textarea
          value={value}
          rows={3}
          placeholder={placeholder}
          onChange={(event) =>
            onChange(event.target.value)
          }
        />
      ) : (
        <input
          value={value}
          placeholder={placeholder}
          onChange={(event) =>
            onChange(event.target.value)
          }
        />
      )}
    </label>
  );
}

function Toggle({ label, checked, onChange }) {
  return (
    <label className="mbl-toggle">
      <span>{label}</span>

      <input
        type="checkbox"
        checked={checked}
        onChange={(event) =>
          onChange(event.target.checked)
        }
      />

      <span
        className="mbl-toggle-track"
        aria-hidden="true"
      >
        <span />
      </span>
    </label>
  );
}

function LabelContent({
  booking,
  settings,
  uploadedLogo
}) {
  const awb = text(
    booking.awb || booking.bookingId
  );

  const pieces = Math.max(
    1,
    Number(booking.pieces) || 1
  );

  const receiverLocation = [
    booking.receiverCity,
    booking.receiverState,
    booking.receiverPincode
  ]
    .filter(Boolean)
    .join(", ");

  const senderLocation = [
    booking.senderCity,
    booking.senderState,
    booking.senderPincode
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <article
      className={`mbl-label ${
        settings.format === "sticker"
          ? "mbl-label-sticker"
          : ""
      }`}
    >
      <header className="mbl-label-header">
        {settings.branding === "logo" && (
          uploadedLogo ? (
            <img
              src={uploadedLogo}
              alt="Company Logo"
              className="mbl-company-logo"
            />
          ) : (
            <span className="mbl-monogram">
              ME
            </span>
          )
        )}

        <strong>
          {text(
            settings.companyName,
            "MUMBAI EXPRESS"
          )}
        </strong>
      </header>

      {(
        settings.companyAddress ||
        settings.companyPhone ||
        settings.companyEmail
      ) && (
        <div className="mbl-company-details">
          {settings.companyAddress && (
            <div>
              {settings.companyAddress}
            </div>
          )}

          {(
            settings.companyPhone ||
            settings.companyEmail
          ) && (
            <div>
              {[
                settings.companyPhone,
                settings.companyEmail
              ]
                .filter(Boolean)
                .join(" | ")}
            </div>
          )}
        </div>
      )}

      <div className="mbl-awb-grid">
        <div className="mbl-awb">
          <small>
            AWB / DOCKET NO.
          </small>

          <strong>{awb}</strong>
        </div>

        <div className="mbl-pieces">
          <small>BOX PCS</small>

          <strong>
            {pieces} / {pieces}
          </strong>
        </div>
      </div>

      {settings.format === "sticker" && (
        <div className="mbl-route">
          <small>SHIPMENT ROUTE</small>

          <div>
            <strong>
              {text(
                booking.senderCity,
                "ORIGIN"
              )}
            </strong>

            <b>→</b>

            <strong>
              {text(
                booking.receiverCity,
                "DESTINATION"
              )}
            </strong>
          </div>
        </div>
      )}

      {settings.showBarcode && (
        <BarcodeView awb={awb} />
      )}

      {settings.showParcelContent && (
        <section className="mbl-parcel">
          <strong>
            ✥ PARCEL CONTENT:
          </strong>

          <span>
            {text(
              settings.parcelContent,
              "Document"
            )}
          </span>
        </section>
      )}

      {settings.format === "shipping" && (
        <section className="mbl-destination">
          <strong className="mbl-section-heading">
            SHIPPING ADDRESS (TO):
          </strong>

          <b>
            {text(booking.receiverName)}
          </b>

          <span>
            {text(booking.receiverAddress)}
          </span>

          <span>
            {text(receiverLocation)}
          </span>

          <span>
            Pin:{" "}
            {text(booking.receiverPincode)}
            {" | "}
            Cont. No.:{" "}
            {text(booking.receiverPhone)}
          </span>
        </section>
      )}

      {settings.showReturnAddress && (
        <section className="mbl-return">
          <strong className="mbl-section-heading">
            RETURN ADDRESS (FROM):
          </strong>

          <b>
            {text(
              booking.senderName,
              settings.companyName
            )}
          </b>

          <span>
            {text(
              booking.senderAddress,
              settings.companyAddress
            )}
          </span>

          <span>
            {text(senderLocation)}
          </span>

          {booking.senderPhone && (
            <span>
              Phone: {booking.senderPhone}
            </span>
          )}
        </section>
      )}

      {settings.careMessage && (
        <div className="mbl-care">
          ⚠ {settings.careMessage} ⚠
        </div>
      )}
    </article>
  );
}

export default function BookingLabel({
  booking,
  onBack
}) {
  const [settings, setSettings] = useState({
    ...defaults
  });

  const [destination, setDestination] =
    useState({});

  const [draft, setDraft] =
    useState({});

  const [editOpen, setEditOpen] =
    useState(false);

  const [uploadedLogo, setUploadedLogo] =
    useState(null);

  const [logoName, setLogoName] =
    useState("");

  const [logoError, setLogoError] =
    useState("");

  const logoInputRef = useRef(null);

  useEffect(() => {
    setDestination({});
    setEditOpen(false);
  }, [booking?.id]);

  useEffect(() => {
    if (!editOpen) return;

    function onKeyDown(event) {
      if (event.key === "Escape") {
        setEditOpen(false);
      }
    }

    window.addEventListener(
      "keydown",
      onKeyDown
    );

    return () =>
      window.removeEventListener(
        "keydown",
        onKeyDown
      );
  }, [editOpen]);

  function update(key, value) {
    setSettings((previous) => ({
      ...previous,
      [key]: value
    }));
  }

  function handleLogoUpload(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/png",
      "image/jpeg",
      "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
      setLogoError(
        "Please select a PNG, JPG or WebP image."
      );
      event.target.value = "";
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      setLogoError(
        "Logo size must be 3 MB or less."
      );
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setLogoError(
          "Unable to read the selected image."
        );
        return;
      }

      setUploadedLogo(reader.result);
      setLogoName(file.name);
      setLogoError("");
      update("branding", "logo");
    };

    reader.onerror = () => {
      setLogoError(
        "Unable to upload logo. Try again."
      );
    };

    reader.readAsDataURL(file);

    event.target.value = "";
  }

  function removeLogo() {
    setUploadedLogo(null);
    setLogoName("");
    setLogoError("");

    if (logoInputRef.current) {
      logoInputRef.current.value = "";
    }
  }

  function openDestinationEditor() {
    if (!booking) return;

    setDraft(
      Object.fromEntries(
        destinationFields.map(([key]) => [
          key,
          destination[key] ??
            booking[key] ??
            ""
        ])
      )
    );

    setEditOpen(true);
  }

  function saveDestination(event) {
    event.preventDefault();

    setDestination({ ...draft });
    setEditOpen(false);
  }

  function reset() {
    setSettings({ ...defaults });
    setDestination({});
    setDraft({});
    setEditOpen(false);
    setUploadedLogo(null);
    setLogoName("");
    setLogoError("");

    if (logoInputRef.current) {
      logoInputRef.current.value = "";
    }
  }

  function handlePrint() {
    window.print();
  }

  if (!booking) {
    return (
      <div className="mbl-empty">
        <p>Booking not found.</p>

        <button
          type="button"
          onClick={onBack}
        >
          Back to Bookings
        </button>
      </div>
    );
  }

  const preview = {
    ...booking,
    ...destination
  };

  const awb = text(
    preview.awb || preview.bookingId
  );

  return (
    <div className="mbl-page">
      <header className="mbl-page-top">
        <div className="mbl-page-title">
          <button
            type="button"
            className="mbl-back"
            onClick={onBack}
            aria-label="Back to bookings"
          >
            <ArrowLeft size={19} />
          </button>

          <div>
            <span>
              BOOKINGS / LABEL GENERATOR
            </span>

            <h1>Print Labels</h1>

            <p>
              Premium shipping labels for
              Mumbai Express
            </p>
          </div>
        </div>

        <button
          type="button"
          className="mbl-top-print"
          onClick={handlePrint}
        >
          <Printer size={17} />
          Print Label
        </button>
      </header>

      <div className="mbl-layout">
        <aside className="mbl-settings">
          <div className="mbl-settings-scroll">
            <div className="mbl-settings-top">
              <div className="mbl-settings-icon">
                <Settings2 size={19} />
              </div>

              <div>
                <h2>Label Settings</h2>
                <p>1 label selected</p>
              </div>
            </div>

            <div className="mbl-hint">
              Changes here update the label
              preview instantly.
            </div>

            <section className="mbl-settings-section">
              <h3>LAYOUT</h3>

              <label className="mbl-field">
                <span>Format</span>

                <select
                  value={settings.format}
                  onChange={(event) =>
                    update(
                      "format",
                      event.target.value
                    )
                  }
                >
                  <option value="shipping">
                    Format 1 — Shipping Label
                  </option>

                  <option value="sticker">
                    Format 2 — Branded Sticker
                  </option>
                </select>
              </label>

              <div className="mbl-fields-two">
                <label className="mbl-field">
                  <span>Size</span>

                  <select
                    value="A4"
                    disabled
                  >
                    <option value="A4">
                      A4 Sheet
                    </option>
                  </select>
                </label>

                <label className="mbl-field">
                  <span>Per Page</span>

                  <select
                    value={settings.perPage}
                    onChange={(event) =>
                      update(
                        "perPage",
                        Number(
                          event.target.value
                        )
                      )
                    }
                  >
                    <option value={1}>1</option>
                    <option value={2}>2</option>
                    <option value={4}>4</option>
                  </select>
                </label>
              </div>
            </section>

            <section className="mbl-settings-section">
              <h3>BRANDING</h3>

              <div className="mbl-brand-choice">
                <button
                  type="button"
                  className={
                    settings.branding === "logo"
                      ? "active"
                      : ""
                  }
                  onClick={() =>
                    update(
                      "branding",
                      "logo"
                    )
                  }
                >
                  <ImageIcon size={15} />
                  Logo
                </button>

                <button
                  type="button"
                  className={
                    settings.branding === "name"
                      ? "active"
                      : ""
                  }
                  onClick={() =>
                    update(
                      "branding",
                      "name"
                    )
                  }
                >
                  Name
                </button>
              </div>

              <div className="mbl-logo-upload">
                <div className="mbl-logo-upload-title">
                  <ImageIcon size={16} />

                  <span>
                    Company Logo
                  </span>
                </div>

                <input
                  ref={logoInputRef}
                  id="mbl-logo-file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoUpload}
                  className="mbl-file-input"
                />

                {uploadedLogo ? (
                  <div className="mbl-logo-preview">
                    <div className="mbl-logo-image-box">
                      <img
                        src={uploadedLogo}
                        alt="Uploaded company logo"
                      />
                    </div>

                    <div className="mbl-logo-details">
                      <strong>
                        {logoName}
                      </strong>

                      <span>
                        Logo uploaded
                      </span>
                    </div>

                    <button
                      type="button"
                      className="mbl-remove-logo"
                      onClick={removeLogo}
                      aria-label="Remove logo"
                      title="Remove Logo"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ) : (
                  <label
                    htmlFor="mbl-logo-file"
                    className="mbl-upload-box"
                  >
                    <Upload size={21} />

                    <strong>
                      Choose Logo
                    </strong>

                    <span>
                      From Files / Downloads
                    </span>

                    <small>
                      PNG, JPG, WebP · Max 3 MB
                    </small>
                  </label>
                )}

                {uploadedLogo && (
                  <label
                    htmlFor="mbl-logo-file"
                    className="mbl-change-logo"
                  >
                    <Upload size={15} />
                    Change Logo
                  </label>
                )}

                {logoError && (
                  <p
                    className="mbl-logo-error"
                    role="alert"
                  >
                    {logoError}
                  </p>
                )}
              </div>

              <SettingField
                label="Company Name"
                value={settings.companyName}
                onChange={(value) =>
                  update(
                    "companyName",
                    value
                  )
                }
              />
            </section>

            <section className="mbl-settings-section">
              <h3>COMPANY DETAILS</h3>

              <SettingField
                label="Address"
                multiline
                value={settings.companyAddress}
                onChange={(value) =>
                  update(
                    "companyAddress",
                    value
                  )
                }
                placeholder="Mumbai Express company address"
              />

              <SettingField
                label="Phone"
                value={settings.companyPhone}
                onChange={(value) =>
                  update(
                    "companyPhone",
                    value
                  )
                }
                placeholder="Not printed"
              />

              <SettingField
                label="Email"
                value={settings.companyEmail}
                onChange={(value) =>
                  update(
                    "companyEmail",
                    value
                  )
                }
                placeholder="Not printed"
              />
            </section>

            <section className="mbl-settings-section">
              <h3>LABEL CONTENT</h3>

              <SettingField
                label="Care Message"
                value={settings.careMessage}
                onChange={(value) =>
                  update(
                    "careMessage",
                    value
                  )
                }
              />

              <SettingField
                label="Parcel Content"
                value={settings.parcelContent}
                onChange={(value) =>
                  update(
                    "parcelContent",
                    value
                  )
                }
              />

              <div className="mbl-toggle-list">
                <Toggle
                  label="Barcode"
                  checked={settings.showBarcode}
                  onChange={(value) =>
                    update(
                      "showBarcode",
                      value
                    )
                  }
                />

                <Toggle
                  label="Parcel content"
                  checked={
                    settings.showParcelContent
                  }
                  onChange={(value) =>
                    update(
                      "showParcelContent",
                      value
                    )
                  }
                />

                <Toggle
                  label="Return address"
                  checked={
                    settings.showReturnAddress
                  }
                  onChange={(value) =>
                    update(
                      "showReturnAddress",
                      value
                    )
                  }
                />
              </div>
            </section>

            <section className="mbl-settings-section">
              <h3>DESTINATION</h3>

              <button
                type="button"
                className="mbl-destination-card"
                onClick={
                  openDestinationEditor
                }
              >
                <span>
                  <strong>{awb}</strong>

                  <small>
                    {text(
                      preview.receiverName
                    )}
                    ,{" "}
                    {text(
                      preview.receiverCity
                    )}
                  </small>
                </span>

                <Pencil size={17} />
              </button>
            </section>
          </div>

          <div className="mbl-settings-bottom">
            <span>
              <CheckCircle2 size={13} />
              Ready
            </span>

            <div>
              <button
                type="button"
                className="mbl-reset"
                onClick={reset}
              >
                <RotateCcw size={15} />
                Reset
              </button>

              <button
                type="button"
                className="mbl-print"
                onClick={handlePrint}
              >
                <Printer size={15} />
                Print
              </button>
            </div>
          </div>
        </aside>

        <main className="mbl-preview-panel">
          <div className="mbl-preview-top">
            <div>
              <h2>
                Live Label Preview
              </h2>

              <p>
                A4 Sheet ·{" "}
                {settings.perPage} per page
              </p>
            </div>

            <span>
              <Barcode size={15} />

              {settings.format === "shipping"
                ? "Shipping Label"
                : "Branded Sticker"}
            </span>
          </div>

          <div className="mbl-preview-workspace">
            <div
              className={`mbl-paper mbl-paper-${settings.perPage}`}
            >
              <LabelContent
                booking={preview}
                settings={settings}
                uploadedLogo={uploadedLogo}
              />
            </div>
          </div>

          <div className="mbl-preview-bottom">
            <span>
              <Package size={16} />
              {awb}
            </span>

            <span>
              Destination edits affect
              this preview only.
            </span>
          </div>
        </main>
      </div>

      {editOpen && (
        <div
          className="mbl-modal-overlay"
          onMouseDown={(event) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              setEditOpen(false);
            }
          }}
        >
          <div
            className="mbl-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mbl-edit-title"
          >
            <div className="mbl-modal-header">
              <div>
                <h2 id="mbl-edit-title">
                  Edit Destination
                </h2>

                <p>{awb}</p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setEditOpen(false)
                }
                aria-label="Close editor"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveDestination}>
              <div className="mbl-modal-fields">
                {destinationFields.map(
                  ([key, label]) => (
                    <SettingField
                      key={key}
                      label={label}
                      multiline={
                        key ===
                        "receiverAddress"
                      }
                      value={
                        draft[key] ?? ""
                      }
                      onChange={(value) =>
                        setDraft(
                          (previous) => ({
                            ...previous,
                            [key]: value
                          })
                        )
                      }
                    />
                  )
                )}
              </div>

              <div className="mbl-modal-actions">
                <button
                  type="button"
                  onClick={() =>
                    setEditOpen(false)
                  }
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="mbl-save"
                >
                  <Save size={16} />
                  Save Preview
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
