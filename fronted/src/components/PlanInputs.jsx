import { useState } from "react";
import { num, toNumber } from "../format.js";
import { hoursPerYear, maxItems, technologies, tiers } from "../scenario.js";
import { EditableRow, Limit, NumberRow, Select } from "./fields.jsx";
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

function reasonLeftOut(plant, limits) {
  if (toNumber(plant.capitalCostCrore) > limits.capitalBudgetCrore)
    return "over budget";
  if (toNumber(plant.dailyWasteTonnes) > limits.availableWasteTonnesPerDay)
    return "needs more waste";
  return "";
}

export default function PlanInputs({
  scenario,
  data,
  sent,
  nextSteps,
  update,
  updateWithUndo,
  onAxis,
  onOpenCost,
}) {
  const [open, setOpen] = useState(null);
  const toggle = (id) => setOpen((current) => (current === id ? null : id));

  const setLimit = (field, axis) => (value) => {
    onAxis(axis);
    update({ [field]: value });
  };
  const setBudget = setLimit("capitalBudgetCrore", "capital");
  const setWaste = setLimit("availableWasteTonnesPerDay", "waste");

  function add(list, item) {
    const id = `${list}-${Date.now()}`;
    update({ [list]: [...scenario[list], { id, ...item }] });
    setOpen(id);
  }
  const edit = (list, id, key, value) =>
    update({
      [list]: scenario[list].map((item) =>
        item.id === id ? { ...item, [key]: value } : item,
      ),
    });
  const remove = (list, item) =>
    updateWithUndo(
      { [list]: scenario[list].filter((other) => other.id !== item.id) },
      `Removed ${item.name}.`,
    );

  return (
    <>
      <section className="limits">
        <Limit
          label="Capital budget"
          unit="₹ cr"
          max={2000}
          sliderMax={2000}
          value={scenario.capitalBudgetCrore}
          onChange={setBudget}
        >
          <NextStep
            step={nextSteps?.money}
            text={(limit) => `₹${num(limit, 1)} cr`}
            none="A bigger budget alone adds nothing."
            onUse={setBudget}
          />
        </Limit>
        <Limit
          label="Waste supply"
          unit="t/day"
          max={10000}
          sliderMax={5000}
          value={scenario.availableWasteTonnesPerDay}
          onChange={setWaste}
        >
          <NextStep
            step={nextSteps?.waste}
            text={(limit) => `${num(limit)} t/day`}
            none="More waste alone adds nothing."
            onUse={setWaste}
          />
        </Limit>
      </section>

      <section>
        <ListHead
          title="Candidate plants"
          action="Add plant"
          full={scenario.plants.length >= maxItems}
          onAdd={() =>
            add("plants", {
              name: `New plant ${scenario.plants.length + 1}`,
              technology: "Municipal solid waste",
              capacityMw: 5,
              capacityUtilizationPercent: 75,
              dailyWasteTonnes: 220,
              capitalCostCrore: 90,
            })
          }
        />
        <ul className="items">
          {scenario.plants.map((plant) => (
            <PlantRow
              key={plant.id}
              plant={plant}
              built={data?.portfolio.selectedPlants.some(
                (item) => item.id === plant.id,
              )}
              limits={sent}
              open={open === plant.id}
              onToggle={() => toggle(plant.id)}
              onEdit={(key) => (value) => edit("plants", plant.id, key, value)}
              onRemove={() => remove("plants", plant)}
              onOpenCost={() => onOpenCost(plant)}
            />
          ))}
        </ul>
        {scenario.plants.length === 0 && (
          <p className="quiet-note">No plants yet. Add one.</p>
        )}
      </section>

      <section>
        <ListHead
          title="Power priorities"
          action="Add service"
          full={scenario.loads.length >= maxItems}
          onAdd={() =>
            add("loads", {
              name: `New service ${scenario.loads.length + 1}`,
              priority: 2,
              demandMwhPerDay: 10,
            })
          }
        />
        <ul className="items">
          {[...scenario.loads]
            .sort((a, b) => b.priority - a.priority)
            .map((load) => (
              <LoadRow
                key={load.id}
                load={load}
                result={data?.dispatch.loads.find(
                  (item) => item.id === load.id,
                )}
                open={open === load.id}
                onToggle={() => toggle(load.id)}
                onEdit={(key) => (value) => edit("loads", load.id, key, value)}
                onRemove={() => remove("loads", load)}
              />
            ))}
        </ul>
        {scenario.loads.length === 0 && (
          <p className="quiet-note">
            No services, so street lamps get everything.
          </p>
        )}
      </section>

      <section>
        <h2>Running assumptions</h2>
        <NumberRow
          label="Plants' own use"
          unit="%"
          max={99}
          value={scenario.auxiliaryConsumptionPercent}
          onChange={(auxiliaryConsumptionPercent) =>
            update({ auxiliaryConsumptionPercent })
          }
        />
        <NumberRow
          label="Street lamp power"
          unit="W"
          min={1}
          value={scenario.streetLampWattage}
          onChange={(streetLampWattage) => update({ streetLampWattage })}
        />
        <NumberRow
          label="Lamp hours a night"
          unit="h"
          min={0.1}
          max={24}
          value={scenario.streetLampHoursPerNight}
          onChange={(streetLampHoursPerNight) =>
            update({ streetLampHoursPerNight })
          }
        />
      </section>
    </>
  );
}

