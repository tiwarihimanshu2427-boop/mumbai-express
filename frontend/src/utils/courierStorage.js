
const KEY = "mumbai_express_courier_partners";

export const COURIER_SERVICES = [
  "Surface",
  "Express",
  "Air",
  "Same Day",
  "International"
];

export function getCouriers() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveCouriers(items) {
  localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new Event("couriersUpdated"));
}

export function createCourier(data) {
  const courier = {
    ...data,
    id: crypto.randomUUID(),
    partnerCode: `ME-CP-${Date.now()}`,
    status: "Active",
    createdAt: new Date().toISOString()
  };

  saveCouriers([courier, ...getCouriers()]);
  return courier;
}

export function updateCourier(id, data) {
  const updated = getCouriers().map((courier) =>
    courier.id === id
      ? {
          ...courier,
          ...data,
          id: courier.id,
          partnerCode: courier.partnerCode,
          createdAt: courier.createdAt,
          updatedAt: new Date().toISOString()
        }
      : courier
  );

  saveCouriers(updated);
}

export function deleteCourier(id) {
  saveCouriers(getCouriers().filter((courier) => courier.id !== id));
}

export function calculateCourierRate(courier, weight) {
  const kg = Number(weight);
  const baseRate = Number(courier.baseRate);
  const perKg = Number(courier.perKgRate);

  if (
    !Number.isFinite(kg) ||
    kg <= 0 ||
    !Number.isFinite(baseRate) ||
    !Number.isFinite(perKg)
  ) {
    return null;
  }

  const minimumWeight = Number(courier.minimumWeight || 0.5);

  // Base rate includes the first minimum-weight slab.
  const extraWeight = Math.max(0, kg - minimumWeight);

  return Number(
    (baseRate + extraWeight * perKg).toFixed(2)
  );
}

export function isPincodeServiceable(courier, pincode) {
  const value = String(pincode || "").trim();

  if (!/^[0-9]{6}$/.test(value)) return false;

  const pins = String(courier.serviceablePincodes || "")
    .split(/[\s,]+/)
    .map((pin) => pin.trim())
    .filter(Boolean);

  return pins.includes(value);
}
