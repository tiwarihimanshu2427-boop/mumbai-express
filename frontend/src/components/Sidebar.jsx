import { useEffect, useState } from "react";
import {
  NavLink,
  useLocation,
  useNavigate
} from "react-router-dom";

import {
  LayoutDashboard,
  PlusCircle,
  ClipboardList,
  FileCheck2,
  Wallet,
  BarChart3,
  FileText,
  Landmark,
  Headphones,
  Settings,
  Truck,
  MapPin,
  Building2,
  Package,
  ChevronDown,
  X,
  LogOut,
  ShieldCheck,
  ArrowUpRight,
  Users,
  Contact,
  Receipt,
  BookOpen
} from "lucide-react";

import "./premium-navigation.css";

const menuGroups = [
  {
    label: "WORKSPACE",
    items: [
      {
        name: "Dashboard",
        path: "/dashboard",
        icon: LayoutDashboard
      },
      {
        name: "Bookings",
        icon: Package,
        children: [
          {
            name: "New Booking",
            path: "/bookings/new",
            icon: PlusCircle
          },
          {
            name: "All Bookings",
            path: "/bookings",
            icon: ClipboardList
          },
          {
            name: "POD",
            path: "/pod",
            icon: FileCheck2
          },
          {
            name: "Expenses",
            path: "/expenses",
            icon: Wallet
          },
          {
            name: "Reports",
            path: "/reports",
            icon: BarChart3
          }
        ]
      },
      {
        name: "Quotations",
        path: "/quotations",
        icon: FileText
      },
      {
        name: "Accounts",
        icon: Landmark,
        children: [
          {
            name: "Accounts Overview",
            path: "/accounts",
            icon: LayoutDashboard
          },
          {
            name: "Clients",
            path: "/accounts/clients",
            icon: Users,
            adminOnly: true
          },
          {
            name: "Receivers",
            path: "/accounts/receivers",
            icon: Contact
          },
          {
            name: "Client Invoices",
            path: "/accounts/invoices",
            icon: Receipt
          },
          {
            name: "Client Ledger",
            path: "/accounts/ledger",
            icon: BookOpen
          }
        ]
      },
      {
        name: "Customer Support",
        path: "/support",
        icon: Headphones
      },
      {
        name: "Master Setup",
        icon: Settings,
        adminOnly: true,
        children: [
          {
            name: "Branch Master",
            path: "/master/branches",
            icon: Building2
          },
          {
            name: "Courier Master",
            path: "/master/couriers",
            icon: Truck
          },
          {
            name: "Service Master",
            path: "/master/services",
            icon: Package
          },
          {
            name: "Rate Master",
            path: "/master/rates",
            icon: BarChart3
          },
          {
            name: "Zone Master",
            path: "/master/zones",
            icon: MapPin
          },
          {
            name: "Pincode Master",
            path: "/master/pincodes",
            icon: MapPin
          },
          {
            name: "Package Type",
            path: "/master/package-types",
            icon: Package
          },
          {
            name: "Payment Mode",
            path: "/master/payment-modes",
            icon: Wallet
          },
          {
            name: "User Management",
            path: "/master/users",
            icon: Users
          },
          {
            name: "Roles & Permissions",
            path: "/master/roles",
            icon: ShieldCheck
          },
          {
            name: "Company Settings",
            path: "/master/company",
            icon: Settings
          }
        ]
      },
      {
        name: "Administration",
        path: "/administration",
        icon: Settings
      },
      {
        name: "Client Management",
        path: "/administration/clients",
        icon: Users,
        adminOnly: true
      }
    ]
  },
  {
    label: "LOGISTICS",
    items: [
      {
        name: "Tracking",
        path: "/tracking",
        icon: MapPin
      },
      {
        name: "Wallet",
        path: "/wallet",
        icon: Wallet
      },
      {
        name: "Courier Partners",
        path: "/couriers",
        icon: Building2
      }
    ]
  }
];

function getCurrentUser() {
  try {
    return JSON.parse(
      sessionStorage.getItem("me_user") || "{}"
    );
  } catch {
    return {};
  }
}

function isPathActive(pathname, path) {
  return (
    pathname === path ||
    pathname.startsWith(`${path}/`)
  );
}

