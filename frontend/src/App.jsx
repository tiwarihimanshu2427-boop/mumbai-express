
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

// ADMIN CLIENT MANAGEMENT
import AdminClients from "./pages/client/AdminClients";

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

        {/* =================================
            LOGIN & REGISTRATION
        ================================= */}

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

            {/* CLIENT DEFAULT */}
            <Route
              path="/client"
              element={
                <Navigate
                  to="/client/dashboard"
                  replace
                />
              }
            />

            {/* DASHBOARD */}
            <Route
              path="/client/dashboard"
              element={<ClientDashboard />}
            />

            {/* CREATE BOOKING */}
            <Route
              path="/client/bookings/new"
              element={<ClientNewBooking />}
            />

            {/* MY SHIPMENTS */}
            <Route
              path="/client/shipments"
              element={<ClientShipments />}
            />

            {/* SHIPMENT DETAILS */}
            <Route
              path="/client/shipments/:awb"
              element={<ClientBookingDetails />}
            />

            {/* TRACK SHIPMENT */}
            <Route
              path="/client/tracking"
              element={<ClientTracking />}
            />

            {/* PICKUP REQUESTS */}
            <Route
              path="/client/pickups"
              element={<ClientPickups />}
            />

            {/* INVOICES & BILLING */}
            <Route
              path="/client/invoices"
              element={<ClientInvoices />}
            />

            {/* WALLET */}
            <Route
              path="/client/wallet"
              element={<ClientWallet />}
            />

            {/* PAYMENT HISTORY */}
            <Route
              path="/client/payments"
              element={<ClientPayments />}
            />

            {/* SUPPORT TICKETS */}
            <Route
              path="/client/support"
              element={<ClientSupport />}
            />

            {/* COMPANY PROFILE */}
            <Route
              path="/client/profile"
              element={<ClientProfile />}
            />

            {/* SETTINGS */}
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

            {/* ADMIN DEFAULT */}
            <Route
              path="/"
              element={
                <Navigate
                  to="/dashboard"
                  replace
                />
              }
            />

            {/* ADMIN DASHBOARD */}
            <Route
              path="/dashboard"
              element={<Dashboard />}
            />

            {/* NEW BOOKING */}
            <Route
              path="/bookings/new"
              element={<NewBooking />}
            />

            {/* ALL BOOKINGS */}
            <Route
              path="/bookings"
              element={<AllBookings />}
            />

            {/* POD */}
            <Route
              path="/pod"
              element={<POD />}
            />

            {/* EXPENSES */}
            <Route
              path="/expenses"
              element={<Expenses />}
            />

            {/* REPORTS */}
            <Route
              path="/reports"
              element={<Reports />}
            />

            {/* QUOTATIONS */}
            <Route
              path="/quotations"
              element={<Quotations />}
            />

            {/* ACCOUNTS */}
            <Route
              path="/accounts"
              element={<Accounts />}
            />

            {/* SUPPORT */}
            <Route
              path="/support"
              element={<Support />}
            />

            {/* ADMINISTRATION */}
            <Route
              path="/administration"
              element={<Administration />}
            />

            {/* CLIENT MANAGEMENT */}
            <Route
              path="/administration/clients"
              element={<AdminClients />}
            />

            {/* TRACKING */}
            <Route
              path="/tracking"
              element={<Tracking />}
            />

            {/* WALLET */}
            <Route
              path="/wallet"
              element={<Wallet />}
            />

            {/* COURIERS */}
            <Route
              path="/couriers"
              element={<Couriers />}
            />

          </Route>
        </Route>

        {/* =================================
            UNKNOWN ROUTES
        ================================= */}

        <Route
          path="*"
          element={<Navigate to="/login" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
}
