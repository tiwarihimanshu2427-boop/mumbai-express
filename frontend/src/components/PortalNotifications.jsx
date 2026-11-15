
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell, CheckCheck, RefreshCw, X, Package,
  Wallet, CreditCard, FileText, Headphones,
  Truck, Info
} from "lucide-react";
import "./portalNotifications.css";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const icons = {
  booking: Package,
  pickup: Truck,
  wallet: Wallet,
  payment: CreditCard,
  invoice: FileText,
  support: Headphones,
  general: Info
};

function formatDate(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export default function PortalNotifications({ role = "client" }) {
  const isAdmin = role === "admin";
  const endpoint = isAdmin
    ? "/api/administration/notifications"
    : "/api/client/notifications";
  const tokenKey = isAdmin ? "me_token" : "me_client_token";

  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const rootRef = useRef(null);
  const generationRef = useRef(0);
  const mountedRef = useRef(true);
  const mutationRef = useRef(false);

  const request = useCallback(async (path = "", options = {}) => {
    const token = sessionStorage.getItem(tokenKey);
    if (!token) throw new Error("Please log in again.");

    const response = await fetch(`${API}${endpoint}${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...options.headers
      }
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) {
      throw new Error(
        data.message || `Notification request failed (${response.status})`
      );
    }
    return data;
  }, [endpoint, tokenKey]);

  const loadNotifications = useCallback(async (silent = false) => {
    if (mutationRef.current) return;

    const generation = ++generationRef.current;
    if (!silent) setLoading(true);
    setError("");

    try {
      if (!sessionStorage.getItem(tokenKey)) {
        setNotifications([]);
        setUnread(0);
        return;
      }

      const data = await request();
      if (!mountedRef.current || generation !== generationRef.current) return;

      setNotifications(
        Array.isArray(data.notifications) ? data.notifications : []
      );
      setUnread(Math.max(0, Number(data.unread) || 0));
    } catch (err) {
      if (mountedRef.current && generation === generationRef.current) {
        setError(err.message || "Unable to load notifications.");
      }
    } finally {
      if (mountedRef.current && generation === generationRef.current) {
        setLoading(false);
      }
    }
  }, [request, tokenKey]);

  useEffect(() => {
    mountedRef.current = true;
    loadNotifications();

    const interval = window.setInterval(() => {
      if (!document.hidden) loadNotifications(true);
    }, 60000);

    const refresh = () => loadNotifications(true);
    window.addEventListener("me-notifications-refresh", refresh);

    return () => {
      mountedRef.current = false;
      generationRef.current += 1;
      window.clearInterval(interval);
      window.removeEventListener("me-notifications-refresh", refresh);
    };
  }, [loadNotifications]);

  useEffect(() => {
    function handleOutside(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  async function markRead(id) {
    if (mutationRef.current) return;
    mutationRef.current = true;
    generationRef.current += 1;
    setBusy(true);
    setError("");

    try {
      await request(`/${encodeURIComponent(id)}/read`, {
        method: "PATCH"
      });

      if (!mountedRef.current) return;

      setNotifications(items =>
        items.map(item =>
          String(item.id) === String(id)
            ? { ...item, is_read: true }
            : item
        )
      );
      setUnread(count => Math.max(0, count - 1));
    } catch (err) {
      if (mountedRef.current) setError(err.message);
    } finally {
      mutationRef.current = false;
      if (mountedRef.current) {
        setBusy(false);
        loadNotifications(true);
      }
    }
  }

  async function markAllRead() {
    if (mutationRef.current || unread === 0) return;
    mutationRef.current = true;
    generationRef.current += 1;
    setBusy(true);
    setError("");

    try {
      await request("/read-all", { method: "PATCH" });

      if (!mountedRef.current) return;

      setNotifications(items =>
        items.map(item => ({ ...item, is_read: true }))
      );
      setUnread(0);
    } catch (err) {
      if (mountedRef.current) setError(err.message);
    } finally {
      mutationRef.current = false;
      if (mountedRef.current) {
        setBusy(false);
        loadNotifications(true);
      }
    }
  }

  return (
    <div className="pn-root" ref={rootRef}>
      <button
        type="button"
        className="pn-bell"
        aria-label={`Notifications, ${unread} unread`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(value => !value);
          if (!open) loadNotifications();
        }}
      >
        <Bell size={21} />
        {unread > 0 && (
          <span className="pn-count">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="pn-dropdown" role="dialog" aria-label="Notifications">
          <div className="pn-header">
            <div>
              <h3>Notifications</h3>
              <p>{unread} unread notifications</p>
            </div>
            <button
              type="button"
              className="pn-icon-btn"
              onClick={() => setOpen(false)}
              aria-label="Close notifications"
            >
              <X size={18} />
            </button>
          </div>

          <div className="pn-actions">
            <button
              type="button"
              onClick={() => loadNotifications()}
              disabled={loading || busy}
            >
              <RefreshCw size={15} />
              Refresh
            </button>
            <button
              type="button"
              onClick={markAllRead}
              disabled={loading || busy || unread === 0}
            >
              <CheckCheck size={15} />
              Mark all read
            </button>
          </div>

          {error && (
            <div className="pn-error" role="alert">{error}</div>
          )}

          <div className="pn-list">
            {loading && notifications.length === 0 ? (
              <div className="pn-empty">
                <RefreshCw size={27} />
                <strong>Loading notifications...</strong>
              </div>
            ) : notifications.length === 0 ? (
              <div className="pn-empty">
                <Bell size={30} />
                <strong>No notifications yet</strong>
                <span>New updates will appear here.</span>
              </div>
            ) : (
              notifications.map(item => {
                const Icon = icons[item.notification_type] || Info;

                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`pn-item ${item.is_read ? "" : "pn-unread"}`}
                    disabled={busy || item.is_read}
                    onClick={() => markRead(item.id)}
                    title={item.is_read ? "Already read" : "Mark as read"}
                  >
                    <div className="pn-item-icon">
                      <Icon size={19} />
                    </div>
                    <div className="pn-item-content">
                      <div className="pn-item-title">
                        <strong>{item.title}</strong>
                        {!item.is_read && <span className="pn-dot" />}
                      </div>
                      <p>{item.message}</p>
                      <small>{formatDate(item.created_at)}</small>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
