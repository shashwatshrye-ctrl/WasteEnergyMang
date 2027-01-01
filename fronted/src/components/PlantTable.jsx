import { num, toNumber } from "../format.js";
import { hoursPerYear, maxItems, technologies } from "../scenario.js";

const columns = [
  ["capacityMw", "MW", "capacity in MW"],
  ["capacityUtilizationPercent", "CUF %", "capacity utilization in percent"],
  ["dailyWasteTonnes", "t/day", "waste in tonnes a day"],
  ["capitalCostCrore", "₹ crore", "capital cost in crore rupees"],
];

const kwhPerKcal = 1 / 860.42;
// Burning waste rarely turns more than about a third of its heat into power.
const highEfficiency = 0.35;

function yieldOf(plant) {
  const kwhPerTonne =
    (toNumber(plant.capacityMw) *
      1000 *
      hoursPerYear *
      toNumber(plant.capacityUtilizationPercent)) /
    100 /
    365 /
    toNumber(plant.dailyWasteTonnes);
  const { calorificValue } = technologies[plant.technology];
  const efficiency = kwhPerTonne / (calorificValue * 1000 * kwhPerKcal);
  return { kwhPerTonne, efficiency, calorificValue };
}

function reasonLeftOut(plant, limits) {
  if (toNumber(plant.capitalCostCrore) > limits.capitalBudgetCrore)
    return "Costs more than the budget";
  if (toNumber(plant.dailyWasteTonnes) > limits.availableWasteTonnesPerDay)
    return "Needs more waste than there is";
  return "Not in the best mix";
}

export default function PlantTable({
  plants,
  selected,
  limits,
  update,
  updateWithUndo,
  onOpenCost,
}) {
  const chosen = new Set(selected?.map((plant) => plant.id));
  const edit = (id, key, value) =>
    update({
      plants: plants.map((plant) =>
        plant.id === id ? { ...plant, [key]: value } : plant,
      ),
    });

  function add() {
    update({
      plants: [
        ...plants,
        {
          id: `plant-${Date.now()}`,
          name: `New plant ${plants.length + 1}`,
          technology: "Municipal solid waste",
          capacityMw: 5,
          capacityUtilizationPercent: 75,
          dailyWasteTonnes: 220,
          capitalCostCrore: 90,
        },
      ],
    });
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2>Candidate plants</h2>
        <button
          type="button"
          onClick={add}
          disabled={plants.length >= maxItems}
        >
          Add plant
        </button>
      </div>
      <p className="card-note">
        {plants.length >= maxItems
          ? `The planner compares up to ${maxItems} plants.`
          : "Sample plants are made up. Replace them with your own."}
      </p>
      <div className="plant-list" role="table" aria-label="Candidate plants">
        <div className="plant-row plant-columns" role="row">
          <span role="columnheader">Plant</span>
          {columns.map(([key, label]) => (
            <span role="columnheader" key={key}>
              {label}
            </span>
          ))}
          <span role="columnheader">Decision</span>
        </div>
        {plants.map((plant) => {
          const built = chosen.has(plant.id);
          const { kwhPerTonne, efficiency, calorificValue } = yieldOf(plant);
          return (
            <div
              key={plant.id}
              role="row"
              className={built ? "plant-row built" : "plant-row"}
            >
              <div role="cell" className="plant-name">
                <input
                  type="text"
                  aria-label="Plant name"
                  value={plant.name}
                  maxLength={48}
                  onChange={(event) =>
                    edit(plant.id, "name", event.target.value)
                  }
                />
                <select
                  aria-label={`${plant.name} technology`}
                  value={plant.technology}
                  onChange={(event) =>
                    edit(plant.id, "technology", event.target.value)
                  }
                >
                  {Object.keys(technologies).map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </div>
              {columns.map(([key, label, full]) => (
                <label role="cell" className="cell-field" key={key}>
                  <span>{label}</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    required
                    min="0.1"
                    max={
                      {
                        capacityUtilizationPercent: 100,
                        dailyWasteTonnes: 10000,
                        capitalCostCrore: 2000,
                      }[key]
                    }
                    step="any"
                    aria-label={`${plant.name} ${full}`}
                    value={plant[key]}
                    onChange={(event) =>
                      edit(plant.id, key, event.target.value)
                    }
                  />
                </label>
              ))}
              <div role="cell" className="decision">
                {selected && <strong>{built ? "Build" : "Leave out"}</strong>}
                {selected && !built && (
                  <span>{reasonLeftOut(plant, limits)}</span>
                )}
              </div>
              <div role="cell" className="plant-foot">
                {Number.isFinite(kwhPerTonne) && (
                  <span>
                    {num(kwhPerTonne)} kWh per tonne
                    {efficiency > highEfficiency && (
                      <b>
                        {" "}
                        looks too high: it means {num(efficiency * 100)}%
                        efficiency at {num(calorificValue)} kcal/kg
                      </b>
                    )}
                  </span>
                )}
                <button
                  type="button"
                  className="link"
                  onClick={() => onOpenCost(plant)}
                >
                  Price its power
                </button>
                <button
                  type="button"
                  className="link"
                  aria-label={`Remove ${plant.name}`}
                  onClick={() =>
                    updateWithUndo(
                      { plants: plants.filter((item) => item.id !== plant.id) },
                      `Removed ${plant.name}.`,
                    )
                  }
                >
                  Remove
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
