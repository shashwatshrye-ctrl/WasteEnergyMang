import { useState } from "react";
import { crore, downloadCsv, gwh, num, toNumber } from "../format.js";
import {
  loadSavedPlan,
  numbersOnly,
  rules,
  storeSavedPlan,
} from "../scenario.js";
import useLive from "../useLive.js";
import { BigField, NumberRow } from "./fields.jsx";
import FrontierChart from "./FrontierChart.jsx";
import { Headline, PageActions } from "./Page.jsx";
import PlantList from "./PlantList.jsx";
import PowerList from "./PowerList.jsx";

const axes = {
  capital: {
    name: "Budget",
    field: "capitalBudgetCrore",
    frontier: "capitalFrontier",
    label: (value) => crore(value),
  },
  waste: {
    name: "Waste supply",
    field: "availableWasteTonnesPerDay",
    frontier: "wasteFrontier",
    label: (value) => `${num(value)} t/day`,
  },
};

/** The smallest higher limit that gives more power, if there is one. */
function nextStep(frontier, limit, best) {
  const point = frontier.find(
    (item) => item.limit > limit && item.annualGenerationMwh > best + 1e-6,
  );
  return (
    point && {
      limit: point.limit,
      gain: gwh(point.annualGenerationMwh - best),
    }
  );
}

function headline(built, total, mwh) {
  if (total === 0) return "Add a plant to start planning";
  if (built === 0) return "No plant fits these limits";
  const which =
    built < total
      ? `${built} of ${total} plants`
      : total === 1
        ? "the plant"
        : `all ${total} plants`;
  return `Build ${which} and make ${gwh(mwh)} a year`;
}

export default function PortfolioView({
  scenario,
  update,
  updateWithUndo,
  onOpenCost,
  actions,
}) {
  const { project, ...request } = scenario;
  const { data, sent, error } = useLive("/api/plan", numbersOnly(request));
  const [axis, setAxis] = useState("capital");
  const [saved, setSaved] = useState(loadSavedPlan);

  const portfolio = data?.portfolio;
  const best = portfolio?.annualGenerationMwh;
  const short = data?.dispatch.orderedLoads.filter(
    (load) => load.allocatedMwhPerDay < load.demandMwhPerDay - 0.05,
  );
  const shown = axes[axis];
  const typed = toNumber(scenario[shown.field]);

  function save(plan) {
    storeSavedPlan(plan);
    setSaved(plan);
  }

  const limit = (key) => {
    const { field, frontier, label } = axes[key];
    const step = data && nextStep(portfolio[frontier], sent[field], best);
    return {
      value: scenario[field],
      onChange: (value) => update({ [field]: value }),
      active: axis === key,
      onActivate: () => setAxis(key),
      children: (
        <p className="hint">
          {step ? (
            <button
              type="button"
              className="link"
              onClick={() => {
                setAxis(key);
                update({ [field]: step.limit });
              }}
            >
              {label(step.limit)} adds {step.gain}
            </button>
          ) : (
            data && "More of this alone adds nothing"
          )}
        </p>
      ),
    };
  };
  const remove = (list) => (item) =>
    updateWithUndo(
      { [list]: scenario[list].filter((other) => other.id !== item.id) },
      `Removed ${item.name}.`,
    );

  return (
    <div className="page">
      <Headline
        title={
          data
            ? headline(
                portfolio.selectedPlants.length,
                sent.plants.length,
                best,
              )
            : error
              ? "The plan could not be worked out"
              : "Working out the best mix"
        }
        error={error}
        stale={Boolean(data)}
      >
        {data && best > 0 && (
          <p>
            It costs ₹{num(portfolio.capitalCostCrore, 1)} crore and burns{" "}
            {num(portfolio.dailyWasteTonnes)} tonnes of waste a day.{" "}
            {short.length === 0
              ? "Every service gets the power it needs."
              : `There is not enough power for ${listNames(short)}.`}
          </p>
        )}
      </Headline>

      <div className="big-fields two">
        <BigField
          label="Budget"
          prefix="₹"
          unit="crore"
          max={2000}
          {...limit("capital")}
        />
        <BigField
          label="Waste supply"
          unit="t/day"
          max={10000}
          {...limit("waste")}
        />
      </div>

      {data && (
        <FrontierChart
          points={portfolio[shown.frontier]}
          current={
            Number.isFinite(typed) ? Math.max(0, typed) : sent[shown.field]
          }
          name={shown.name}
          label={shown.label}
          onPick={(value) => update({ [shown.field]: value })}
        />
      )}
      {data && best > 0 && (
        <Comparison
          saved={saved}
          mwh={best}
          cost={portfolio.capitalCostCrore}
          onSave={() =>
            save({
              scenario: sent && { ...numbersOnly(scenario) },
              mwh: best,
              cost: portfolio.capitalCostCrore,
            })
          }
          onOpen={() =>
            updateWithUndo(
              { ...saved.scenario, project: scenario.project },
              "Opened your saved plan.",
            )
          }
          onClear={() => save(null)}
        />
      )}

      <div className="columns">
        <PlantList
          plants={scenario.plants}
          selected={portfolio?.selectedPlants}
          limits={sent}
          onChange={(plants) => update({ plants })}
          onRemove={remove("plants")}
          onOpenCost={onOpenCost}
        />
        <PowerList
          loads={scenario.loads}
          data={data}
          onChange={(loads) => update({ loads })}
          onRemove={remove("loads")}
        />
      </div>

      <details>
        <summary>Assumptions</summary>
        <div className="assumptions">
          <NumberRow
            label="Power the plants use"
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
        </div>
      </details>

      <PageActions
        actions={actions}
        onDownload={data && (() => exportPlan(data, sent))}
      />
    </div>
  );
}

