
import { Link } from "react-router-dom";
import { Users, ArrowLeft } from "lucide-react";

export default function AdminClients() {
  return (
    <div style={{ padding: "28px" }}>
      <h1>Client Management</h1>

      <p style={{ color: "#64748b" }}>
        Manage Mumbai Express client accounts,
        approvals and customer information.
      </p>

      <div
        style={{
          background: "#fff",
          border: "1px solid #e2e8f0",
          borderRadius: "16px",
          padding: "40px",
          textAlign: "center",
          marginTop: "25px"
        }}
      >
        <Users size={42} color="#5947ef" />

        <h2>Client Management</h2>

        <p>
          Client management dashboard will appear here.
        </p>

        <Link to="/administration">
          <ArrowLeft size={16} style={{ verticalAlign: "middle" }} />
          {" "}Back to Administration
        </Link>
      </div>
    </div>
  );
}
