import { useEffect, useState } from "react";
import {
  Truck,
  Plane,
  Zap,
  Clock,
  Globe,
  Layers,
  CheckCircle2,
  RefreshCw,
  Search,
  Package
} from "lucide-react";

import {
  getCouriers,
  COURIER_SERVICES
} from "../../utils/courierStorage";

import "./masterSetup.css";

const details = {
  Surface: {
    code: "SRF",
    icon: Truck,
    description: "Road transportation and standard delivery"
  },
  Express: {
    code: "EXP",
    icon: Zap,
    description: "Priority courier delivery"
  },
  Air: {
    code: "AIR",
    icon: Plane,
    description: "Air cargo and express shipments"
  },
  "Same Day": {
    code: "SDD",
    icon: Clock,
    description: "Same-day delivery services"
  },
  International: {
    code: "INT",
    icon: Globe,
    description: "International courier shipments"
  }
};

export default function ServiceMaster() {
  const [couriers, setCouriers] = useState(getCouriers);
  const [search, setSearch] = useState("");

  function refresh() {
    setCouriers(getCouriers());
  }

  useEffect(() => {
    window.addEventListener("couriersUpdated", refresh);
    window.addEventListener("storage", refresh);

    return () => {
      window.removeEventListener("couriersUpdated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const services = COURIER_SERVICES.map((name) => {
    const partners = couriers.filter(
      (courier) => courier.serviceType === name
    );

    return {
      name,
      ...details[name],
      partners: partners.length,
      active: partners.filter(
        (courier) => courier.status === "Active"
      ).length
    };
  });

  const filtered = services.filter((service) =>
    `${service.name} ${service.code} ${service.description}`
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  );

  const stats = [
    {
      label: "Total Services",
      value: services.length,
      icon: Layers,
      color: "purple"
    },
    {
      label: "Available Services",
      value: services.filter((s) => s.active > 0).length,
      icon: CheckCircle2,
      color: "green"
    },
    {
      label: "Courier Partners",
      value: couriers.length,
      icon: Truck,
      color: "blue"
    },
    {
      label: "Unassigned Services",
      value: services.filter((s) => s.partners === 0).length,
      icon: Package,
      color: "orange"
    }
  ];

  return (
    <div className="ms-page">
      <header className="ms-header">
        <div>
          <span className="ms-eyebrow">
            MASTER SETUP / SERVICES
          </span>

          <h1>Service Master</h1>

          <p>
            View configured logistics services and courier availability.
          </p>
        </div>

        <button className="ms-outline" onClick={refresh}>
          <RefreshCw size={17} />
          Refresh
        </button>
      </header>

      <div className="ms-stats">
        {stats.map(({ label, value, icon: Icon, color }) => (
          <div className="ms-stat" key={label}>
            <div className={`ms-stat-icon ${color}`}>
              <Icon size={23} />
            </div>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      <section className="ms-card">
        <div className="ms-toolbar">
          <div>
            <h3>Service Directory</h3>
            <p>{filtered.length} services found</p>
          </div>

          <div className="ms-search">
            <Search size={18} />

            <input
              placeholder="Search services..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="ms-table-wrap">
          <table className="ms-table">
            <thead>
              <tr>
                <th>Service Code</th>
                <th>Service Name</th>
                <th>Description</th>
                <th>Partners</th>
                <th>Active Partners</th>
                <th>Availability</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map((service) => {
                const Icon = service.icon || Package;

                return (
                  <tr key={service.name}>
                    <td>
                      <strong>{service.code}</strong>
                    </td>

                    <td>
                      <div className="ms-person">
                        <div className="ms-avatar">
                          <Icon size={19} />
                        </div>

                        <strong>{service.name}</strong>
                      </div>
                    </td>

                    <td>{service.description}</td>
                    <td>{service.partners}</td>
                    <td>{service.active}</td>

                    <td>
                      <span
                        className={`ms-status ${
                          service.active > 0
                            ? "active"
                            : "inactive"
                        }`}
                      >
                        {service.active > 0
                          ? "Available"
                          : "Unavailable"}
                      </span>
                    </td>
                  </tr>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className="ms-empty">
                      <Layers size={40} />
                      <h3>No services found</h3>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