function listNames(loads) {
  const names = loads.map((load) => load.name);
  return names.length > 1
    ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
    : names[0];
}

/** Sets the plan on screen against one saved earlier. */
function Comparison({ saved, mwh, cost, onSave, onOpen, onClear }) {
  if (!saved) {
    return (
      <p className="comparison">
        <button type="button" className="link" onClick={onSave}>
          Save this plan to compare
        </button>
      </p>
    );
  }
  const power = mwh - saved.mwh;
  const money = cost - saved.cost;
  const side = (value) => (value > 0 ? "more" : "less");
  const same = Math.abs(power) < 50 && Math.abs(money) < 0.05;
  return (
    <p className="comparison">
      <span>
        {same
          ? `Same output and cost as your saved plan.`
          : `Your saved plan makes ${gwh(saved.mwh)} for ₹${num(saved.cost, 1)} crore. This one makes ${
              Math.abs(power) < 50
                ? "the same"
                : `${gwh(Math.abs(power))} ${side(power)}`
            } and costs ${
              Math.abs(money) < 0.05
                ? "the same"
                : `₹${num(Math.abs(money), 1)} crore ${side(money)}`
            }.`}
      </span>
      {!same && (
        <button type="button" className="link" onClick={onOpen}>
          Open saved
        </button>
      )}
      {!same && (
        <button type="button" className="link" onClick={onSave}>
          Replace it
        </button>
      )}
      <button type="button" className="link" onClick={onClear}>
        Forget it
      </button>
    </p>
  );
}

function exportPlan(data, sent) {
  const { portfolio, dispatch } = data;
  const chosen = new Set(portfolio.selectedPlants.map((plant) => plant.id));
  const frontierRows = (points) =>
    points.map((point) => [point.limit, Math.round(point.annualGenerationMwh)]);
  downloadCsv("wattcycle-plan.csv", [
    [
      "Plant",
      "Technology",
      "MW",
      "CUF %",
      "Waste t/day",
      "Cost Rs crore",
      "Rule",
      "Decision",
    ],
    ...sent.plants.map((plant) => [
      plant.name,
      plant.technology,
      plant.capacityMw,
      plant.capacityUtilizationPercent,
      plant.dailyWasteTonnes,
      plant.capitalCostCrore,
      rules[plant.rule ?? "auto"],
      chosen.has(plant.id) ? "Build" : "Leave out",
    ]),
    [],
    ["Service", "Priority", "Needs MWh/day", "Gets MWh/day"],
    ...dispatch.orderedLoads.map((load) => [
      load.name,
      load.priority,
      load.demandMwhPerDay,
      +load.allocatedMwhPerDay.toFixed(2),
    ]),
    [],
    ["Generation MWh/year", Math.round(portfolio.annualGenerationMwh)],
    ["Cost Rs crore", portfolio.capitalCostCrore],
    ["Waste t/day", portfolio.dailyWasteTonnes],
    ["Plant own use MWh/day", +data.ownUseMwhPerDay.toFixed(2)],
    ["Surplus MWh/day", +dispatch.remainingEnergyMwhPerDay.toFixed(2)],
    [],
    ["Budget from, Rs crore", "Best MWh/year"],
    ...frontierRows(portfolio.capitalFrontier),
    [],
    ["Waste supply from, t/day", "Best MWh/year"],
    ...frontierRows(portfolio.wasteFrontier),
  ]);
}
