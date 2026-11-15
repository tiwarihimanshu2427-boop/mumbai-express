
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Truck,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  UserRound,
  Building2
} from "lucide-react";

import "./UnifiedLogin.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

export default function Login() {
  const navigate = useNavigate();

  const [portal, setPortal] = useState("admin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function changePortal(value) {
    setPortal(value);
    setEmail("");
    setPassword("");
    setError("");
  }

  async function handleLogin(e) {
    e.preventDefault();

    if (loading) return;

    setLoading(true);
    setError("");

    try {
      const endpoint =
        portal === "admin"
          ? "/api/auth/login"
          : "/api/client/login";

      const response = await fetch(
        `${API_URL}${endpoint}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            password
          })
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        if (response.status === 429) {
          throw new Error(
            "Too many login attempts. Please try again later."
          );
        }

        throw new Error(
          data.message || "Invalid email or password."
        );
      }

      if (!data.token) {
        throw new Error("Authentication token missing.");
      }

      if (portal === "admin") {
        sessionStorage.setItem("me_token", data.token);

        sessionStorage.setItem(
          "me_user",
          JSON.stringify(data.user || {})
        );

        navigate("/dashboard", { replace: true });
      } else {
        sessionStorage.setItem(
          "me_client_token",
          data.token
        );

        sessionStorage.setItem(
          "me_client_user",
          JSON.stringify(data.client || {})
        );

        navigate("/client/dashboard", {
          replace: true
        });
      }
    } catch (err) {
      setError(
        err instanceof TypeError
          ? "Cannot connect to backend server."
          : err.message || "Login failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="unified-login">
      <div className="unified-login-left">

        <div className="unified-login-content">

          <div className="unified-brand">
            <div className="unified-brand-icon">
              <Truck size={30} />
            </div>
            <div>
              <h2>MUMBAI EXPRESS</h2>
              <p>COURIER & LOGISTICS MANAGEMENT</p>
            </div>
          </div>

          <div className="unified-login-heading">
            <span className="unified-eyebrow">
              <ShieldCheck size={15} />
              SECURE LOGIN PORTAL
            </span>

            <h1>Welcome Back</h1>

            <p>
              Access your logistics workspace securely.
            </p>
          </div>

          <div className="unified-portal-switch">
            <button
              type="button"
              className={
                portal === "admin" ? "active" : ""
              }
              onClick={() => changePortal("admin")}
            >
              <Building2 size={18} />
              Admin Login
            </button>

            <button
              type="button"
              className={
                portal === "client" ? "active" : ""
              }
              onClick={() => changePortal("client")}
            >
              <UserRound size={18} />
              Client Login
            </button>
          </div>

          {error && (
            <div className="unified-login-error" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin}>
            <label htmlFor="login-email">
              Email Address
            </label>

            <div className="unified-input">
              <Mail size={19} />
              <input
                id="login-email"
                type="email"
                placeholder={
                  portal === "admin"
                    ? "Enter admin email"
                    : "Enter client email"
                }
                value={email}
                onChange={(e) =>
                  setEmail(e.target.value)
                }
                autoComplete="email"
                required
              />
            </div>

            <label htmlFor="login-password">
              Password
            </label>

            <div className="unified-input">
              <LockKeyhole size={19} />

              <input
                id="login-password"
                type={
                  showPassword ? "text" : "password"
                }
                placeholder="Enter password"
                value={password}
                onChange={(e) =>
                  setPassword(e.target.value)
                }
                autoComplete="current-password"
                required
              />

              <button
                type="button"
                className="unified-eye"
                onClick={() =>
                  setShowPassword(!showPassword)
                }
                aria-label={
                  showPassword
                    ? "Hide password"
                    : "Show password"
                }
              >
                {showPassword ? (
                  <EyeOff size={19} />
                ) : (
                  <Eye size={19} />
                )}
              </button>
            </div>

            <button
              type="submit"
              className="unified-submit"
              disabled={loading}
            >
              {loading ? "Signing In..." : "Sign In"}
              {!loading && <ArrowRight size={19} />}
            </button>
          </form>

          {portal === "client" && (
            <p className="unified-register">
              New client?{" "}
              <Link to="/client/register">
                Create Account
              </Link>
            </p>
          )}

          <p className="unified-security">
            <ShieldCheck size={15} />
            Authorized Mumbai Express access only
          </p>
        </div>
      </div>

      <div className="unified-login-right">
        <div className="unified-hero">
          <div className="unified-hero-icon">
            <Truck size={56} />
          </div>

          <h1>
            Smarter Logistics.
            <br />
            Better Delivery.
          </h1>

          <p>
            One platform for bookings, tracking,
            accounts, branches and customer support.
          </p>

          <div className="unified-hero-tag">
            <ShieldCheck size={17} />
            Mumbai Express Secure Workspace
          </div>
        </div>
      </div>
    </div>
  );
}
