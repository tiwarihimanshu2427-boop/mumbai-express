
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  UserRound,
  Mail,
  Phone,
  MapPin,
  Save,
  RefreshCw,
  ShieldCheck,
  FileText,
  RotateCcw,
  AlertCircle,
  CheckCircle2
} from "lucide-react";

import "./clientProfile.css";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const emptyProfile = {
  company_name: "",
  contact_name: "",
  email: "",
  phone: "",
  gst_number: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  status: ""
};

const fields = [
  {
    name: "company_name",
    label: "Company Name",
    Icon: Building2,
    required: true,
    maxLength: 200
  },
  {
    name: "contact_name",
    label: "Contact Person",
    Icon: UserRound,
    required: true,
    maxLength: 150
  },
  {
    name: "email",
    label: "Email Address",
    Icon: Mail,
    readOnly: true
  },
  {
    name: "phone",
    label: "Mobile Number",
    Icon: Phone,
    required: true,
    maxLength: 10
  },
  {
    name: "gst_number",
    label: "GST Number (Optional)",
    Icon: FileText,
    maxLength: 15
  },
  {
    name: "city",
    label: "City",
    Icon: MapPin,
    maxLength: 100
  },
  {
    name: "state",
    label: "State",
    Icon: MapPin,
    maxLength: 100
  },
  {
    name: "pincode",
    label: "PIN Code",
    Icon: MapPin,
    maxLength: 6
  }
];

function normalizeProfile(data = {}) {
  return Object.fromEntries(
    Object.keys(emptyProfile).map(key => [
      key,
      String(data?.[key] ?? "")
    ])
  );
}

