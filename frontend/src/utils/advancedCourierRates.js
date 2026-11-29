import {
  calculateCourierRate,
  isPincodeServiceable
} from "./courierStorage";

const KEY = "me_advanced_courier_rates";

export function readDirectory(key) {
  try {
    const rows = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

export function getZones() {
  return readDirectory("me_master_zones")
    .filter(row => row.status !== "Inactive");
}

export function getRateCards() {
  return readDirectory(KEY);
}

export function saveRateCards(rows) {
  localStorage.setItem(KEY, JSON.stringify(rows));
  window.dispatchEvent(new Event("couriersUpdated"));
}

export function getDestination(pin) {
  return readDirectory("me_master_pincodes")
    .find(row =>
      row.status !== "Inactive" &&
      String(row.pincode) === String(pin)
    );
}

export function getDestinationZone(pin) {
  const destination = getDestination(pin);
  if (!destination?.zone) return null;

  const value = String(destination.zone).trim().toLowerCase();

  return getZones().find(zone =>
    [zone.id, zone.name, zone.code].some(item =>
      String(item ?? "").trim().toLowerCase() === value
    )
  ) || null;
}

export function getAdvancedRate(courier, weight, pin) {
  if (!courier || courier.status !== "Active") {
    return null;
  }

  const kg = Number(weight);

  if (!Number.isFinite(kg) || kg <= 0) {
    return null;
  }

  const zone = getDestinationZone(pin);

  const card = zone
    ? getRateCards().find(row =>
        row.courierId === courier.id &&
        row.zoneId === zone.id &&
        row.serviceType === courier.serviceType
      )
    : null;

  const tariff = card || courier;

  const base = Number(tariff.baseRate);
  const extra = Number(tariff.perKgRate);
  const minimum = Number(tariff.minimumWeight);

  if (
    !Number.isFinite(base) ||
    !Number.isFinite(extra) ||
    !Number.isFinite(minimum) ||
    base < 0 ||
    extra < 0 ||
    minimum <= 0
  ) return null;

  const amount = calculateCourierRate(tariff, kg);

  if (!Number.isFinite(amount)) return null;

  const validPin = /^[1-9][0-9]{5}$/.test(String(pin));
  const destination = getDestination(pin);

  const configuredPins = String(
    courier.serviceablePincodes || ""
  ).trim();

  let coverage = "Unknown";

  if (validPin) {
    if (destination?.serviceability === "Non Serviceable") {
      coverage = "Not Serviceable";
    } else if (configuredPins) {
      coverage = isPincodeServiceable(courier, pin)
        ? "Serviceable"
        : "Not Serviceable";
    }
  }

  return {
    amount,
    coverage,
    zone: zone?.name || "Unmapped",
    source: card ? "Zone Rate" : "Base Rate"
  };
}
