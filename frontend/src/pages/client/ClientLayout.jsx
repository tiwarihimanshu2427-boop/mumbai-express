
import { useEffect, useRef, useState } from "react";
import {
  NavLink, Outlet, useLocation, useNavigate
} from "react-router-dom";

import {
  Truck, LayoutDashboard, Package, Plus, LogOut,
  Menu, X, UserRound, ShieldCheck, ChevronDown,
  MapPin, Building2, CalendarClock, Receipt,
  Wallet, CreditCard, Headphones, Settings
} from "lucide-react";

import PortalNotifications from "../../components/PortalNotifications";
import "./clientPortal.css";

const navigation = [
  {
    label: "MAIN MENU",
    items: [
      { label: "Dashboard", path: "/client/dashboard", icon: LayoutDashboard },
      { label: "Create Booking", path: "/client/bookings/new", icon: Plus },
      { label: "My Shipments", path: "/client/shipments", icon: Package },
      { label: "Track Shipment", path: "/client/tracking", icon: MapPin },
      { label: "Pickup Requests", path: "/client/pickups", icon: CalendarClock }
    ]
  },
  {
    label: "FINANCE",
    items: [
      { label: "Invoices & Billing", path: "/client/invoices", icon: Receipt },
      { label: "Wallet", path: "/client/wallet", icon: Wallet },
      { label: "Payment History", path: "/client/payments", icon: CreditCard }
    ]
  },
  {
    label: "ACCOUNT & SUPPORT",
    items: [
      { label: "Support Tickets", path: "/client/support", icon: Headphones },
      { label: "Company Profile", path: "/client/profile", icon: Building2 },
      { label: "Settings", path: "/client/settings", icon: Settings }
    ]
  }
];

function readClient() {
  try {
    const stored = sessionStorage.getItem("me_client_user");
    const value = stored ? JSON.parse(stored) : null;
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

export default function ClientLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const [client, setClient] = useState(readClient);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);

  useEffect(() => {
    setSidebarOpen(false);
    setProfileOpen(false);
    setClient(readClient());
  }, [location.pathname]);

  useEffect(() => {
    function refreshClient() {
      setClient(readClient());
    }

    window.addEventListener("me-client-profile-updated", refreshClient);

    return () => {
      window.removeEventListener("me-client-profile-updated", refreshClient);
    };
  }, []);

  useEffect(() => {
    function handleOutside(event) {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target)
      ) {
        setProfileOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setProfileOpen(false);
        setSidebarOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  function logout() {
    sessionStorage.removeItem("me_client_token");
    sessionStorage.removeItem("me_client_user");

    setProfileOpen(false);
    setSidebarOpen(false);
    navigate("/login", { replace: true });
  }

  const navClass = ({ isActive }) =>
    `client-sidebar-link ${isActive ? "active" : ""}`;

  const clientName =
    client.contact_name ||
    client.company_name ||
    "Client Account";

  const initials = clientName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(word => word[0])
    .join("")
    .toUpperCase();

  const currentPage =
    navigation
      .flatMap(group => group.items)
      .find(item => location.pathname === item.path)
      ?.label ||
    (location.pathname.startsWith("/client/shipments/")
      ? "Shipment Details"
      : "Client Workspace");

  return (
    <div className="client-dashboard-page me-client-layout">
      {sidebarOpen && (
        <button
          type="button"
          className="me-client-sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
        />
      )}

      <aside
        className={`client-dashboard-sidebar me-client-sidebar ${
          sidebarOpen ? "me-client-sidebar-open" : ""
        }`}
      >
        <div className="me-client-sidebar-top">
          <div className="client-auth-brand">
            <div className="client-auth-logo">
              <Truck size={25} />
            </div>
            <div>
              <h2>MUMBAI EXPRESS</h2>
              <p>CLIENT WORKSPACE</p>
            </div>
          </div>

          <button
            type="button"
            className="me-client-close-menu"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={21} />
          </button>
        </div>

        <nav className="client-layout-nav me-client-grouped-nav">
          {navigation.map(group => (
            <div className="me-client-nav-group" key={group.label}>
              <div className="me-client-nav-label">
                {group.label}
              </div>

              {group.items.map(item => {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === "/client/shipments"}
                    className={navClass}
                  >
                    <Icon size={19} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="me-client-sidebar-account">
          <div className="me-client-account-icon">
            <Building2 size={20} />
          </div>
          <div>
            <span>YOUR COMPANY</span>
            <strong>
              {client.company_name || "Mumbai Express Client"}
            </strong>
          </div>
        </div>

        <button
          type="button"
          className="client-dashboard-logout"
          onClick={logout}
        >
          <LogOut size={18} />
          <span>Sign Out</span>
        </button>
      </aside>

      <div className="me-client-right">
        <header className="me-client-topbar">
          <div className="me-client-topbar-left">
            <button
              type="button"
              className="me-client-menu-button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={23} />
            </button>

            <div>
              <span className="me-client-topbar-eyebrow">
                MUMBAI EXPRESS
              </span>
              <h2>{currentPage}</h2>
            </div>
          </div>

          <div className="me-client-topbar-actions">
            <span className="me-client-secure-badge">
              <ShieldCheck size={15} />
              Secure Portal
            </span>

            <PortalNotifications role="client" />

            <div className="me-client-profile-wrap" ref={profileRef}>
              <button
                type="button"
                className="me-client-profile-button"
                onClick={() => setProfileOpen(value => !value)}
                aria-expanded={profileOpen}
              >
                <div className="me-client-avatar">
                  {initials || <UserRound size={18} />}
                </div>

                <div className="me-client-profile-text">
                  <strong>{clientName}</strong>
                  <span>Client Account</span>
                </div>

                <ChevronDown size={17} />
              </button>

              {profileOpen && (
                <div className="me-client-profile-dropdown">
                  <div className="me-client-profile-details">
                    <strong>{clientName}</strong>
                    <span>{client.email || "Client Portal"}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate("/client/dashboard");
                    }}
                  >
                    <LayoutDashboard size={17} />
                    Dashboard
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate("/client/profile");
                    }}
                  >
                    <Building2 size={17} />
                    Company Profile
                  </button>

                  <button
                    type="button"
                    onClick={logout}
                    className="me-client-dropdown-logout"
                  >
                    <LogOut size={17} />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="client-dashboard-main client-layout-content me-client-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
