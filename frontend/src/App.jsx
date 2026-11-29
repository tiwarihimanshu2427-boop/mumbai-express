import BranchMaster from "./pages/master/BranchMaster";
import CourierMaster from "./pages/master/CourierMaster";
import ServiceMaster from "./pages/master/ServiceMaster";
import RateMaster from "./pages/master/RateMaster";
import ZoneMaster from "./pages/master/ZoneMaster";
import PincodeMaster from "./pages/master/PincodeMaster";
import PackageType from "./pages/master/PackageType";
import PaymentMode from "./pages/master/PaymentMode";
import UserManagement from "./pages/master/UserManagement";
import RolesPermissions from "./pages/master/RolesPermissions";
import CompanySettings from "./pages/master/CompanySettings";

import {
  BrowserRouter,
  Navigate,
  Route,
  Routes
} from "react-router-dom";

// =====================================
// ADMIN LAYOUT & AUTH
// =====================================

import MainLayout from "./layouts/MainLayout";
import ProtectedRoute from "./components/ProtectedRoute";

// =====================================
// ADMIN PAGES
// =====================================

import Login from "./pages/Login";
import Dashboard from "./pages/dashboard/Dashboard";
import NewBooking from "./pages/bookings/NewBooking";
import AllBookings from "./pages/bookings/AllBookings";
import POD from "./pages/POD";
import Expenses from "./pages/Expenses";
import Reports from "./pages/Reports";
import Quotations from "./pages/Quotations";
import Accounts from "./pages/Accounts";
import Support from "./pages/Support";
import Administration from "./pages/Administration";
import Tracking from "./pages/Tracking";
import Wallet from "./pages/Wallet";
import Couriers from "./pages/Couriers";

// =====================================
// ADMIN ACCOUNTS PAGES
// =====================================

import AdminClients from "./pages/client/AdminClients";
import Receivers from "./pages/accounts/Receivers";
import AdminClientInvoices from "./pages/accounts/ClientInvoices";
import ClientLedger from "./pages/accounts/ClientLedger";

// =====================================
// CLIENT AUTHENTICATION
// =====================================

import ClientRegister from "./pages/client/ClientRegister";
import ClientProtectedRoute from "./pages/client/ClientProtectedRoute";

// =====================================
// CLIENT LAYOUT
// =====================================

import ClientLayout from "./pages/client/ClientLayout";

// =====================================
// CLIENT MAIN PAGES
// =====================================

import ClientDashboard from "./pages/client/ClientDashboard";
import ClientNewBooking from "./pages/client/ClientNewBooking";
import ClientShipments from "./pages/client/ClientShipments";
import ClientBookingDetails from "./pages/client/ClientBookingDetails";
import ClientTracking from "./pages/client/ClientTracking";

// =====================================
// CLIENT PICKUP & FINANCE
// =====================================

import ClientPickups from "./pages/client/ClientPickups";
import ClientInvoices from "./pages/client/ClientInvoices";
import ClientWallet from "./pages/client/ClientWallet";
import ClientPayments from "./pages/client/ClientPayments";

// =====================================
// CLIENT SUPPORT & ACCOUNT
// =====================================

import ClientSupport from "./pages/client/ClientSupport";
import ClientProfile from "./pages/client/ClientProfile";
import ClientSettings from "./pages/client/ClientSettings";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* LOGIN & REGISTRATION */}

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/client/login"
          element={<Navigate to="/login" replace />}
        />

        <Route
          path="/client/register"
          element={<ClientRegister />}
        />

        {/* =================================
            CLIENT PROTECTED PORTAL
        ================================= */}

        <Route element={<ClientProtectedRoute />}>
          <Route element={<ClientLayout />}>

            <Route
              path="/client"
              element={
                <Navigate
                  to="/client/dashboard"
                  replace
                />
              }
            />

            <Route
              path="/client/dashboard"
              element={<ClientDashboard />}
            />

            <Route
              path="/client/bookings/new"
              element={<ClientNewBooking />}
            />

            <Route
              path="/client/shipments"
              element={<ClientShipments />}
            />

            <Route
              path="/client/shipments/:awb"
              element={<ClientBookingDetails />}
            />

            <Route
              path="/client/tracking"
              element={<ClientTracking />}
            />

            <Route
              path="/client/pickups"
              element={<ClientPickups />}
            />

            <Route
              path="/client/invoices"
              element={<ClientInvoices />}
            />

            <Route
              path="/client/wallet"
              element={<ClientWallet />}
            />

            <Route
              path="/client/payments"
              element={<ClientPayments />}
            />

            <Route
              path="/client/support"
              element={<ClientSupport />}
            />

            <Route
              path="/client/profile"
              element={<ClientProfile />}
            />

            <Route
              path="/client/settings"
              element={<ClientSettings />}
            />

          </Route>
        </Route>

        {/* =================================
            ADMIN PROTECTED PORTAL
        ================================= */}

        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>

            <Route
              path="/"
              element={
                <Navigate
                  to="/dashboard"
                  replace
                />
              }
            />

            <Route
              path="/dashboard"
              element={<Dashboard />}
            />

            <Route
              path="/bookings/new"
              element={<NewBooking />}
            />

            <Route
              path="/bookings"
              element={<AllBookings />}
            />

            <Route
              path="/pod"
              element={<POD />}
            />

            <Route
              path="/expenses"
              element={<Expenses />}
            />

            <Route
              path="/reports"
              element={<Reports />}
            />

            <Route
              path="/quotations"
              element={<Quotations />}
            />

            {/* =================================
                ACCOUNTS DROPDOWN ROUTES
            ================================= */}

            <Route
              path="/accounts"
              element={<Accounts />}
            />

            <Route path="/master/branches" element={<BranchMaster />} />
            <Route path="/master/couriers" element={<CourierMaster />} />
            <Route path="/master/services" element={<ServiceMaster />} />
            <Route path="/master/rates" element={<RateMaster />} />
            <Route path="/master/zones" element={<ZoneMaster />} />
            <Route path="/master/pincodes" element={<PincodeMaster />} />
            <Route path="/master/package-types" element={<PackageType />} />
            <Route path="/master/payment-modes" element={<PaymentMode />} />
            <Route path="/master/users" element={<UserManagement />} />
            <Route path="/master/roles" element={<RolesPermissions />} />
            <Route path="/master/company" element={<CompanySettings />} />

            <Route
              path="/accounts/clients"
              element={<AdminClients />}
            />

            <Route
              path="/accounts/receivers"
              element={<Receivers />}
            />

            <Route
              path="/accounts/invoices"
              element={<AdminClientInvoices />}
            />

            <Route
              path="/accounts/ledger"
              element={<ClientLedger />}
            />

            {/* =================================
                OTHER ADMIN ROUTES
            ================================= */}

            <Route
              path="/support"
              element={<Support />}
            />

            <Route
              path="/administration"
              element={<Administration />}
            />

            <Route
              path="/administration/clients"
              element={<AdminClients />}
            />

            <Route
              path="/tracking"
              element={<Tracking />}
            />

            <Route
              path="/wallet"
              element={<Wallet />}
            />

            <Route
              path="/couriers"
              element={<Couriers />}
            />

          </Route>
        </Route>

        {/* UNKNOWN ROUTES */}

        <Route
          path="*"
          element={<Navigate to="/login" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
}
