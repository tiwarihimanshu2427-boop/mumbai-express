import { useEffect, useState } from "react";
import {
  Plus, Search, Pencil, Trash2, X, Save,
  Layers, CheckCircle2, Clock3, RefreshCw
} from "lucide-react";

import "./masterSetup.css";

export default function MasterDirectory({
  title,
  description,
  storageKey,
  fields
}) {
  function readItems() {
    try {
      const data = JSON.parse(
        localStorage.getItem(storageKey) || "[]"
      );

      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  function emptyForm() {
    return {
      ...Object.fromEntries(
        fields.map(field => [field.name, ""])
      ),
      status: "Active"
    };
  }

  const [items, setItems] = useState(readItems);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    function refresh() {
      setItems(readItems());
    }

    window.addEventListener("storage", refresh);
    window.addEventListener("masterUpdated", refresh);

    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("masterUpdated", refresh);
    };
  }, [storageKey]);

  function persist(next) {
    localStorage.setItem(
      storageKey,
      JSON.stringify(next)
    );

    setItems(next);
    window.dispatchEvent(new Event("masterUpdated"));
  }

  function openNew() {
    setEditingId(null);
    setForm(emptyForm());
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function openEdit(item) {
    setEditingId(item.id);
    setForm({ ...emptyForm(), ...item });
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function save(e) {
    e.preventDefault();
    setError("");

    const payload = { ...form };

    for (const field of fields) {
      payload[field.name] = String(
        payload[field.name] || ""
      ).trim();

      if (field.required && !payload[field.name]) {
        setError(`${field.label} is required.`);
        return;
      }

      if (
        field.pattern &&
        payload[field.name] &&
        !new RegExp(field.pattern).test(payload[field.name])
      ) {
        setError(`Enter a valid ${field.label}.`);
        return;
      }
    }

    const current = readItems();
    const uniqueField = fields[0].name;

    const duplicate = current.some(item =>
      item.id !== editingId &&
      String(item[uniqueField]).toLowerCase() ===
      String(payload[uniqueField]).toLowerCase()
    );

    if (duplicate) {
      setError(`${fields[0].label} already exists.`);
      return;
    }

    try {
      const next = editingId
        ? current.map(item =>
            item.id === editingId
              ? {
                  ...item,
                  ...payload,
                  updatedAt: new Date().toISOString()
                }
              : item
          )
        : [
            {
              ...payload,
              id: crypto.randomUUID(),
              createdAt: new Date().toISOString()
            },
            ...current
          ];

      persist(next);
      setShowForm(false);
      setSuccess("Record saved successfully.");
    } catch (err) {
      setError(err.message || "Unable to save record.");
    }
  }

  function remove(item) {
    if (!window.confirm("Delete this record?")) return;

    try {
      persist(
        readItems().filter(row => row.id !== item.id)
      );

      setError("");
      setSuccess("Record deleted successfully.");
    } catch (err) {
      setError(err.message);
    }
  }

  function toggle(item) {
    try {
      persist(
        readItems().map(row =>
          row.id === item.id
            ? {
                ...row,
                status: row.status === "Active"
                  ? "Inactive"
                  : "Active"
              }
            : row
        )
      );

      setError("");
      setSuccess("Status updated successfully.");
    } catch (err) {
      setError(err.message);
    }
  }

  const active = items.filter(
    item => item.status === "Active"
  ).length;

  const filtered = items.filter(item => {
    const matches = fields.some(field =>
      String(item[field.name] || "")
        .toLowerCase()
        .includes(search.trim().toLowerCase())
    );

    return matches &&
      (status === "All" || item.status === status);
  });

  const stats = [
    ["Total Records", items.length, Layers, "purple"],
    ["Active Records", active, CheckCircle2, "green"],
    ["Inactive Records", items.length - active, Clock3, "orange"],
    ["Filtered Records", filtered.length, Search, "blue"]
  ];

  return (
    <div className="ms-page">
      <header className="ms-header">
        <div>
          <span className="ms-eyebrow">MASTER SETUP</span>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>

        <div className="ms-actions">
          <button
            className="ms-outline"
            onClick={() => setItems(readItems())}
          >
            <RefreshCw size={17}/> Refresh
          </button>

          <button className="ms-primary" onClick={openNew}>
            <Plus size={18}/> Add New
          </button>
        </div>
      </header>

      {error && !showForm &&
        <div className="ms-error">{error}</div>
      }

      {success &&
        <div className="ms-success">{success}</div>
      }

      <div className="ms-stats">
        {stats.map(([label, value, Icon, color]) => (
          <div className="ms-stat" key={label}>
            <div className={`ms-stat-icon ${color}`}>
              <Icon size={23}/>
            </div>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      <section className="ms-card">
        <div className="ms-toolbar">
          <div>
            <h3>{title} Directory</h3>
            <p>{filtered.length} records found</p>
          </div>

          <div className="ms-actions">
            <div className="ms-search">
              <Search size={17}/>
              <input
                placeholder="Search records..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            <select
              value={status}
              onChange={e => setStatus(e.target.value)}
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
                {fields.map(field => (
                  <th key={field.name}>{field.label}</th>
                ))}
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map(item => (
                <tr key={item.id}>
                  {fields.map(field => (
                    <td key={field.name}>
                      {item[field.name] || "-"}
                    </td>
                  ))}

                  <td>
                    <button
                      className={`ms-status ${
                        item.status === "Active"
                          ? "active" : "inactive"
                      }`}
                      onClick={() => toggle(item)}
                    >
                      {item.status}
                    </button>
                  </td>

                  <td>
                    <div className="ms-row-actions">
                      <button
                        title="Edit"
                        aria-label="Edit record"
                        onClick={() => openEdit(item)}
                      >
                        <Pencil size={16}/>
                      </button>

                      <button
                        title="Delete"
                        aria-label="Delete record"
                        className="danger"
                        onClick={() => remove(item)}
                      >
                        <Trash2 size={16}/>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {!filtered.length && (
                <tr>
                  <td colSpan={fields.length + 2}>
                    <div className="ms-empty">
                      <Layers size={42}/>
                      <h3>No records found</h3>
                      <button
                        className="ms-primary"
                        onClick={openNew}
                      >
                        <Plus size={17}/> Add Record
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="ms-local-notice">
        Records are stored in this browser only.
      </p>

      {showForm && (
        <div className="ms-overlay">
          <div
            className="ms-modal"
            role="dialog"
            aria-modal="true"
            aria-label={title}
          >
            <div className="ms-modal-header">
              <div>
                <h2>{editingId ? "Edit Record" : "Add Record"}</h2>
                <p>{title}</p>
              </div>

              <button
                className="ms-close"
                aria-label="Close"
                onClick={() => setShowForm(false)}
              >
                <X size={20}/>
              </button>
            </div>

            {error &&
              <div className="ms-error">{error}</div>
            }

            <form onSubmit={save}>
              <div className="ms-form-grid">
                {fields.map(field => (
                  <label key={field.name}>
                    {field.label}{field.required ? " *" : ""}

                    {field.options ? (
                      <select
                        required={field.required}
                        value={form[field.name]}
                        onChange={e => setForm(old => ({
                          ...old,
                          [field.name]: e.target.value
                        }))}
                      >
                        <option value="">Select</option>

                        {field.options.map(option => (
                          <option key={option}>{option}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        required={field.required}
                        maxLength={field.maxLength || 200}
                        inputMode={field.inputMode || "text"}
                        placeholder={field.label}
                        value={form[field.name]}
                        onChange={e => setForm(old => ({
                          ...old,
                          [field.name]: e.target.value
                        }))}
                      />
                    )}
                  </label>
                ))}

                <label>
                  Status
                  <select
                    value={form.status}
                    onChange={e => setForm(old => ({
                      ...old,
                      status: e.target.value
                    }))}
                  >
                    <option>Active</option>
                    <option>Inactive</option>
                  </select>
                </label>
              </div>

              <div className="ms-modal-footer">
                <button
                  type="button"
                  className="ms-outline"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button className="ms-primary" type="submit">
                  <Save size={17}/> Save Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
