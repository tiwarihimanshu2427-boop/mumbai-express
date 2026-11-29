
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  Users,
  ShieldCheck,
  Settings,
  Plus,
  Search,
  Pencil,
  Trash2,
  Save,
  X,
  RefreshCw,
  MapPin,
  Mail,
  Phone,
  CheckCircle2,
  UserCog,
  AlertCircle
} from "lucide-react";

import {
  getAdministration,
  createBranch,
  updateBranch,
  deleteBranch,
  createStaff,
  updateStaff,
  deleteStaff,
  saveCompanySettings
} from "../utils/administrationStorage";

import "./administration.css";

const ROLES = [
  "Administrator",
  "Branch Manager",
  "Booking Staff",
  "Operations Staff",
  "Accounts Staff",
  "Support Staff",
  "Viewer"
];

const DEFAULT_COMPANY = {
  name: "MUMBAI EXPRESS",
  email: "",
  phone: "",
  gstin: "",
  address: "",
  website: "",
  currency: "INR"
};

const emptyBranch = () => ({
  name: "",
  city: "",
  state: "",
  pincode: "",
  phone: "",
  address: "",
  status: "Active"
});

const emptyStaff = () => ({
  name: "",
  email: "",
  phone: "",
  role: "Booking Staff",
  branchId: "",
  status: "Active"
});

function formatDate(value) {
  if (!value) return "â€”";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "â€”"
    : date.toLocaleDateString("en-IN");
}

