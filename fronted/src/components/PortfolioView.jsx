import { useState } from "react";
import { downloadCsv, gwh, num } from "../format.js";
import { numbersOnly } from "../scenario.js";
import useLive from "../useLive.js";
import FlowDiagram from "./FlowDiagram.jsx";
import FrontierChart from "./FrontierChart.jsx";
import LampStreet from "./LampStreet.jsx";
import PlanInputs from "./PlanInputs.jsx";
import Workspace, { Figure, StageHead } from "./Workspace.jsx";

/** The smallest higher limit that gives more power, or null if none does. */
function nextStep(frontier, limit, best) {
  const point = frontier.find(
    (item) => item.limit > limit && item.annualGenerationMwh > best + 1e-6,
  );
  if (!point) return null;
  return {
    limit: point.limit,
    gain:
      best > 0
        ? `${num((point.annualGenerationMwh / best - 1) * 100, 1)}% more power`
        : `${gwh(point.annualGenerationMwh)} a year`,
  };
}

function headline(built, total) {
  if (total === 0) return "Add a plant to start planning";
  if (built === 0) return "No plant fits these limits";
  if (built === total)
    return total === 1 ? "Build the plant" : `Build all ${total} plants`;
  return `Build ${built} of the ${total} plants`;
}

export default function PortfolioView({
  scenario,
  update,
  updateWithUndo,
  onOpenCost,
}) {
  const { project, ...request } = scenario;
  const { data, sent, error, pending } = useLive(
    "/api/plan",
    numbersOnly(request),
  );
  const [axis, setAxis] = useState("capital");

  const portfolio = data?.portfolio;
  const best = portfolio?.annualGenerationMwh;
  const nextSteps = data && {
    money: nextStep(portfolio.capitalFrontier, sent.capitalBudgetCrore, best),
    waste: nextStep(
      portfolio.wasteFrontier,
      sent.availableWasteTonnesPerDay,
      best,
    ),
  };
  const short = data?.dispatch.orderedLoads.filter(
    (load) => load.allocatedMwhPerDay < load.demandMwhPerDay - 0.005,
  );

  return (
    <Workspace
      updating={pending && Boolean(data)}
      panelLabel="Plan inputs"
      panel={
        <PlanInputs
          {...{
            scenario,
            data,
            sent,
            nextSteps,
            update,
            updateWithUndo,
            onOpenCost,
          }}
          onAxis={setAxis}
        />
      }
      stage={
        <>
          <StageHead
            title={
              data
                ? headline(portfolio.selectedPlants.length, sent.plants.length)
                : error
                  ? "The plan could not be worked out"
                  : "Working out the best mix"
            }
            error={error}
            stale={Boolean(data)}
            onExport={data && (() => exportPlan(data, sent))}
          >
            {data &&
              best > 0 &&
              (short.length === 0
                ? "Every service gets the power it needs."
                : `Not enough power for ${short.map((load) => load.name).join(", ")}.`)}
          </StageHead>
          {data && (
            <>
              <dl className="figures">
                <Figure
                  label="Power a year"
                  value={num(best / 1000, best < 1e4 ? 1 : 0)}
                  unit="GWh"
                  detail={`${num(data.grossMwhPerDay)} MWh a day`}
                />
                <Figure
                  label="Cost to build"
                  value={`₹${num(portfolio.capitalCostCrore, 1)}`}
                  unit="crore"
                  used={
                    portfolio.capitalCostCrore / (sent.capitalBudgetCrore || 1)
                  }
                  detail={`of ₹${num(sent.capitalBudgetCrore, 1)} crore`}
                />
                <Figure
                  label="Waste a day"
                  value={num(portfolio.dailyWasteTonnes)}
                  unit="tonnes"
                  used={
                    portfolio.dailyWasteTonnes /
                    (sent.availableWasteTonnesPerDay || 1)
                  }
                  detail={`of ${num(sent.availableWasteTonnesPerDay)} tonnes`}
                />
              </dl>
              {best > 0 && (
                <FlowDiagram
                  data={data}
                  wasteSupply={sent.availableWasteTonnesPerDay}
                />
              )}
            </>
          )}
        </>
      }
    >
      {data && (
        <>
          <FrontierChart
            portfolio={portfolio}
            body={sent}
            axis={axis}
            onAxis={setAxis}
            update={update}
          />
          <LampStreet dispatch={data.dispatch} />
        </>
      )}
    </Workspace>
  );
}

function exportPlan(data, sent) {
  const chosen = new Set(
    data.portfolio.selectedPlants.map((plant) => plant.id),
  );
  downloadCsv("wattcycle-plan.csv", [
    [
      "Plant",
      "Technology",
      "MW",
      "CUF %",
      "Waste t/day",
      "Cost Rs crore",
      "Decision",
    ],
    ...sent.plants.map((plant) => [
      plant.name,
      plant.technology,
      plant.capacityMw,
      plant.capacityUtilizationPercent,
      plant.dailyWasteTonnes,
      plant.capitalCostCrore,
      chosen.has(plant.id) ? "Build" : "Leave out",
    ]),
    [],
    ["Service", "Priority", "Needs MWh/day", "Gets MWh/day"],
    ...data.dispatch.orderedLoads.map((load) => [
      load.name,
      load.priority,
      load.demandMwhPerDay,
      +load.allocatedMwhPerDay.toFixed(2),
    ]),
    [],
    ["Generation MWh/year", Math.round(data.portfolio.annualGenerationMwh)],
    ["Cost Rs crore", data.portfolio.capitalCostCrore],
    ["Waste t/day", data.portfolio.dailyWasteTonnes],
    ["Plant own use MWh/day", +data.ownUseMwhPerDay.toFixed(2)],
    ["Surplus MWh/day", +data.dispatch.remainingEnergyMwhPerDay.toFixed(2)],
  ]);
}
