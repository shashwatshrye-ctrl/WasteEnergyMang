// The editable scenario: sample values, saving, and share links.

export const maxItems = 16;
export const hoursPerYear = 8766;

// calorificValue is kcal/kg. 1,500 is the SWM Rules 2016 floor quoted in the
// CERC document; 3,000 for sorted fuel is a planning assumption.
export const technologies = {
  "Municipal solid waste": { calorificValue: 1500 },
  "Refuse-derived fuel": { calorificValue: 3000 },
  "Waste recovery": { calorificValue: 1500 },
};

export const rules = {
  auto: "Build if it fits best",
  always: "Always build",
  never: "Never build",
};

export const tiers = {
  5: "Critical",
  4: "High",
  3: "Important",
  2: "Standard",
  1: "Flexible",
};

export const cercNorms = {
  capitalCostPerMw: 22,
  capacityUtilizationPercent: 80,
  debtSharePercent: 70,
  omPercentOfCapital: 8.5,
  omEscalationPercent: 5.25,
  auxiliaryConsumptionPercent: 15,
};

const plant = (id, name, technology, mw, cuf, waste, cost) => ({
  id,
  name,
  technology,
  capacityMw: mw,
  capacityUtilizationPercent: cuf,
  dailyWasteTonnes: waste,
  capitalCostCrore: cost,
});

export const sampleScenario = {
  capitalBudgetCrore: 500,
  availableWasteTonnesPerDay: 1000,
  auxiliaryConsumptionPercent: 15,
  streetLampWattage: 100,
  streetLampHoursPerNight: 12,
  plants: [
    plant(
      "plant-1",
      "Northside MSW plant",
      "Municipal solid waste",
      14,
      75,
      600,
      252,
    ),
    plant(
      "plant-2",
      "Riverside RDF line",
      "Refuse-derived fuel",
      12,
      80,
      290,
      264,
    ),
    plant(
      "plant-3",
      "East district recovery",
      "Municipal solid waste",
      8,
      75,
      350,
      144,
    ),
    plant(
      "plant-4",
      "South organic recovery",
      "Waste recovery",
      3,
      75,
      160,
      60,
    ),
    plant(
      "plant-5",
      "Harbour RDF unit",
      "Refuse-derived fuel",
      6,
      80,
      150,
      126,
    ),
  ],
  loads: [
    {
      id: "hospital",
      name: "Hospitals and clinics",
      priority: 5,
      demandMwhPerDay: 45,
    },
    {
      id: "emergency",
      name: "Emergency services",
      priority: 4,
      demandMwhPerDay: 20,
    },
    { id: "water", name: "Water treatment", priority: 3, demandMwhPerDay: 80 },
    { id: "homes", name: "Community homes", priority: 2, demandMwhPerDay: 190 },
  ],
  project: {
    plantCapacityMw: 10,
    capacityUtilizationPercent: 80,
    dailyWasteTonnes: 250,
    operatingDaysPerYear: 330,
    capitalCostCrore: 220,
    grantCrore: 0,
    averageSbiMclrPercent: 8.5,
    matRatePercent: 15,
    debtSharePercent: 70,
    omPercentOfCapital: 8.5,
    omEscalationPercent: 5.25,
    auxiliaryConsumptionPercent: 15,
    tippingFeeRupeesPerTonne: 0,
    targetRupeesPerKwh: 7,
  },
};

const storageKey = "wattcycle:scenario";

/** Rebuilds a scenario from saved or shared data, keeping only known fields. */
function restore(data) {
  if (!data || typeof data !== "object") return null;
  const numeric = (value, fallback) =>
    typeof value === "number" && Number.isFinite(value) ? value : fallback;
  const name = (value, fallback) =>
    typeof value === "string" && value.trim() ? value.slice(0, 48) : fallback;
  const pick = (source, defaults) =>
    Object.fromEntries(
      Object.entries(defaults)
        .filter(([, value]) => typeof value === "number")
        .map(([key, value]) => [key, numeric(source?.[key], value)]),
    );
  const list = (value, fallback, build) =>
    Array.isArray(value)
      ? value
          .filter((item) => item && typeof item === "object")
          .slice(0, maxItems)
          .map(build)
      : fallback;

  return {
    ...pick(data, sampleScenario),
    project: pick(data.project, sampleScenario.project),
    plants: list(data.plants, sampleScenario.plants, (item, index) => ({
      ...pick(item, sampleScenario.plants[0]),
      id: `plant-${index + 1}`,
      name: name(item.name, `Plant ${index + 1}`),
      technology: Object.hasOwn(technologies, item.technology)
        ? item.technology
        : "Municipal solid waste",
      rule: Object.hasOwn(rules, item.rule) ? item.rule : "auto",
    })),
    loads: list(data.loads, sampleScenario.loads, (item, index) => ({
      id: `load-${index + 1}`,
      name: name(item.name, `Load ${index + 1}`),
      priority: Object.hasOwn(tiers, item.priority) ? Number(item.priority) : 2,
      demandMwhPerDay: numeric(item.demandMwhPerDay, 10),
    })),
  };
}

export function loadScenario() {
  const shared = new URLSearchParams(location.hash.slice(1)).get("plan");
  if (shared) {
    history.replaceState(null, "", location.pathname + location.search);
    try {
      const base64 = shared.replaceAll("-", "+").replaceAll("_", "/");
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const scenario = restore(JSON.parse(new TextDecoder().decode(bytes)));
      if (scenario) return scenario;
    } catch {
      // A damaged link falls back to the saved or sample scenario.
    }
  }
  try {
    return (
      restore(JSON.parse(localStorage.getItem(storageKey))) ?? sampleScenario
    );
  } catch {
    return sampleScenario;
  }
}

export function saveScenario(scenario) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(numbersOnly(scenario)));
  } catch {
    // Private browsing can refuse storage; the planner still works.
  }
}

const savedKey = "wattcycle:saved";

/** The plan kept for comparison: its inputs, yearly output and cost. */
export function loadSavedPlan() {
  try {
    const saved = JSON.parse(localStorage.getItem(savedKey));
    const scenario = restore(saved?.scenario);
    if (
      !scenario ||
      !Number.isFinite(saved.mwh) ||
      !Number.isFinite(saved.cost)
    )
      return null;
    return { scenario, mwh: saved.mwh, cost: saved.cost };
  } catch {
    return null;
  }
}

export function storeSavedPlan(saved) {
  try {
    if (saved) localStorage.setItem(savedKey, JSON.stringify(saved));
    else localStorage.removeItem(savedKey);
  } catch {
    // Without storage the comparison lasts until the page is closed.
  }
}

export function shareLink(scenario) {
  const bytes = new TextEncoder().encode(JSON.stringify(numbersOnly(scenario)));
  const base64 = btoa(String.fromCharCode(...bytes));
  const plan = base64
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
  return `${location.origin}${location.pathname}#plan=${plan}`;
}

const textFields = new Set(["id", "name", "technology", "rule"]);

/** Turns typed text into numbers. Incomplete entries become null in JSON. */
export function numbersOnly(value) {
  if (Array.isArray(value)) return value.map(numbersOnly);
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => {
      if (textFields.has(key)) return [key, item];
      if (item && typeof item === "object") return [key, numbersOnly(item)];
      return [
        key,
        typeof item === "string" && item.trim() === "" ? NaN : Number(item),
      ];
    }),
  );
}
