import { callEngine, InputError } from "./engine.mjs";

const plantFields = [
  ["capacityMw", "capacity"],
  ["capacityUtilizationPercent", "utilization"],
  ["dailyWasteTonnes", "waste input"],
  ["capitalCostCrore", "capital cost"],
];
const maxItems = 16;
// The engine accepts nothing higher.
const maxBudget = 2000;
const maxWaste = 10000;

function number(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new InputError(`${label} needs a number.`);
  }
  return value;
}

function wholeNumber(value, label) {
  if (!Number.isInteger(number(value, label))) {
    throw new InputError(`${label} must be a whole number.`);
  }
  return value;
}

function items(value, label) {
  if (!Array.isArray(value) || value.length > maxItems) {
    throw new InputError(`Send a list of up to ${maxItems} ${label}.`);
  }
  if (value.some((item) => !item || typeof item !== "object")) {
    throw new InputError(`Every entry in ${label} must be an object.`);
  }
  return value;
}

const projectArgs = (body) => [
  number(body.plantCapacityMw, "Plant capacity"),
  number(body.capacityUtilizationPercent, "Capacity utilization"),
  number(body.dailyWasteTonnes, "Daily waste"),
  wholeNumber(body.operatingDaysPerYear, "Operating days"),
  number(body.capitalCostCrore, "Capital cost"),
  number(body.grantCrore, "Grant"),
  wholeNumber(body.projectYear ?? 1, "Project year"),
  number(body.averageSbiMclrPercent, "SBI MCLR"),
  number(body.matRatePercent, "MAT rate"),
];

const lifetimeArgs = (body) => [
  ...projectArgs(body),
  number(body.debtSharePercent, "Debt share"),
  number(body.omPercentOfCapital, "O&M cost"),
  number(body.omEscalationPercent, "O&M escalation"),
  number(body.auxiliaryConsumptionPercent, "Auxiliary consumption"),
  number(body.tippingFeeRupeesPerTonne, "Tipping fee"),
];