export default function Sidebar({ open, close }) {
  const location = useLocation();
  const navigate = useNavigate();

  const [user] = useState(getCurrentUser);

  const isAdmin = user.role === "Administrator";

  const [expandedMenus, setExpandedMenus] =
    useState({});

  useEffect(() => {
    setExpandedMenus((previous) => {
      const next = { ...previous };

      menuGroups.forEach((group) => {
        group.items.forEach((item) => {
          if (!item.children) return;

          const active = item.children.some(
            (child) =>
              (!child.adminOnly || isAdmin) &&
              isPathActive(
                location.pathname,
                child.path
              )
          );

          if (active) {
            next[item.name] = true;
          }
        });
      });

      return next;
    });
  }, [location.pathname, isAdmin]);

  function toggleMenu(name) {
    setExpandedMenus((previous) => ({
      ...previous,
      [name]: !previous[name]
    }));
  }

  const handleClose = () => {
    if (typeof close === "function") {
      close();
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem("me_token");
    sessionStorage.removeItem("me_user");

    navigate("/login", { replace: true });

    handleClose();
  };

  const userName = user.name || "Administrator";

  const initials = userName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <aside
      className={`sidebar me-premium-sidebar ${
        open ? "sidebar-open" : ""
      }`}
    >
      {/* BRAND */}

      <div className="sidebar-brand">
        <div className="brand-logo">
          <Truck size={26} strokeWidth={2.2} />
        </div>

        <div className="brand-info">
          <h2>MUMBAI EXPRESS</h2>
          <p>LOGISTICS MANAGEMENT</p>
        </div>

        <button
          type="button"
          className="sidebar-close"
          onClick={handleClose}
          aria-label="Close sidebar"
        >
          <X size={20} />
        </button>
      </div>

      {/* WORKSPACE CARD */}

      <div className="me-sidebar-workspace">
        <div className="me-workspace-icon">
          <Building2 size={18} />
        </div>

        <div className="me-workspace-details">
          <strong>Mumbai Express</strong>
          <span>Business Workspace</span>
        </div>

        <ShieldCheck
          size={17}
          className="me-workspace-check"
        />
      </div>

      {/* SIDEBAR MENU */}

      <div className="sidebar-scroll">
        {menuGroups.map((group) => (
          <div
            className="menu-group"
            key={group.label}
          >
            <div className="menu-label">
              {group.label}
            </div>

            <nav
              className="sidebar-menu"
              aria-label={group.label}
            >
              {group.items
                .filter(
                  (item) =>
                    !item.adminOnly || isAdmin
                )
                .map((item) => {
                  const Icon = item.icon;

                  if (item.children) {
                    const children =
                      item.children.filter(
                        (child) =>
                          !child.adminOnly || isAdmin
                      );

                    const active = children.some(
                      (child) =>
                        isPathActive(
                          location.pathname,
                          child.path
                        )
                    );

                    const expanded =
                      Boolean(expandedMenus[item.name]);

                    const submenuId =
                      `${item.name.toLowerCase().replace(/\s+/g, "-")}-submenu`;

                    return (
                      <div
                        className="me-sidebar-dropdown"
                        key={item.name}
                      >
                        <button
                          type="button"
                          className={`menu-item me-sidebar-toggle ${
                            active ? "active" : ""
                          }`}
                          onClick={() =>
                            toggleMenu(item.name)
                          }
                          aria-expanded={expanded}
                          aria-controls={submenuId}
                        >
                          <Icon
                            size={19}
                            strokeWidth={1.9}
                          />

                          <span>{item.name}</span>

                          <ChevronDown
                            size={16}
                            className={`me-sidebar-arrow ${
                              expanded
                                ? "expanded"
                                : ""
                            }`}
                          />
                        </button>

                        {expanded && (
                          <div
                            className="me-sidebar-submenu"
                            id={submenuId}
                          >
                            {children.map((child) => {
                              const ChildIcon =
                                child.icon;

                              return (
                                <NavLink
                                  key={child.path}
                                  to={child.path}
                                  end
                                  onClick={handleClose}
                                  className={({ isActive }) =>
                                    `me-sidebar-subitem ${
                                      isActive
                                        ? "active"
                                        : ""
                                    }`
                                  }
                                >
                                  <ChildIcon
                                    size={16}
                                    strokeWidth={1.9}
                                  />

                                  <span>
                                    {child.name}
                                  </span>
                                </NavLink>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }

                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end
                      onClick={handleClose}
                      className={({ isActive }) =>
                        `menu-item ${
                          isActive ? "active" : ""
                        }`
                      }
                    >
                      <Icon
                        size={19}
                        strokeWidth={1.9}
                      />

                      <span>{item.name}</span>
                    </NavLink>
                  );
                })}
            </nav>
          </div>
        ))}
      </div>

      {/* SIDEBAR BOTTOM */}

      <div className="me-sidebar-bottom">
        <div className="me-sidebar-help">
          <div className="me-help-icon">
            <Headphones size={18} />
          </div>

          <div>
            <strong>Need Assistance?</strong>
            <span>Support center</span>
          </div>

          <NavLink
            to="/support"
            onClick={handleClose}
            aria-label="Open support center"
          >
            <ArrowUpRight size={18} />
          </NavLink>
        </div>

        {/* USER PROFILE */}

        <div className="sidebar-footer">
          <div className="user-avatar">
            {initials || "ME"}
          </div>

          <div className="user-details">
            <strong>{userName}</strong>

            <p>
              {user.role || "Staff"} Account
            </p>
          </div>

          <button
            type="button"
            className="me-sidebar-logout"
            onClick={handleLogout}
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </aside>
  );
}
