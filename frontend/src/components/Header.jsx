
import { useEffect, useRef, useState } from "react";
import {
  Menu, CalendarDays, ChevronDown, LogOut,
  UserRound, ShieldCheck, Settings, Search, X
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import PortalNotifications from "./PortalNotifications";
import "./premium-navigation.css";
const pageTitles = {
  "/dashboard": "Dashboard",
  "/bookings/new": "New Booking",
  "/bookings": "All Bookings",
  "/pod": "Proof of Delivery",
  "/expenses": "Expenses",
  "/reports": "Reports",
  "/quotations": "Quotations",
  "/accounts": "Accounts",
  "/support": "Customer Support",
  "/administration": "Administration",
  "/administration/clients": "Manage Clients",
  "/administration/support-tickets": "Support Tickets",
  "/tracking": "Shipment Tracking",
  "/wallet": "Wallet",
  "/couriers": "Courier Partners"
};

const searchPages = [
  { name: "Dashboard", path: "/dashboard" },
  { name: "New Booking", path: "/bookings/new" },
  { name: "All Bookings", path: "/bookings" },
  { name: "Quotations", path: "/quotations" },
  { name: "Accounts", path: "/accounts" },
  { name: "Tracking", path: "/tracking" },
  { name: "Reports", path: "/reports" },
  { name: "Customer Support", path: "/support" },
  { name: "Administration", path: "/administration" },
  { name: "Manage Clients", path: "/administration/clients" },
  { name: "Support Tickets", path: "/administration/support-tickets" },
  { name: "Wallet", path: "/wallet" },
  { name: "Courier Partners", path: "/couriers" }
];

function getUser() {
  try {
    const data = JSON.parse(sessionStorage.getItem("me_user") || "{}");
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}

export default function Header({ toggleSidebar }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const [user] = useState(getUser);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");

  const profileRef = useRef(null);
  const searchRef = useRef(null);

  const title = pageTitles[pathname] || "Dashboard";

  const today = new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(new Date());

  const name = user.name || "Administrator";

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0])
    .join("")
    .toUpperCase();

  const results = searchPages.filter(page =>
    page.name.toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    function handleOutside(event) {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }

      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setSearchOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setProfileOpen(false);
        setSearchOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    setProfileOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  function logout() {
    sessionStorage.removeItem("me_token");
    sessionStorage.removeItem("me_user");
    setProfileOpen(false);
    navigate("/login", { replace: true });
  }

  function goToPage(path) {
    navigate(path);
    setSearch("");
    setSearchOpen(false);
  }

  return (
    <header className="topbar me-premium-header">
      <div className="header-left">
        <button
          type="button"
          className="menu-toggle"
          onClick={toggleSidebar}
          aria-label="Open menu"
        >
          <Menu size={22} />
        </button>

        <div className="header-title">
          <div className="me-header-breadcrumb">
            WORKSPACE <span>/</span> {title.toUpperCase()}
          </div>
          <h2>{title}</h2>
          <p>Mumbai Express Courier Management System</p>
        </div>
      </div>

      <div className="header-right">
        <div className="me-header-search-wrapper" ref={searchRef}>
          <button
            type="button"
            className="me-header-icon-button"
            aria-label="Search pages"
            aria-expanded={searchOpen}
            onClick={() => {
              setSearchOpen(value => !value);
              setProfileOpen(false);
            }}
          >
            <Search size={20} />
          </button>

          {searchOpen && (
            <div className="me-header-search-popover">
              <div className="me-search-field">
                <Search size={17} />
                <input
                  autoFocus
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                  placeholder="Search pages..."
                  aria-label="Search pages"
                />
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                >
                  <X size={17} />
                </button>
              </div>

              <div className="me-search-results">
                {results.map(page => (
                  <button
                    type="button"
                    key={page.path}
                    onClick={() => goToPage(page.path)}
                  >
                    {page.name}
                  </button>
                ))}

                {results.length === 0 && (
                  <p>No matching pages found.</p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="header-date">
          <CalendarDays size={16} />
          <span>{today}</span>
        </div>

        <span className="admin-badge">
          <ShieldCheck size={15} />
          {user.role || "Staff"} Panel
        </span>

        <div className="me-notification-wrapper">
          <PortalNotifications role="admin" />
        </div>

        <div className="me-header-profile-wrapper" ref={profileRef}>
          <button
            type="button"
            className="header-profile"
            onClick={() => {
              setProfileOpen(value => !value);
              setSearchOpen(false);
            }}
            aria-expanded={profileOpen}
            aria-label="Account menu"
          >
            <div className="header-avatar">{initials || "ME"}</div>

            <div className="me-header-user-info">
              <strong>{name}</strong>
              <span>{user.role || "Staff"}</span>
            </div>

            <ChevronDown size={16} />
          </button>

          {profileOpen && (
            <div className="me-profile-dropdown">
              <div className="me-profile-dropdown-top">
                <div className="header-avatar">{initials || "ME"}</div>
                <div>
                  <strong>{name}</strong>
                  <span>{user.email || "Mumbai Express Staff"}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  navigate("/administration");
                  setProfileOpen(false);
                }}
              >
                <UserRound size={17} />
                Administration
              </button>

              <button
                type="button"
                onClick={() => {
                  navigate("/administration");
                  setProfileOpen(false);
                }}
              >
                <Settings size={17} />
                Company Settings
              </button>

              <div className="me-dropdown-divider" />

              <button
                type="button"
                className="me-dropdown-logout"
                onClick={logout}
              >
                <LogOut size={17} />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