export function createApi(executable) {
  const engine = (args) => callEngine(executable, args);

  const estimate = (body) => engine(["estimate", ...projectArgs(body)]);

  const lifetime = (body) => engine(["lifetime", ...lifetimeArgs(body)]);

  const grant = (body) =>
    engine([
      "grant",
      ...lifetimeArgs(body),
      number(body.targetRupeesPerKwh, "Target price"),
    ]);

  const choose = (plants, budget, waste) =>
    engine([
      "optimize",
      budget,
      waste,
      plants.length,
      ...plants.flatMap((plant, index) =>
        plantFields.map(([key, label]) =>
          number(plant[key], `${plant.name || `Plant ${index + 1}`}: ${label}`),
        ),
      ),
    ]);

  // A plant's rule can be "always" or "never". Plants marked "always" are paid
  // for first, and the rest compete for what is left.
  async function optimize(body) {
    const plants = items(body.plants, "plants");
    const budget = number(body.capitalBudgetCrore, "Budget");
    const waste = number(body.availableWasteTonnesPerDay, "Waste supply");
    const forced = plants.filter((plant) => plant.rule === "always");
    const open = plants.filter(
      (plant) => plant.rule !== "always" && plant.rule !== "never",
    );
    const withPlants = (result, selectedPlants) => ({
      ...result,
      selectedPlants,
      selectedIndices: selectedPlants.map((plant) => plants.indexOf(plant)),
    });

    if (forced.length === 0) {
      const result = await choose(open, budget, waste);
      return withPlants(
        result,
        result.selectedIndices.map((index) => open[index]),
      );
    }

    // At the highest limits every forced plant fits, so this adds them up.
    const base = await choose(forced, maxBudget, maxWaste);
    const moneyNeeded = base.capitalFrontier.at(-1).limit;
    const wasteNeeded = base.wasteFrontier.at(-1).limit;
    if (
      base.selectedIndices.length < forced.length ||
      moneyNeeded > budget ||
      wasteNeeded > waste
    ) {
      throw new InputError(
        'The plants marked "Always build" do not fit your budget and waste supply.',
      );
    }
    const rest = await choose(open, budget - moneyNeeded, waste - wasteNeeded);
    const shift = (frontier, needed) => [
      { limit: 0, annualGenerationMwh: 0 },
      ...frontier.map((point) => ({
        limit: point.limit + needed,
        annualGenerationMwh:
          point.annualGenerationMwh + base.annualGenerationMwh,
      })),
    ];
    const chosen = new Set([
      ...forced,
      ...rest.selectedIndices.map((index) => open[index]),
    ]);
    return withPlants(
      {
        annualGenerationMwh:
          base.annualGenerationMwh + rest.annualGenerationMwh,
        dailyWasteTonnes: base.dailyWasteTonnes + rest.dailyWasteTonnes,
        capitalCostCrore: base.capitalCostCrore + rest.capitalCostCrore,
        capitalFrontier: shift(rest.capitalFrontier, moneyNeeded),
        wasteFrontier: shift(rest.wasteFrontier, wasteNeeded),
      },
      plants.filter((plant) => chosen.has(plant)),
    );
  }

  async function dispatch(body) {
    const loads = items(body.loads, "loads");
    const result = await engine([
      "dispatch",
      number(body.availableGenerationMwhPerDay, "Available generation"),
      number(body.streetLampWattage, "Lamp power"),
      number(body.streetLampHoursPerNight, "Lamp hours"),
      loads.length,
      ...loads.flatMap((load, index) => {
        const name = load.name || `Load ${index + 1}`;
        return [
          wholeNumber(load.priority, `${name}: priority`),
          number(load.demandMwhPerDay, `${name}: daily need`),
        ];
      }),
    ]);
    const served = result.loads.map((load) => ({
      ...loads[load.index],
      ...load,
    }));
    return {
      ...result,
      loads: served,
      orderedLoads: result.queueOrder.map((index) => served[index]),
    };
  }

  // Optimizes the portfolio, then sends what it exports to the loads.
  async function plan(body) {
    const ownUse = number(body.auxiliaryConsumptionPercent, "Plant own use");
    if (ownUse < 0 || ownUse >= 100) {
      throw new InputError(
        "Plant own use must be at least 0% and less than 100%.",
      );
    }
    const portfolio = await optimize(body);
    const grossMwhPerDay = portfolio.annualGenerationMwh / 365;
    const netMwhPerDay = grossMwhPerDay * (1 - ownUse / 100);
    return {
      portfolio,
      grossMwhPerDay,
      ownUseMwhPerDay: grossMwhPerDay - netMwhPerDay,
      dispatch: await dispatch({
        ...body,
        availableGenerationMwhPerDay: netMwhPerDay,
      }),
    };
  }

  const routes = { estimate, lifetime, grant, optimize, dispatch, plan };

  return async function handleApi(request, response, pathname) {
    const name = pathname.slice("/api/".length);
    if (name === "health" && request.method === "GET") {
      return respond(response, 200, { status: "ok", backend: "C++" });
    }
    if (!Object.hasOwn(routes, name)) {
      return respond(response, 404, { error: "API route not found." });
    }
    if (request.method !== "POST") {
      response.setHeader("allow", "POST");
      return respond(response, 405, { error: "Use POST for this API route." });
    }
    try {
      respond(response, 200, await routes[name](await readBody(request)));
    } catch (error) {
      if (error instanceof InputError) {
        return respond(response, 400, { error: error.message });
      }
      console.error(error);
      respond(response, 500, {
        error: "The planning engine failed. Check the server log.",
      });
    }
  };
}

async function readBody(request) {
  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > 100_000)
      throw new InputError("Request body exceeds the 100 KB limit.");
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new InputError("Request body must be valid JSON.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new InputError("Request JSON must be an object.");
  }
  return body;
}

function respond(response, status, value) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  response.end(JSON.stringify(value));
}
