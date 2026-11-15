import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

export default function ClientProtectedRoute() {
  const location = useLocation();
  const [status, setStatus] = useState("checking");

  useEffect(() => {
    const controller = new AbortController();

    async function verify() {
      const token = sessionStorage.getItem("me_client_token");

      if (!token) {
        setStatus("unauthorized");
        return;
      }

      try {
        const response = await fetch(`${API}/api/client/me`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal
        });

        if (!response.ok) {
          throw new Error("Session invalid");
        }

        const data = await response.json();

        if (!data.success || data.client?.status !== "active") {
          throw new Error("Client account inactive");
        }

        if (!controller.signal.aborted) {
          setStatus("authorized");
        }
      } catch (error) {
        if (controller.signal.aborted) return;

        sessionStorage.removeItem("me_client_token");
        sessionStorage.removeItem("me_client_user");
        setStatus("unauthorized");
      }
    }

    verify();
    return () => controller.abort();
  }, []);

  if (status === "checking") {
    return (
      <div style={{ padding: 40 }}>
        Verifying Mumbai Express session...
      </div>
    );
  }

  if (status === "unauthorized") {
    return (
      <Navigate
        to="/client/login"
        state={{ from: location }}
        replace
      />
    );
  }

  return <Outlet />;
}
