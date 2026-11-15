
import { Link, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CreditCard,
  Headphones,
  MapPin,
  Receipt,
  Settings,
  Wallet,
  Building2,
  Wrench
} from "lucide-react";

import "./clientFeaturePage.css";

const features = {
  "/client/tracking": {
    title: "Track Shipment",
    subtitle: "Track your Mumbai Express courier bookings.",
    icon: MapPin,
    description:
      "Search and tracking tools will be available here once connected to the shipment tracking service."
  },
  "/client/pickups": {
    title: "Pickup Requests",
    subtitle: "Manage courier pickup requests.",
    icon: CalendarClock,
    description:
      "Schedule pickups, view requests and check pickup statuses once the pickup module is connected."
  },
  "/client/invoices": {
    title: "Invoices & Billing",
    subtitle: "Manage your shipping invoices.",
    icon: Receipt,
    description:
      "View invoices and billing records once the billing module is connected."
  },
  "/client/wallet": {
    title: "My Wallet",
    subtitle: "Manage your courier wallet.",
    icon: Wallet,
    description:
      "Wallet balance, transactions and recharge functionality will appear after the wallet backend is implemented."
  },
  "/client/payments": {
    title: "Payment History",
    subtitle: "Review your payment transactions.",
    icon: CreditCard,
    description:
      "Your verified payment records will appear here after payment integration."
  },
  "/client/support": {
    title: "Support Tickets",
    subtitle: "Get assistance with your shipments.",
    icon: Headphones,
    description:
      "Create and manage support tickets once the support system is connected."
  },
  "/client/profile": {
    title: "Company Profile",
    subtitle: "Manage your business information.",
    icon: Building2,
    description:
      "View and update your registered company details once profile management is enabled."
  },
  "/client/settings": {
    title: "Account Settings",
    subtitle: "Manage your client account preferences.",
    icon: Settings,
    description:
      "Account preferences and security settings will be available here."
  }
};

export default function ClientFeaturePage() {
  const { pathname } = useLocation();

  const feature = features[pathname];

  if (!feature) {
    return (
      <div className="cfp-page">
        <h2>Page not found</h2>
        <Link to="/client/dashboard">Back to Dashboard</Link>
      </div>
    );
  }

  const Icon = feature.icon;

  return (
    <div className="cfp-page">
      <Link to="/client/dashboard" className="cfp-back">
        <ArrowLeft size={16} />
        Dashboard
      </Link>

      <div className="cfp-heading">
        <div className="cfp-icon">
          <Icon size={26} />
        </div>

        <div>
          <h1>{feature.title}</h1>
          <p>{feature.subtitle}</p>
        </div>
      </div>

      <div className="cfp-card">
        <div className="cfp-illustration">
          <Wrench size={36} />
        </div>

        <span className="cfp-label">MODULE SETUP PENDING</span>

        <h2>{feature.title}</h2>

        <p>{feature.description}</p>

        <Link
          to="/client/dashboard"
          className="cfp-primary"
        >
          Go to Dashboard
          <ArrowRight size={17} />
        </Link>
      </div>
    </div>
  );
}
