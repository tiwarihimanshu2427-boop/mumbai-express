
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Truck, Building2, UserRound, Mail,
  Phone, LockKeyhole, ArrowRight
} from "lucide-react";
import "./clientPortal.css";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const emptyForm = {
  company_name: "",
  contact_name: "",
  email: "",
  phone: "",
  password: ""
};

export default function ClientRegister() {
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function update(e) {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  }

  async function handleRegister(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const response = await fetch(`${API}/api/client/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_name: form.company_name.trim(),
          contact_name: form.contact_name.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim(),
          password: form.password
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Registration failed");
      }

      setSuccess(
        "Account created successfully! Your registration is pending administrator approval. You can log in once approved."
      );

      setForm(emptyForm);
    } catch (err) {
      setError(err.message || "Unable to register");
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
            <p>CLIENT REGISTRATION</p>
          </div>
        </div>

        <div className="client-auth-heading">
          <h1>Create Account</h1>
          <p>Register your business with Mumbai Express.</p>
        </div>

        {error && (
          <div className="client-auth-error" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="client-auth-success" role="status">
            {success}
          </div>
        )}

        <form onSubmit={handleRegister}>
          <label htmlFor="company_name">Company Name</label>
          <div className="client-input-wrap">
            <Building2 size={18} />
            <input
              id="company_name"
              name="company_name"
              placeholder="Company name"
              value={form.company_name}
              onChange={update}
              required
            />
          </div>

          <label htmlFor="contact_name">Contact Person</label>
          <div className="client-input-wrap">
            <UserRound size={18} />
            <input
              id="contact_name"
              name="contact_name"
              placeholder="Full name"
              value={form.contact_name}
              onChange={update}
              required
            />
          </div>

          <label htmlFor="email">Email Address</label>
          <div className="client-input-wrap">
            <Mail size={18} />
            <input
              id="email"
              name="email"
              type="email"
              placeholder="company@example.com"
              value={form.email}
              onChange={update}
              required
            />
          </div>

          <label htmlFor="phone">Phone Number</label>
          <div className="client-input-wrap">
            <Phone size={18} />
            <input
              id="phone"
              name="phone"
              type="tel"
              placeholder="Mobile number"
              value={form.phone}
              onChange={update}
              required
            />
          </div>

          <label htmlFor="password">Password</label>
          <div className="client-input-wrap">
            <LockKeyhole size={18} />
            <input
              id="password"
              name="password"
              type="password"
              placeholder="Minimum 12 characters"
              value={form.password}
              onChange={update}
              minLength={12}
              required
            />
          </div>

          <button
            type="submit"
            className="client-auth-submit"
            disabled={loading}
          >
            {loading ? "Creating Account..." : "Create Account"}
            {!loading && <ArrowRight size={18} />}
          </button>
        </form>

        <p className="client-auth-footer">
          Already registered?{" "}
          <Link to="/client/login">Sign In</Link>
        </p>
      </div>
    </div>
  );
}
