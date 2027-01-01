import { useState } from "react";
import { num, toNumber } from "../format.js";
import { hoursPerYear, maxItems, rules, technologies } from "../scenario.js";
import { EditableRow, NumberRow, SelectRow, TextRow } from "./fields.jsx";
import Icon from "./Icon.jsx";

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
  return {
    kwhPerTonne,
    calorificValue,
    efficiency: kwhPerTonne / (calorificValue * 1000 * kwhPerKcal),
  };
}

function note(plant, built, limits) {
  if (plant.rule === "always") return "always build";
  if (plant.rule === "never") return "never build";
  if (built !== false) return "";
  if (toNumber(plant.capitalCostCrore) > limits.capitalBudgetCrore)
    return "over budget";
  if (toNumber(plant.dailyWasteTonnes) > limits.availableWasteTonnesPerDay)
    return "needs more waste";
  return "";
}

export default function PlantList({
  plants,
  selected,
  limits,
  onChange,
  onRemove,
  onOpenCost,
}) {
  const [open, setOpen] = useState(null);

  function add() {
    const id = `plants-${Date.now()}`;
    onChange([
      ...plants,
      {
        id,
        name: `New plant ${plants.length + 1}`,
        technology: "Municipal solid waste",
        capacityMw: 5,
        capacityUtilizationPercent: 75,
        dailyWasteTonnes: 220,
        capitalCostCrore: 90,
        rule: "auto",
      },
    ]);
    setOpen(id);
  }

  return (
    <section>
      <h2>Plants</h2>
      <ul className="rows">
        {plants.map((plant) => (
          <PlantRow
            key={plant.id}
            plant={plant}
            built={selected?.some((item) => item.id === plant.id)}
            limits={limits}
            open={open === plant.id}
            onToggle={() => setOpen(open === plant.id ? null : plant.id)}
            onEdit={(key) => (value) =>
              onChange(
                plants.map((item) =>
                  item.id === plant.id ? { ...item, [key]: value } : item,
                ),
              )
            }
            onRemove={() => onRemove(plant)}
            onOpenCost={() => onOpenCost(plant)}
          />
        ))}
      </ul>
      {plants.length < maxItems && (
        <button type="button" className="link add" onClick={add}>
          Add a plant
        </button>
      )}
    </section>
  );
}

function PlantRow({
  plant,
  built,
  limits,
  open,
  onToggle,
  onEdit,
  onRemove,
  onOpenCost,
}) {
  const { kwhPerTonne, efficiency, calorificValue } = yieldOf(plant);
  const unlikely = Number.isFinite(kwhPerTonne) && efficiency > highEfficiency;
  const extra = note(plant, built, limits);
  return (
    <EditableRow
      open={open}
      onToggle={onToggle}
      label={`${plant.name}, ${built ? "build" : "leave out"}. Edit`}
      summary={
        <>
          <span className={built ? "mark on" : "mark"}>
            {built && <Icon name="check" size={14} />}
          </span>
          <span className={built === false ? "row-text out" : "row-text"}>
            {plant.name}
            <small>
              {num(toNumber(plant.capacityMw), 1)} MW,{" "}
              {num(toNumber(plant.dailyWasteTonnes))} t/day
              {extra && `, ${extra}`}
            </small>
          </span>
          {unlikely && (
            <span title="Makes more power than this much waste should allow">
              <Icon name="warning" size={17} />
            </span>
          )}
          <span className={built === false ? "row-value out" : "row-value"}>
            ₹{num(toNumber(plant.capitalCostCrore), 1)} cr
          </span>
        </>
      }
    >
      <SelectRow
        label="Decision"
        value={plant.rule ?? "auto"}
        onChange={onEdit("rule")}
        options={Object.entries(rules)}
      />
      <TextRow label="Name" value={plant.name} onChange={onEdit("name")} />
      <SelectRow
        label="Technology"
        value={plant.technology}
        onChange={onEdit("technology")}
        options={Object.keys(technologies).map((name) => [name, name])}
      />
      <NumberRow
        label="Capacity"
        unit="MW"
        min={0.1}
        value={plant.capacityMw}
        onChange={onEdit("capacityMw")}
      />
      <NumberRow
        label="Utilization"
        unit="%"
        min={0.1}
        max={100}
        value={plant.capacityUtilizationPercent}
        onChange={onEdit("capacityUtilizationPercent")}
      />
      <NumberRow
        label="Waste needed"
        unit="t/day"
        min={0.1}
        max={10000}
        value={plant.dailyWasteTonnes}
        onChange={onEdit("dailyWasteTonnes")}
      />
      <NumberRow
        label="Capital cost"
        unit="₹ cr"
        min={0.1}
        max={2000}
        value={plant.capitalCostCrore}
        onChange={onEdit("capitalCostCrore")}
      />
      {unlikely && (
        <p className="problem">
          <Icon name="warning" />
          <span>
            {num(kwhPerTonne)} kWh per tonne looks too high. It would need{" "}
            {num(efficiency * 100)}% efficiency at {num(calorificValue)}{" "}
            kcal/kg.
          </span>
        </p>
      )}
      <div className="editor-actions">
        <button type="button" className="link" onClick={onOpenCost}>
          Price its power
        </button>
        <button type="button" className="link" onClick={onRemove}>
          Remove
        </button>
      </div>
    </EditableRow>
  );
}
