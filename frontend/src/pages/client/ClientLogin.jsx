
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import {
  Truck,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck
} from "lucide-react";

import "./clientPortal.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

export default function ClientLogin() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const existingToken = sessionStorage.getItem("me_client_token");

  if (existingToken) {
    return <Navigate to="/client/dashboard" replace />;
  }

  async function handleLogin(event) {
    event.preventDefault();

    if (loading) return;

    setError("");
    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/api/client/login`,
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
        throw new Error(
          "Client login token was not received."
        );
      }

      sessionStorage.setItem("me_client_token", data.token);

      sessionStorage.setItem(
        "me_client_user",
        JSON.stringify(data.client || {})
      );

      navigate("/client/dashboard", {
        replace: true
      });
    } catch (err) {
      setError(
        err instanceof TypeError
          ? "Unable to connect to the server. Check backend."
          : err.message || "Login failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="client-auth-page">
      <div className="client-auth-card">

        <div className="client-auth-brand">
          <div className="client-auth-logo">
            <Truck size={27} />
          </div>

          <div>
            <h2>MUMBAI EXPRESS</h2>
            <p>CLIENT PORTAL</p>
          </div>
        </div>

        <div className="client-auth-heading">
          <span className="client-auth-eyebrow">
            <ShieldCheck size={15} />
            SECURE CLIENT ACCESS
          </span>

          <h1>Welcome Back</h1>

          <p>
            Sign in to your Mumbai Express
            logistics workspace.
          </p>
        </div>

        {error && (
          <div className="client-auth-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin}>

          <label htmlFor="client-email">
            Email Address
          </label>

          <div className="client-input-wrap">
            <Mail size={18} />

            <input
              id="client-email"
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <label htmlFor="client-password">
            Password
          </label>

          <div className="client-input-wrap">
            <LockKeyhole size={18} />

            <input
              id="client-password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />

            <button
              type="button"
              className="client-password-toggle"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={
                showPassword
                  ? "Hide password"
                  : "Show password"
              }
            >
              {showPassword ? (
                <EyeOff size={18} />
              ) : (
                <Eye size={18} />
              )}
            </button>
          </div>

          <button
            type="submit"
            className="client-auth-submit"
            disabled={loading}
          >
            {loading ? "Signing In..." : "Sign In"}

            {!loading && <ArrowRight size={18} />}
          </button>

        </form>

        <p className="client-auth-footer">
          Don't have an account?{" "}
          <Link to="/client/register">
            Create Account
          </Link>
        </p>

        <p className="client-auth-footer">
          Staff member?{" "}
          <Link to="/login">
            Staff Login
          </Link>
        </p>

      </div>
    </div>
  );
}
