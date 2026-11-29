import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  MapPin,
  Users,
  CheckCircle2,
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  X,
  Save
} from "lucide-react";

import {
  getAdministration,
  createBranch,
  updateBranch,
  deleteBranch
} from "../../utils/administrationStorage";

import "./masterSetup.css";

const emptyForm = () => ({
  name: "",
  city: "",
  state: "",
  pincode: "",
  phone: "",
  address: "",
  status: "Active"
});

export default function BranchMaster() {
  const [branches, setBranches] = useState([]);
  const [staff, setStaff] = useState([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getAdministration();

      setBranches(data.branches || []);
      setStaff(data.staff || []);
    } catch (err) {
      setError(err.message || "Unable to load branches.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();

    window.addEventListener("administrationUpdated", load);

    return () =>
      window.removeEventListener("administrationUpdated", load);
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return branches.filter((branch) => {
      const matches = [
        branch.branchCode,
        branch.name,
        branch.city,
        branch.state,
        branch.pincode,
        branch.phone
      ].some((value) =>
        String(value || "").toLowerCase().includes(q)
      );

      return (
        matches &&
        (filter === "All" || branch.status === filter)
      );
    });
  }, [branches, search, filter]);

  const activeCount = branches.filter(
    (branch) => branch.status === "Active"
  ).length;

  function staffCount(id) {
    return staff.filter(
      (member) => String(member.branchId) === String(id)
    ).length;
  }

  function openNew() {
    setEditingId(null);
    setForm(emptyForm());
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function openEdit(branch) {
    setEditingId(branch.id);

    setForm({
      name: branch.name || "",
      city: branch.city || "",
      state: branch.state || "",
      pincode: branch.pincode || "",
      phone: branch.phone || "",
      address: branch.address || "",
      status: branch.status || "Active"
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function updateForm(e) {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value
    }));
  }

  async function saveBranch(e) {
    e.preventDefault();

    if (saving) return;

    if (!form.name.trim() || !form.city.trim()) {
      setError("Branch name and city are required.");
      return;
    }

    if (form.pincode && !/^\d{6}$/.test(form.pincode)) {
      setError("Enter a valid 6-digit PIN code.");
      return;
    }

    if (form.phone && !/^\d{10}$/.test(form.phone)) {
      setError("Enter a valid 10-digit mobile number.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        ...form,
        name: form.name.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        address: form.address.trim()
      };

      if (editingId !== null) {
        await updateBranch(editingId, payload);
      } else {
        await createBranch(payload);
      }

      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm());

      await load();

      setSuccess("Branch saved successfully.");
    } catch (err) {
      setError(err.message || "Unable to save branch.");
    } finally {
      setSaving(false);
    }
  }

  async function removeBranch(branch) {
    if (saving) return;

    if (staffCount(branch.id) > 0) {
      setError("Reassign branch staff before deleting this branch.");
      return;
    }

    if (!window.confirm(`Delete branch "${branch.name}"?`)) {
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await deleteBranch(branch.id);
      await load();

      setSuccess("Branch deleted successfully.");
    } catch (err) {
      setError(err.message || "Unable to delete branch.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(branch) {
    if (saving) return;

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await updateBranch(branch.id, {
        status:
          branch.status === "Active"
            ? "Inactive"
            : "Active"
      });

      await load();

      setSuccess("Branch status updated.");
    } catch (err) {
      setError(err.message || "Unable to update status.");
    } finally {
      setSaving(false);
    }
  }

  const stats = [
    {
      label: "Total Branches",
      value: branches.length,
      icon: Building2,
      color: "purple"
    },
    {
      label: "Active Branches",
      value: activeCount,
      icon: CheckCircle2,
      color: "green"
    },
    {
      label: "Inactive Branches",
      value: branches.length - activeCount,
      icon: MapPin,
      color: "orange"
    },
    {
      label: "Assigned Staff",
      value: staff.filter((member) =>
        branches.some(
          (branch) =>
            String(branch.id) === String(member.branchId)
        )
      ).length,
      icon: Users,
      color: "blue"
    }
  ];

  return (
    <div className="ms-page">
      <div className="ms-header">
        <div>
          <span className="ms-eyebrow">
            MASTER SETUP / BRANCHES
          </span>

          <h1>Branch Master</h1>

          <p>
            Manage your logistics branches and locations.
          </p>
        </div>

        <div className="ms-actions">
          <button
            className="ms-outline"
            onClick={load}
            disabled={loading || saving}
          >
            <RefreshCw size={17} />
            Refresh
          </button>

          <button
            className="ms-primary"
            onClick={openNew}
            disabled={saving}
          >
            <Plus size={18} />
            Add Branch
          </button>
        </div>
      </div>

      {error && !showForm && (
        <div className="ms-error" role="alert">{error}</div>
      )}

      {success && (
        <div className="ms-success" role="status">{success}</div>
      )}

      <div className="ms-stats">
        {stats.map((item) => {
          const Icon = item.icon;

          return (
            <div className="ms-stat" key={item.label}>
              <div className={`ms-stat-icon ${item.color}`}>
                <Icon size={23} />
              </div>

              <span>{item.label}</span>
              <strong>{loading ? "—" : item.value}</strong>
            </div>
          );
        })}
      </div>

      <section className="ms-card">
        <div className="ms-toolbar">
          <div>
            <h3>Branch Directory</h3>
            <p>{filtered.length} branches found</p>
          </div>

          <div className="ms-actions">
            <div className="ms-search">
              <Search size={18} />

              <input
                placeholder="Search branches..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option>All</option>
              <option>Active</option>
              <option>Inactive</option>
            </select>
          </div>
        </div>

        <div className="ms-table-wrap">
          <table className="ms-table">
            <thead>
              <tr>
                <th>Branch Code</th>
                <th>Branch Name</th>
                <th>City / State</th>
                <th>Pincode</th>
                <th>Phone</th>
                <th>Staff</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {!loading && filtered.map((branch) => (
                <tr key={branch.id}>
                  <td>
                    <strong>{branch.branchCode}</strong>
                  </td>

                  <td>
                    <div className="ms-person">
                      <div className="ms-avatar">
                        <Building2 size={19} />
                      </div>

                      <div>
                        <strong>{branch.name}</strong>
                        <small>{branch.address || "—"}</small>
                      </div>
                    </div>
                  </td>

                  <td>
                    {branch.city}
                    <small>{branch.state}</small>
                  </td>

                  <td>{branch.pincode || "—"}</td>
                  <td>{branch.phone || "—"}</td>
                  <td>{staffCount(branch.id)}</td>

                  <td>
                    <button
                      className={`ms-status ${
                        branch.status === "Active"
                          ? "active"
                          : "inactive"
                      }`}
                      onClick={() => toggleStatus(branch)}
                      disabled={saving}
                    >
                      {branch.status}
                    </button>
                  </td>

                  <td>
                    <div className="ms-row-actions">
                      <button
                        title="Edit Branch"
                        aria-label="Edit Branch"
                        disabled={saving}
                        onClick={() => openEdit(branch)}
                      >
                        <Pencil size={16} />
                      </button>

                      <button
                        title="Delete Branch"
                        aria-label="Delete Branch"
                        className="danger"
                        disabled={saving}
                        onClick={() => removeBranch(branch)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {(loading || filtered.length === 0) && (
                <tr>
                  <td colSpan={8}>
                    <div className="ms-empty">
                      <Building2 size={42} />

                      <h3>
                        {loading
                          ? "Loading branches..."
                          : "No branches found"}
                      </h3>

                      {!loading && !error && (
                        <button
                          className="ms-primary"
                          onClick={openNew}
                        >
                          <Plus size={17} />
                          Add Branch
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showForm && (
        <div className="ms-overlay">
          <div
            className="ms-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="branch-form-title"
          >
            <div className="ms-modal-header">
              <div>
                <h2 id="branch-form-title">
                  {editingId !== null
                    ? "Edit Branch"
                    : "Add New Branch"}
                </h2>

                <p>Enter branch information below.</p>
              </div>

              <button
                className="ms-close"
                aria-label="Close"
                disabled={saving}
                onClick={() => setShowForm(false)}
              >
                <X size={22} />
              </button>
            </div>

            {error && (
              <div className="ms-error" role="alert">{error}</div>
            )}

            <form onSubmit={saveBranch}>
              <div className="ms-form-grid">
                <label>
                  Branch Name *
                  <input
                    name="name"
                    value={form.name}
                    onChange={updateForm}
                    placeholder="Enter branch name"
                    required
                  />
                </label>

                <label>
                  City *
                  <input
                    name="city"
                    value={form.city}
                    onChange={updateForm}
                    placeholder="Enter city"
                    required
                  />
                </label>

                <label>
                  State
                  <input
                    name="state"
                    value={form.state}
                    onChange={updateForm}
                    placeholder="Enter state"
                  />
                </label>

                <label>
                  Pincode
                  <input
                    name="pincode"
                    inputMode="numeric"
                    maxLength={6}
                    value={form.pincode}
                    onChange={updateForm}
                    placeholder="6-digit pincode"
                  />
                </label>

                <label>
                  Mobile Number
                  <input
                    name="phone"
                    inputMode="numeric"
                    maxLength={10}
                    value={form.phone}
                    onChange={updateForm}
                    placeholder="Mobile number"
                  />
                </label>

                <label>
                  Status
                  <select
                    name="status"
                    value={form.status}
                    onChange={updateForm}
                  >
                    <option>Active</option>
                    <option>Inactive</option>
                  </select>
                </label>

                <label className="full">
                  Branch Address
                  <textarea
                    name="address"
                    rows={4}
                    value={form.address}
                    onChange={updateForm}
                    placeholder="Complete branch address"
                  />
                </label>
              </div>

              <div className="ms-modal-footer">
                <button
                  type="button"
                  className="ms-outline"
                  disabled={saving}
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="ms-primary"
                  disabled={saving}
                >
                  <Save size={17} />

                  {saving ? "Saving..." : "Save Branch"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
