
import { useCallback, useEffect, useState } from "react";
import {
  Settings, LockKeyhole, Bell, ShieldCheck,
  Save, Eye, EyeOff, RefreshCw
} from "lucide-react";
import "./clientSettings.css";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const initialNotifications = {
  email_booking: true,
  email_delivery: true,
  email_billing: true,
  email_support: true
};

export default function ClientSettings() {
  const [notifications, setNotifications] = useState(
    initialNotifications
  );

  const [passwords, setPasswords] = useState({
    current_password: "",
    new_password: "",
    confirm_password: ""
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const request = useCallback(async (path, options = {}) => {
    const token = sessionStorage.getItem("me_client_token");

    if (!token) throw new Error("Client login required.");

    const response = await fetch(`${API}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...options.headers
      }
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Request failed.");
    }

    return data;
  }, []);

  const loadSettings = useCallback(async (signal) => {
    setLoading(true);
    setError("");

    try {
      const data = await request("/api/client/settings", { signal });

      if (!signal?.aborted) {
        setNotifications({
          ...initialNotifications,
          ...(data.settings || {})
        });
      }
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    const controller = new AbortController();
    loadSettings(controller.signal);
    return () => controller.abort();
  }, [loadSettings]);

  async function saveNotifications() {
    setSaving("notifications");
    setError("");
    setNotice("");

    try {
      await request("/api/client/settings", {
        method: "PATCH",
        body: JSON.stringify(notifications)
      });
      setNotice("Notification preferences saved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving("");
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (passwords.new_password.length < 8) {
      setError("New password must contain at least 8 characters.");
      return;
    }

    if (passwords.new_password !== passwords.confirm_password) {
      setError("New password and confirmation do not match.");
      return;
    }

    if (passwords.current_password === passwords.new_password) {
      setError("Choose a different new password.");
      return;
    }

    setSaving("password");

    try {
      await request("/api/client/change-password", {
        method: "POST",
        body: JSON.stringify({
          current_password: passwords.current_password,
          new_password: passwords.new_password
        })
      });

      setPasswords({
        current_password: "",
        new_password: "",
        confirm_password: ""
      });

      setNotice("Password changed successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving("");
    }
  }

  const options = [
    ["email_booking", "Booking Updates", "Receive booking confirmations and shipment updates."],
    ["email_delivery", "Delivery Notifications", "Receive delivery status notifications."],
    ["email_billing", "Billing Notifications", "Receive invoice and billing alerts."],
    ["email_support", "Support Updates", "Receive replies and updates on support tickets."]
  ];

  return (
    <div className="cst-page">
      <div className="cst-header">
        <div>
          <h1>Account Settings</h1>
          <p>Manage your account security and preferences.</p>
        </div>

        <button
          className="cst-outline"
          onClick={() => loadSettings()}
          disabled={loading || Boolean(saving)}
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      {error && <div className="cst-error" role="alert">{error}</div>}
      {notice && <div className="cst-success">{notice}</div>}

      <section className="cst-panel">
        <div className="cst-section-title">
          <div className="cst-icon"><Bell size={22} /></div>
          <div>
            <h2>Notification Preferences</h2>
            <p>Choose which email notifications you want to receive.</p>
          </div>
        </div>

        <div className="cst-options">
          {options.map(([key, title, description]) => (
            <label className="cst-option" key={key}>
              <div>
                <strong>{title}</strong>
                <p>{description}</p>
              </div>

              <input
                type="checkbox"
                checked={Boolean(notifications[key])}
                disabled={loading || Boolean(saving)}
                onChange={event =>
                  setNotifications(previous => ({
                    ...previous,
                    [key]: event.target.checked
                  }))
                }
              />
            </label>
          ))}
        </div>

        <div className="cst-actions">
          <button
            className="cst-primary"
            onClick={saveNotifications}
            disabled={loading || Boolean(saving)}
          >
            <Save size={17} />
            {saving === "notifications"
              ? "Saving..."
              : "Save Preferences"}
          </button>
        </div>
      </section>

      <section className="cst-panel">
        <div className="cst-section-title">
          <div className="cst-icon"><LockKeyhole size={22} /></div>
          <div>
            <h2>Change Password</h2>
            <p>Update your account password securely.</p>
          </div>
        </div>

        <form className="cst-password-form" onSubmit={changePassword}>
          {[
            ["current_password", "Current Password"],
            ["new_password", "New Password"],
            ["confirm_password", "Confirm New Password"]
          ].map(([key, label]) => (
            <label key={key}>
              <span>{label}</span>
              <input
                type={showPassword ? "text" : "password"}
                autoComplete={
                  key === "current_password"
                    ? "current-password"
                    : "new-password"
                }
                required
                minLength={key === "current_password" ? 1 : 8}
                maxLength={128}
                value={passwords[key]}
                disabled={Boolean(saving)}
                onChange={event =>
                  setPasswords(previous => ({
                    ...previous,
                    [key]: event.target.value
                  }))
                }
              />
            </label>
          ))}

          <button
            type="button"
            className="cst-outline"
            onClick={() => setShowPassword(value => !value)}
          >
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            {showPassword ? "Hide Passwords" : "Show Passwords"}
          </button>

          <button
            className="cst-primary"
            type="submit"
            disabled={Boolean(saving)}
          >
            <ShieldCheck size={17} />
            {saving === "password"
              ? "Updating..."
              : "Update Password"}
          </button>
        </form>
      </section>

      <div className="cst-info">
        <Settings size={18} />
        <span>
          Notification delivery depends on the email service
          configured by Mumbai Express.
        </span>
      </div>
    </div>
  );
}