export default function Administration({ initialTab = "branches" }) {
  const [activeTab, setActiveTab] = useState(initialTab);

  const [branches, setBranches] = useState([]);
  const [staff, setStaff] = useState([]);
  const [company, setCompany] = useState(DEFAULT_COMPANY);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");

  const [showBranchForm, setShowBranchForm] = useState(false);
  const [editingBranchId, setEditingBranchId] = useState(null);
  const [branchForm, setBranchForm] = useState(emptyBranch);

  const [showStaffForm, setShowStaffForm] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState(null);
  const [staffForm, setStaffForm] = useState(emptyStaff);

  // LOAD ADMINISTRATION DATA

  const loadAdministration = useCallback(async () => {
    try {
      setError("");

      const data = await getAdministration();

      setBranches(data.branches || []);
      setStaff(data.staff || []);
      setCompany(data.company || DEFAULT_COMPANY);
    } catch (err) {
      console.error("ADMINISTRATION LOAD ERROR:", err);
      setError(
        err.message || "Unable to load administration data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdministration();

    window.addEventListener(
      "administrationUpdated",
      loadAdministration
    );

    return () => {
      window.removeEventListener(
        "administrationUpdated",
        loadAdministration
      );
    };
  }, [loadAdministration]);

  // SEARCH

  const filteredBranches = useMemo(() => {
    const q = search.toLowerCase().trim();

    return branches.filter((branch) =>
      [
        branch.branchCode,
        branch.name,
        branch.city,
        branch.state,
        branch.phone
      ].some((value) =>
        String(value || "").toLowerCase().includes(q)
      )
    );
  }, [branches, search]);

  const filteredStaff = useMemo(() => {
    const q = search.toLowerCase().trim();

    return staff.filter((member) =>
      [
        member.employeeCode,
        member.name,
        member.email,
        member.phone,
        member.role
      ].some((value) =>
        String(value || "").toLowerCase().includes(q)
      )
    );
  }, [staff, search]);

  // STATS

  const activeBranches = branches.filter(
    (branch) => branch.status === "Active"
  ).length;

  const activeStaff = staff.filter(
    (member) => member.status === "Active"
  ).length;

  function getBranchName(branchId) {
    if (!branchId) return "Not Assigned";

    const branch = branches.find(
      (item) => String(item.id) === String(branchId)
    );

    return branch?.name || "Unknown Branch";
  }

  function updateBranchForm(e) {
    const { name, value } = e.target;

    setBranchForm((old) => ({
      ...old,
      [name]: value
    }));
  }

  function updateStaffForm(e) {
    const { name, value } = e.target;

    setStaffForm((old) => ({
      ...old,
      [name]: value
    }));
  }

  function updateCompanyForm(e) {
    const { name, value } = e.target;

    setCompany((old) => ({
      ...old,
      [name]: value
    }));
  }

  // BRANCH CREATE / EDIT

  function openNewBranch() {
    setEditingBranchId(null);
    setBranchForm(emptyBranch());
    setShowBranchForm(true);
  }

  function openEditBranch(branch) {
    setEditingBranchId(branch.id);

    setBranchForm({
      name: branch.name || "",
      city: branch.city || "",
      state: branch.state || "",
      pincode: branch.pincode || "",
      phone: branch.phone || "",
      address: branch.address || "",
      status: branch.status || "Active"
    });

    setShowBranchForm(true);
  }

  async function saveBranch(e) {
    e.preventDefault();

    if (saving) return;

    if (!branchForm.name.trim() || !branchForm.city.trim()) {
      alert("Branch name and city are required.");
      return;
    }

    if (
      branchForm.pincode &&
      !/^\d{6}$/.test(branchForm.pincode.trim())
    ) {
      alert("Enter a valid 6-digit PIN code.");
      return;
    }

    if (
      branchForm.phone &&
      !/^\d{10}$/.test(branchForm.phone.trim())
    ) {
      alert("Enter a valid 10-digit mobile number.");
      return;
    }

    try {
      setSaving(true);
      setSuccess("");

      const payload = {
        ...branchForm,
        name: branchForm.name.trim(),
        city: branchForm.city.trim()
      };

      if (editingBranchId !== null) {
        await updateBranch(editingBranchId, payload);
      } else {
        await createBranch(payload);
      }

      await loadAdministration();

      setShowBranchForm(false);
      setEditingBranchId(null);
      setBranchForm(emptyBranch());

      setSuccess("Branch saved successfully.");
    } catch (err) {
      alert(err.message || "Unable to save branch.");
    } finally {
      setSaving(false);
    }
  }

  async function removeBranch(branch) {
    if (saving) return;

    const assigned = staff.some(
      (member) =>
        String(member.branchId) === String(branch.id)
    );

    if (assigned) {
      alert(
        "This branch has assigned staff. Reassign or remove staff first."
      );
      return;
    }

    if (
      !window.confirm(
        `Delete branch "${branch.name}"?`
      )
    ) {
      return;
    }

    try {
      setSaving(true);
      setSuccess("");

      await deleteBranch(branch.id);
      await loadAdministration();

      setSuccess("Branch deleted successfully.");
    } catch (err) {
      alert(err.message || "Unable to delete branch.");
    } finally {
      setSaving(false);
    }
  }

  async function changeBranchStatus(branch) {
    if (saving) return;

    try {
      setSaving(true);
      setSuccess("");

      const status =
        branch.status === "Active"
          ? "Inactive"
          : "Active";

      await updateBranch(branch.id, { status });
      await loadAdministration();

      setSuccess("Branch status updated.");
    } catch (err) {
      alert(err.message || "Unable to update branch status.");
    } finally {
      setSaving(false);
    }
  }

  // STAFF CREATE / EDIT

  function openNewStaff() {
    setEditingStaffId(null);
    setStaffForm(emptyStaff());
    setShowStaffForm(true);
  }

  function openEditStaff(member) {
    setEditingStaffId(member.id);

    setStaffForm({
      name: member.name || "",
      email: member.email || "",
      phone: member.phone || "",
      role: member.role || "Booking Staff",
      branchId: member.branchId || "",
      status: member.status || "Active"
    });

    setShowStaffForm(true);
  }

  async function saveStaff(e) {
    e.preventDefault();

    if (saving) return;

    if (!staffForm.name.trim()) {
      alert("Enter employee name.");
      return;
    }

    if (!/^\d{10}$/.test(staffForm.phone.trim())) {
      alert("Enter a valid 10-digit mobile number.");
      return;
    }

    try {
      setSaving(true);
      setSuccess("");

      const payload = {
        ...staffForm,
        name: staffForm.name.trim(),
        phone: staffForm.phone.trim(),
        email: staffForm.email.trim()
      };

      if (editingStaffId !== null) {
        await updateStaff(editingStaffId, payload);
      } else {
        await createStaff(payload);
      }

      await loadAdministration();

      setShowStaffForm(false);
      setEditingStaffId(null);
      setStaffForm(emptyStaff());

      setSuccess("Staff details saved successfully.");
    } catch (err) {
      alert(err.message || "Unable to save staff.");
    } finally {
      setSaving(false);
    }
  }

  async function removeStaff(member) {
    if (saving) return;

    if (
      !window.confirm(
        `Delete employee "${member.name}"?`
      )
    ) {
      return;
    }

    try {
      setSaving(true);
      setSuccess("");

      await deleteStaff(member.id);
      await loadAdministration();

      setSuccess("Employee deleted successfully.");
    } catch (err) {
      alert(err.message || "Unable to delete employee.");
    } finally {
      setSaving(false);
    }
  }

  async function changeStaffStatus(member) {
    if (saving) return;

    try {
      setSaving(true);
      setSuccess("");

      const status =
        member.status === "Active"
          ? "Inactive"
          : "Active";

      await updateStaff(member.id, { status });
      await loadAdministration();

      setSuccess("Employee status updated.");
    } catch (err) {
      alert(err.message || "Unable to update employee status.");
    } finally {
      setSaving(false);
    }
  }

  // SAVE COMPANY SETTINGS

  async function saveCompany(e) {
    e.preventDefault();

    if (saving) return;

    if (!company.name.trim()) {
      alert("Company name is required.");
      return;
    }

    try {
      setSaving(true);
      setSuccess("");

      await saveCompanySettings(company);
      await loadAdministration();

      setSuccess("Company settings saved successfully.");
    } catch (err) {
      alert(err.message || "Unable to save company settings.");
    } finally {
      setSaving(false);
    }
  }

  const tabs = [
    {
      id: "branches",
      label: "Branches",
      icon: Building2
    },
    {
      id: "staff",
      label: "Staff Members",
      icon: Users
    },
    {
      id: "roles",
      label: "Roles & Permissions",
      icon: ShieldCheck
    },
    {
      id: "company",
      label: "Company Settings",
      icon: Settings
    }
  ];

  return (
    <div className="me-admin-page">

      {/* PAGE HEADER */}

      <div className="me-admin-heading">
        <div>
          <h2>Administration</h2>
          <p>
            Manage branches, employees, roles and company settings
          </p>
        </div>

        <button
          type="button"
          className="me-admin-outline"
          onClick={loadAdministration}
          disabled={loading}
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      {/* ALERTS */}

      {error && (
        <div
          role="alert"
          style={{
            padding: 16,
            marginBottom: 16,
            background: "#fff1f2",
            border: "1px solid #fecaca",
            borderRadius: 10,
            color: "#991b1b"
          }}
        >
          <AlertCircle size={18} />
          <span>{error}</span>

          <button
            type="button"
            onClick={loadAdministration}
          >
            Retry
          </button>
        </div>
      )}

      {success && (
        <div
          role="status"
          style={{
            padding: 14,
            marginBottom: 16,
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            borderRadius: 10,
            color: "#166534"
          }}
        >
          <CheckCircle2 size={17} />
          <span>{success}</span>
        </div>
      )}

      {/* STATS */}

      <div className="me-admin-stats">
        <div className="me-admin-stat">
          <Building2 size={23} />
          <span>Total Branches</span>
          <strong>{branches.length}</strong>
        </div>

        <div className="me-admin-stat">
          <MapPin size={23} />
          <span>Active Branches</span>
          <strong>{activeBranches}</strong>
        </div>

        <div className="me-admin-stat">
          <Users size={23} />
          <span>Total Staff</span>
          <strong>{staff.length}</strong>
        </div>

        <div className="me-admin-stat">
          <UserCog size={23} />
          <span>Active Employees</span>
          <strong>{activeStaff}</strong>
        </div>
      </div>

      {/* TABS */}

      <div className="me-admin-tabs">
        {tabs.map((tab) => {
          const Icon = tab.icon;

          return (
            <button
              type="button"
              key={tab.id}
              className={
                activeTab === tab.id ? "active" : ""
              }
              onClick={() => {
                setActiveTab(tab.id);
                setSearch("");
                setSuccess("");
              }}
            >
              <Icon size={18} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* BRANCHES TAB */}

      {activeTab === "branches" && (
        <div className="me-admin-card">
          <div className="me-admin-toolbar">
            <div>
              <h3>Branch Management</h3>
              <p>
                {loading
                  ? "Loading branches..."
                  : `${filteredBranches.length} branches found`}
              </p>
            </div>

            <div className="me-admin-tools">
              <div className="me-admin-search">
                <Search size={17} />
                <input
                  placeholder="Search branches..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <button
                className="me-admin-primary"
                onClick={openNewBranch}
                disabled={saving}
              >
                <Plus size={18} />
                Add Branch
              </button>
            </div>
          </div>

          <div className="me-admin-table-wrap">
            <table className="me-admin-table">
              <thead>
                <tr>
                  <th>Branch Code</th>
                  <th>Branch Name</th>
                  <th>Location</th>
                  <th>Phone</th>
                  <th>Staff</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {!loading &&
                  filteredBranches.map((branch) => {
                    const staffCount = staff.filter(
                      (member) =>
                        String(member.branchId) ===
                        String(branch.id)
                    ).length;

                    return (
                      <tr key={branch.id}>
                        <td>
                          <strong>{branch.branchCode}</strong>
                        </td>

                        <td>
                          <strong>{branch.name}</strong>
                          <small>{branch.address || ""}</small>
                        </td>

                        <td>
                          {branch.city}
                          {branch.state
                            ? `, ${branch.state}`
                            : ""}
                        </td>

                        <td>{branch.phone || "â€”"}</td>

                        <td>{staffCount}</td>

                        <td>
                          <button
                            type="button"
                            className={`me-admin-status ${
                              branch.status === "Active"
                                ? "active"
                                : "inactive"
                            }`}
                            disabled={saving}
                            onClick={() =>
                              changeBranchStatus(branch)
                            }
                          >
                            {branch.status}
                          </button>
                        </td>

                        <td>
                          <div className="me-admin-actions">
                            <button
                              title="Edit Branch"
                              disabled={saving}
                              onClick={() =>
                                openEditBranch(branch)
                              }
                            >
                              <Pencil size={16} />
                            </button>

                            <button
                              title="Delete Branch"
                              className="danger"
                              disabled={saving}
                              onClick={() =>
                                removeBranch(branch)
                              }
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                {loading && (
                  <tr>
                    <td colSpan={7} className="me-admin-empty">
                      Loading branches...
                    </td>
                  </tr>
                )}

                {!loading &&
                  filteredBranches.length === 0 && (
                    <tr>
                      <td colSpan={7} className="me-admin-empty">
                        <Building2 size={36} />
                        <p>No branches found</p>
                        <button onClick={openNewBranch}>
                          Add First Branch
                        </button>
                      </td>
                    </tr>
                  )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STAFF TAB */}

      {activeTab === "staff" && (
        <div className="me-admin-card">
          <div className="me-admin-toolbar">
            <div>
              <h3>Staff Management</h3>
              <p>
                {loading
                  ? "Loading staff..."
                  : `${filteredStaff.length} employees found`}
              </p>
            </div>

            <div className="me-admin-tools">
              <div className="me-admin-search">
                <Search size={17} />
                <input
                  placeholder="Search employees..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <button
                className="me-admin-primary"
                onClick={openNewStaff}
                disabled={saving}
              >
                <Plus size={18} />
                Add Employee
              </button>
            </div>
          </div>

          <div className="me-admin-table-wrap">
            <table className="me-admin-table">
              <thead>
                <tr>
                  <th>Employee Code</th>
                  <th>Employee</th>
                  <th>Contact</th>
                  <th>Role</th>
                  <th>Branch</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {!loading &&
                  filteredStaff.map((member) => (
                    <tr key={member.id}>
                      <td>
                        <strong>{member.employeeCode}</strong>
                      </td>

                      <td>
                        <strong>{member.name}</strong>
                        <small>
                          Joined: {formatDate(member.createdAt)}
                        </small>
                      </td>

                      <td>
                        {member.phone}
                        <small>{member.email || ""}</small>
                      </td>

                      <td>{member.role}</td>

                      <td>{getBranchName(member.branchId)}</td>

                      <td>
                        <button
                          type="button"
                          className={`me-admin-status ${
                            member.status === "Active"
                              ? "active"
                              : "inactive"
                          }`}
                          disabled={saving}
                          onClick={() =>
                            changeStaffStatus(member)
                          }
                        >
                          {member.status}
                        </button>
                      </td>

                      <td>
                        <div className="me-admin-actions">
                          <button
                            title="Edit Employee"
                            disabled={saving}
                            onClick={() =>
                              openEditStaff(member)
                            }
                          >
                            <Pencil size={16} />
                          </button>

                          <button
                            title="Delete Employee"
                            className="danger"
                            disabled={saving}
                            onClick={() =>
                              removeStaff(member)
                            }
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                {loading && (
                  <tr>
                    <td colSpan={7} className="me-admin-empty">
                      Loading employees...
                    </td>
                  </tr>
                )}

                {!loading && filteredStaff.length === 0 && (
                  <tr>
                    <td colSpan={7} className="me-admin-empty">
                      <Users size={36} />
                      <p>No employees found</p>
                      <button onClick={openNewStaff}>
                        Add First Employee
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ROLES TAB */}

      {activeTab === "roles" && (
        <div className="me-admin-card">
          <div className="me-admin-toolbar">
            <div>
              <h3>Roles & Permissions</h3>
              <p>
                Available employee roles and assignments
              </p>
            </div>
          </div>

          <div
            style={{
              padding: 20,
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 16
            }}
          >
            {ROLES.map((role) => {
              const count = staff.filter(
                (member) => member.role === role
              ).length;

              return (
                <div
                  key={role}
                  style={{
                    padding: 20,
                    background: "#fff",
                    border: "1px solid #e2e8e7",
                    borderRadius: 12
                  }}
                >
                  <ShieldCheck
                    size={24}
                    color="#008675"
                  />

                  <h4 style={{ margin: "12px 0 6px" }}>
                    {role}
                  </h4>

                  <p style={{ color: "#64748b" }}>
                    {count} assigned employees
                  </p>
                </div>
              );
            })}
          </div>

          <p
            style={{
              padding: "0 20px 20px",
              color: "#64748b"
            }}
          >
            Roles are currently stored as employee
            assignments. Login permissions and API access
            restrictions must be configured separately.
          </p>
        </div>
      )}

      {/* COMPANY SETTINGS TAB */}

      {activeTab === "company" && (
        <div className="me-admin-card">
          <div className="me-admin-toolbar">
            <div>
              <h3>Company Settings</h3>
              <p>
                Update Mumbai Express company information
              </p>
            </div>
          </div>

          <form
            className="me-admin-company-form"
            onSubmit={saveCompany}
            style={{ padding: 24 }}
          >
            <div className="me-admin-form-grid">
              <label>
                Company Name *

                <input
                  name="name"
                  value={company.name}
                  onChange={updateCompanyForm}
                  required
                />
              </label>

              <label>
                Company Email

                <input
                  type="email"
                  name="email"
                  value={company.email}
                  onChange={updateCompanyForm}
                />
              </label>

              <label>
                Phone Number

                <input
                  name="phone"
                  value={company.phone}
                  onChange={updateCompanyForm}
                />
              </label>

              <label>
                GSTIN

                <input
                  name="gstin"
                  value={company.gstin}
                  onChange={updateCompanyForm}
                />
              </label>

              <label>
                Website

                <input
                  name="website"
                  value={company.website}
                  onChange={updateCompanyForm}
                  placeholder="https://example.com"
                />
              </label>

              <label>
                Currency

                <input
                  name="currency"
                  value={company.currency}
                  disabled
                />
              </label>

              <label className="full">
                Company Address

                <textarea
                  name="address"
                  rows={4}
                  value={company.address}
                  onChange={updateCompanyForm}
                />
              </label>
            </div>

            <div className="me-admin-modal-actions">
              <button
                type="submit"
                className="me-admin-primary"
                disabled={saving || loading}
              >
                <Save size={17} />
                {saving ? "Saving..." : "Save Company Settings"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* BRANCH MODAL */}

      {showBranchForm && (
        <div className="me-admin-overlay">
          <div className="me-admin-modal">
            <div className="me-admin-modal-head">
              <div>
                <h3>
                  {editingBranchId !== null
                    ? "Edit Branch"
                    : "Add New Branch"}
                </h3>
                <p>Enter branch information</p>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  setShowBranchForm(false)
                }
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveBranch}>
              <div className="me-admin-form-grid">
                <label>
                  Branch Name *

                  <input
                    name="name"
                    value={branchForm.name}
                    onChange={updateBranchForm}
                    required
                  />
                </label>

                <label>
                  City *

                  <input
                    name="city"
                    value={branchForm.city}
                    onChange={updateBranchForm}
                    required
                  />
                </label>

                <label>
                  State

                  <input
                    name="state"
                    value={branchForm.state}
                    onChange={updateBranchForm}
                  />
                </label>

                <label>
                  PIN Code

                  <input
                    name="pincode"
                    maxLength={6}
                    value={branchForm.pincode}
                    onChange={updateBranchForm}
                  />
                </label>

                <label>
                  Phone Number

                  <input
                    name="phone"
                    maxLength={10}
                    value={branchForm.phone}
                    onChange={updateBranchForm}
                  />
                </label>

                {editingBranchId !== null && (
                  <label>
                    Status

                    <select
                      name="status"
                      value={branchForm.status}
                      onChange={updateBranchForm}
                    >
                      <option>Active</option>
                      <option>Inactive</option>
                    </select>
                  </label>
                )}

                <label className="full">
                  Branch Address

                  <textarea
                    name="address"
                    rows={3}
                    value={branchForm.address}
                    onChange={updateBranchForm}
                  />
                </label>
              </div>

              <div className="me-admin-modal-actions">
                <button
                  type="button"
                  className="me-admin-outline"
                  disabled={saving}
                  onClick={() =>
                    setShowBranchForm(false)
                  }
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="me-admin-primary"
                  disabled={saving}
                >
                  <Save size={17} />
                  {saving
                    ? "Saving..."
                    : "Save Branch"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STAFF MODAL */}

      {showStaffForm && (
        <div className="me-admin-overlay">
          <div className="me-admin-modal">
            <div className="me-admin-modal-head">
              <div>
                <h3>
                  {editingStaffId !== null
                    ? "Edit Employee"
                    : "Add Employee"}
                </h3>
                <p>Enter employee information</p>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  setShowStaffForm(false)
                }
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveStaff}>
              <div className="me-admin-form-grid">
                <label>
                  Employee Name *

                  <input
                    name="name"
                    value={staffForm.name}
                    onChange={updateStaffForm}
                    required
                  />
                </label>

                <label>
                  Mobile Number *

                  <input
                    name="phone"
                    maxLength={10}
                    value={staffForm.phone}
                    onChange={updateStaffForm}
                    required
                  />
                </label>

                <label>
                  Email

                  <input
                    type="email"
                    name="email"
                    value={staffForm.email}
                    onChange={updateStaffForm}
                  />
                </label>

                <label>
                  Employee Role

                  <select
                    name="role"
                    value={staffForm.role}
                    onChange={updateStaffForm}
                  >
                    {ROLES.map((role) => (
                      <option key={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Assign Branch

                  <select
                    name="branchId"
                    value={staffForm.branchId}
                    onChange={updateStaffForm}
                  >
                    <option value="">
                      Not Assigned
                    </option>

                    {branches.map((branch) => (
                      <option
                        key={branch.id}
                        value={branch.id}
                      >
                        {branch.name} â€” {branch.city}
                      </option>
                    ))}
                  </select>
                </label>

                {editingStaffId !== null && (
                  <label>
                    Status

                    <select
                      name="status"
                      value={staffForm.status}
                      onChange={updateStaffForm}
                    >
                      <option>Active</option>
                      <option>Inactive</option>
                    </select>
                  </label>
                )}
              </div>

              <div className="me-admin-modal-actions">
                <button
                  type="button"
                  className="me-admin-outline"
                  disabled={saving}
                  onClick={() =>
                    setShowStaffForm(false)
                  }
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="me-admin-primary"
                  disabled={saving}
                >
                  <Save size={17} />
                  {saving
                    ? "Saving..."
                    : "Save Employee"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
