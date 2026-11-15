
import { Navigate, Outlet, useLocation } from "react-router-dom";

export default function ClientProtectedRoute() {
  const location = useLocation();

  const token = sessionStorage.getItem("me_client_token");

  if (!token) {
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
