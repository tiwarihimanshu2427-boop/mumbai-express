import { Navigate, Outlet } from "react-router-dom";
import { useEffect, useState } from "react";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

export default function ProtectedRoute() {
  const [status, setStatus] = useState("checking");

  useEffect(() => {
    const controller = new AbortController();

    async function verifyLogin() {
      const token = sessionStorage.getItem("me_token");

      if (!token) {
        setStatus("unauthorized");
        return;
      }

      try {
        const response = await fetch(`${API_URL}/api/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`
          },
          signal: controller.signal
        });

        if (!response.ok) {
          throw new Error("Session invalid");
        }

        const result = await response.json();

        if (!result.success) {
          throw new Error("Session invalid");
        }

        setStatus("authorized");
      } catch (error) {
        if (error.name === "AbortError") return;

        sessionStorage.removeItem("me_token");
        sessionStorage.removeItem("me_user");
        setStatus("unauthorized");
      }
    }

    verifyLogin();

    return () => controller.abort();
  }, []);

  if (status === "checking") {
    return <div style={{ padding: 40 }}>Checking login...</div>;
  }

  if (status === "unauthorized") {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}