function getErrorMessage(error) {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

export default function ClientProfile() {
  const [profile, setProfile] = useState(emptyProfile);
  const [original, setOriginal] = useState(emptyProfile);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const hasChanges = useMemo(() => {
    return Object.keys(emptyProfile).some(
      key => profile[key] !== original[key]
    );
  }, [profile, original]);

  const request = useCallback(async (options = {}) => {
    const token = sessionStorage.getItem("me_client_token");

    if (!token) {
      throw new Error("Client login required. Please login again.");
    }

    const response = await fetch(`${API}/api/client/profile`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body
          ? { "Content-Type": "application/json" }
          : {}),
        ...options.headers
      }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data.success) {
      throw new Error(
        data.message || `Request failed (${response.status})`
      );
    }

    return data;
  }, []);

  const loadProfile = useCallback(async (signal) => {
    setLoading(true);
    setError("");
    setNotice("");

    try {
      const data = await request({ signal });

      if (!signal?.aborted) {
        const next = normalizeProfile(data.profile);
        setProfile(next);
        setOriginal(next);
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(getErrorMessage(err));
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, [request]);

  useEffect(() => {
    const controller = new AbortController();

    loadProfile(controller.signal);

    return () => controller.abort();
  }, [loadProfile]);

  function update(event) {
    const { name, value } = event.target;

    setProfile(previous => ({
      ...previous,
      [name]: value
    }));

    setNotice("");
  }

  function validate() {
    if (
      profile.company_name.trim().length < 2 ||
      profile.contact_name.trim().length < 2
    ) {
      return "Company and contact names must contain at least 2 characters.";
    }

    if (!/^[6-9]\d{9}$/.test(profile.phone.trim())) {
      return "Enter a valid 10-digit Indian mobile number.";
    }

    const gst = profile.gst_number.trim().toUpperCase();

    if (
      gst &&
      !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gst)
    ) {
      return "Enter a valid 15-character GSTIN.";
    }

    const pincode = profile.pincode.trim();

    if (pincode && !/^[1-9]\d{5}$/.test(pincode)) {
      return "Enter a valid 6-digit PIN code.";
    }

    return "";
  }

  async function saveProfile(event) {
    event.preventDefault();

    if (saving || loading) return;

    const validationError = validate();

    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const payload = {
        company_name: profile.company_name.trim(),
        contact_name: profile.contact_name.trim(),
        phone: profile.phone.trim(),
        gst_number: profile.gst_number.trim().toUpperCase(),
        address: profile.address.trim(),
        city: profile.city.trim(),
        state: profile.state.trim(),
        pincode: profile.pincode.trim()
      };

      const data = await request({
        method: "PATCH",
        body: JSON.stringify(payload)
      });

      const next = normalizeProfile(data.profile);

      setProfile(next);
      setOriginal(next);
      setNotice("Company profile updated successfully.");

      // Keep the client header/sidebar account details in sync.
      let stored = {};

      try {
        const parsed = JSON.parse(
          sessionStorage.getItem("me_client_user") || "{}"
        );

        if (parsed && typeof parsed === "object") {
          stored = parsed;
        }
      } catch {
        stored = {};
      }

      try {
        sessionStorage.setItem(
          "me_client_user",
          JSON.stringify({
            ...stored,
            company_name: next.company_name,
            contact_name: next.contact_name
          })
        );

        window.dispatchEvent(
          new Event("me-client-profile-updated")
        );
      } catch (storageError) {
        console.warn(
          "Unable to update cached client profile:",
          storageError
        );
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  function resetChanges() {
    setProfile({ ...original });
    setError("");
    setNotice("");
  }

  return (
    <div className="cpf-page">
      <div className="cpf-header">
        <div>
          <div className="cpf-eyebrow">
            <ShieldCheck size={15} />
            MUMBAI EXPRESS CLIENT PORTAL
          </div>

          <h1>Company Profile</h1>
          <p>
            Manage your business information and account details.
          </p>
        </div>

        <button
          type="button"
          className="cpf-outline"
          disabled={loading || saving}
          onClick={() => loadProfile()}
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="cpf-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="cpf-success" role="status">
          <CheckCircle2 size={18} />
          <span>{notice}</span>
        </div>
      )}

      <div className="cpf-banner">
        <div className="cpf-avatar">
          <Building2 size={32} />
        </div>

        <div className="cpf-banner-content">
          <span className="cpf-banner-label">
            BUSINESS ACCOUNT
          </span>

          <h2>
            {profile.company_name || "Company Account"}
          </h2>

          <p>
            {profile.email || "Business Profile"}
          </p>

          <span className="cpf-status">
            <ShieldCheck size={14} />
            {profile.status || "Account"}
          </span>
        </div>
      </div>

      <form className="cpf-panel" onSubmit={saveProfile}>
        <div className="cpf-section-heading">
          <div>
            <h2>Business Information</h2>
            <p>
              Keep your company information accurate and up to date.
            </p>
          </div>

          {hasChanges && (
            <span className="cpf-unsaved">
              Unsaved changes
            </span>
          )}
        </div>

        <div className="cpf-grid">
          {fields.map((field) => {
            const Icon = field.Icon;

            return (
              <label key={field.name}>
                <span>
                  <Icon size={16} />
                  {field.label}
                  {field.required && (
                    <span className="cpf-required">*</span>
                  )}
                </span>

                <input
                  name={field.name}
                  type={
                    field.name === "email"
                      ? "email"
                      : field.name === "phone"
                        ? "tel"
                        : "text"
                  }
                  inputMode={
                    field.name === "phone" ||
                    field.name === "pincode"
                      ? "numeric"
                      : undefined
                  }
                  value={profile[field.name]}
                  onChange={update}
                  required={Boolean(field.required)}
                  readOnly={Boolean(field.readOnly)}
                  disabled={loading || saving}
                  maxLength={field.maxLength}
                  pattern={
                    field.name === "phone"
                      ? "[6-9][0-9]{9}"
                      : field.name === "pincode"
                        ? "[1-9][0-9]{5}"
                        : undefined
                  }
                  placeholder={
                    field.readOnly
                      ? "Registered email address"
                      : `Enter ${field.label.toLowerCase()}`
                  }
                />
              </label>
            );
          })}

          <label className="cpf-wide">
            <span>
              <MapPin size={16} />
              Full Business Address
            </span>

            <textarea
              name="address"
              rows={4}
              maxLength={1000}
              value={profile.address}
              onChange={update}
              disabled={loading || saving}
              placeholder="Enter your complete business address"
            />
          </label>
        </div>

        <div className="cpf-footer">
          <button
            type="button"
            className="cpf-outline"
            disabled={loading || saving || !hasChanges}
            onClick={resetChanges}
          >
            <RotateCcw size={16} />
            Reset Changes
          </button>

          <button
            type="submit"
            className="cpf-primary"
            disabled={loading || saving || !hasChanges}
          >
            <Save size={17} />
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>

      <div className="cpf-note">
        <ShieldCheck size={17} />
        <span>
          Your registered email and account status cannot be
          changed from this page.
        </span>
      </div>
    </div>
  );
}