function NextStep({ step, text, none, onUse }) {
  if (step === undefined) return "\u00a0";
  if (step === null) return none;
  return (
    <>
      <button
        type="button"
        className="text-button"
        onClick={() => onUse(step.limit)}
      >
        Use {text(step.limit)}
      </button>{" "}
      for {step.gain}
    </>
  );
}

function ListHead({ title, action, full, onAdd }) {
  return (
    <div className="list-head">
      <h2>{title}</h2>
      <button
        type="button"
        className="text-button"
        disabled={full}
        onClick={onAdd}
      >
        <Icon name="plus" size={16} />
        {full ? "16 is the limit" : action}
      </button>
    </div>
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
  const unlikely = efficiency > highEfficiency && Number.isFinite(kwhPerTonne);
  const reason = built === false && reasonLeftOut(plant, limits);
  return (
    <EditableRow
      open={open}
      onToggle={onToggle}
      label={`${plant.name}, ${built ? "build" : "leave out"}. Edit`}
      summary={
        <>
          <span className={built ? "mark mark-on" : "mark"}>
            {built && <Icon name="check" size={13} />}
          </span>
          <span className="item-text">
            <strong>{plant.name}</strong>
            <small>
              {num(toNumber(plant.capacityMw), 1)} MW,{" "}
              {num(toNumber(plant.dailyWasteTonnes))} t/day
              {reason && `, ${reason}`}
            </small>
          </span>
          {unlikely && (
            <span
              className="alert-icon"
              title="Output looks too high for this much waste"
            >
              <Icon name="warning" size={16} />
            </span>
          )}
          <span className="item-value">
            ₹{num(toNumber(plant.capitalCostCrore), 1)} cr
          </span>
        </>
      }
    >
      <input
        type="text"
        aria-label="Plant name"
        value={plant.name}
        maxLength={48}
        onChange={(event) => onEdit("name")(event.target.value)}
      />
      <Select
        label="Technology"
        value={plant.technology}
        onChange={onEdit("technology")}
      >
        {Object.keys(technologies).map((name) => (
          <option key={name}>{name}</option>
        ))}
      </Select>
      <NumberRow
        label="Capacity"
        unit="MW"
        min={0.1}
        value={plant.capacityMw}
        onChange={onEdit("capacityMw")}
      />
      <NumberRow
        label="Capacity utilization"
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
      {Number.isFinite(kwhPerTonne) && (
        <p className={unlikely ? "yield unlikely" : "yield"}>
          Makes {num(kwhPerTonne)} kWh per tonne.
          {unlikely &&
            ` That looks too high: it means ${num(efficiency * 100)}% efficiency at ${num(calorificValue)} kcal/kg.`}
        </p>
      )}
      <div className="item-actions">
        <button type="button" className="text-button" onClick={onOpenCost}>
          <Icon name="rupee" size={16} />
          Price its power
        </button>
        <button type="button" className="text-button" onClick={onRemove}>
          <Icon name="trash" size={16} />
          Remove
        </button>
      </div>
    </EditableRow>
  );
}

function LoadRow({ load, result, open, onToggle, onEdit, onRemove }) {
  const need = result?.demandMwhPerDay ?? 0;
  const share = need > 0 ? (result.allocatedMwhPerDay / need) * 100 : 100;
  const short = result && share < 99.95;
  return (
    <EditableRow
      open={open}
      onToggle={onToggle}
      label={`${load.name}, priority ${load.priority}. Edit`}
      summary={
        <>
          <span className="tier">{load.priority}</span>
          <span className="item-text">
            <strong>{load.name}</strong>
            <small className={short ? "short" : undefined}>
              {tiers[load.priority]}
              {result && (short ? `, ${num(share)}% served` : ", fully served")}
            </small>
          </span>
          <span className="item-value">
            {num(toNumber(load.demandMwhPerDay), 1)} MWh
          </span>
        </>
      }
    >
      <input
        type="text"
        aria-label="Service name"
        value={load.name}
        maxLength={48}
        onChange={(event) => onEdit("name")(event.target.value)}
      />
      <Select
        label="Priority"
        value={load.priority}
        onChange={(value) => onEdit("priority")(Number(value))}
      >
        {[5, 4, 3, 2, 1].map((tier) => (
          <option
            key={tier}
            value={tier}
          >{`Priority ${tier}: ${tiers[tier]}`}</option>
        ))}
      </Select>
      <NumberRow
        label="Needs each day"
        unit="MWh"
        value={load.demandMwhPerDay}
        onChange={onEdit("demandMwhPerDay")}
      />
      <div className="item-actions">
        <button type="button" className="text-button" onClick={onRemove}>
          <Icon name="trash" size={16} />
          Remove
        </button>
      </div>
    </EditableRow>
  );
}
