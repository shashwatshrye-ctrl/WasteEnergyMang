import { useState } from "react";
import { crore, downloadCsv, gwh, num, plural } from "../format.js";
import { numbersOnly } from "../scenario.js";
import useLive from "../useLive.js";
import FlowDiagram from "./FlowDiagram.jsx";
import FrontierChart from "./FrontierChart.jsx";
import LoadPanel, { LampPanel } from "./LoadPanel.jsx";
import NumberField from "./NumberField.jsx";
import PlantTable from "./PlantTable.jsx";

export default function PortfolioView({
  scenario,
  update,
  updateWithUndo,
  onOpenCost,
}) {
  const { project, ...request } = scenario;
  const body = numbersOnly(request);
  const { data, sent, error, pending } = useLive("/api/plan", body);
  const [axis, setAxis] = useState("capital");

  function exportPlan() {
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
      ["Service", "Tier", "Needs MWh/day", "Gets MWh/day"],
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

  return (
    <>
      <section className="opening">
        <div className="verdict" aria-live="polite">
          {data ? (
            <Verdict data={data} body={sent} update={update} onAxis={setAxis} />
          ) : (
            <h1>
              {error
                ? "The plan could not be worked out"
                : "Working out the best mix"}
            </h1>
          )}
          {error && (
            <p className="problem" role="alert">
              {error}
              {data && " Showing the last plan that worked."}
            </p>
          )}
        </div>
        <div className="limits">
          <NumberField
            label="Capital budget"
            unit="₹ crore"
            max={2000}
            value={scenario.capitalBudgetCrore}
            onChange={(capitalBudgetCrore) => {
              setAxis("capital");
              update({ capitalBudgetCrore });
            }}
            slider={{ max: 2000, step: 10 }}
          />
          <NumberField
            label="Waste supply"
            unit="tonnes a day"
            max={10000}
            value={scenario.availableWasteTonnesPerDay}
            onChange={(availableWasteTonnesPerDay) => {
              setAxis("waste");
              update({ availableWasteTonnesPerDay });
            }}
            slider={{ max: 5000, step: 10 }}
          />
        </div>
      </section>

      <div className={pending && data ? "results updating" : "results"}>
        {data && (
          <section className="card">
            <div className="card-head">
              <h2>Where the waste goes, and where the power ends up</h2>
              <button type="button" className="quiet" onClick={exportPlan}>
                Export CSV
              </button>
            </div>
            <FlowDiagram
              data={data}
              wasteSupply={sent.availableWasteTonnesPerDay}
            />
          </section>
        )}

        <div className="pair">
          <div className="column-stack">
            <PlantTable
              plants={scenario.plants}
              selected={data?.portfolio.selectedPlants}
              limits={sent}
              update={update}
              updateWithUndo={updateWithUndo}
              onOpenCost={onOpenCost}
            />
            <LoadPanel
              scenario={scenario}
              dispatch={data?.dispatch}
              update={update}
              updateWithUndo={updateWithUndo}
            />
          </div>
          <div className="column-stack">
            {data && (
              <FrontierChart
                portfolio={data.portfolio}
                body={sent}
                axis={axis}
                onAxis={setAxis}
                update={update}
              />
            )}
            <LampPanel
              scenario={scenario}
              dispatch={data?.dispatch}
              update={update}
            />
          </div>
        </div>
      </div>
    </>
  );
}

const nextStep = (frontier, limit, best) =>
  frontier.find(
    (point) => point.limit > limit && point.annualGenerationMwh > best + 1e-6,
  );

function Verdict({ data, body, update, onAxis }) {
  const { portfolio } = data;
  const built = portfolio.selectedPlants.length;
  const total = body.plants.length;
  const best = portfolio.annualGenerationMwh;
  const moreMoney = nextStep(
    portfolio.capitalFrontier,
    body.capitalBudgetCrore,
    best,
  );
  const moreWaste = nextStep(
    portfolio.wasteFrontier,
    body.availableWasteTonnesPerDay,
    best,
  );
  const gain = (point) =>
    best > 0
      ? `${num((point.annualGenerationMwh / best - 1) * 100, 1)}% more power`
      : `${gwh(point.annualGenerationMwh)} a year`;

  return (
    <>
      <h1>
        {built === 0 ? (
          "Nothing fits these limits yet"
        ) : (
          <>
            Build{" "}
            {built === total
              ? total === 1
                ? "the one plant"
                : `all ${total} plants`
              : `${built} of ${plural(total, "plant")}`}{" "}
            for <em>{gwh(best)}</em> a year
          </>
        )}
      </h1>
      <p>
        {built > 0
          ? `This uses ${crore(portfolio.capitalCostCrore)} of the budget and ${num(portfolio.dailyWasteTonnes)} tonnes of waste a day.`
          : total === 0
            ? "Add a plant below to start."
            : "Raise the budget or the waste supply until at least one plant fits."}
        {built > 0 &&
          !moreMoney &&
          !moreWaste &&
          " Raising either limit alone adds no more power."}
      </p>
      {(moreMoney || moreWaste) && (
        <ul className="next-steps">
          {moreMoney && (
            <li>
              <button
                type="button"
                onClick={() => {
                  onAxis("capital");
                  update({ capitalBudgetCrore: moreMoney.limit });
                }}
              >
                Raise budget to {crore(moreMoney.limit)}
              </button>
              <span>{gain(moreMoney)}</span>
            </li>
          )}
          {moreWaste && (
            <li>
              <button
                type="button"
                onClick={() => {
                  onAxis("waste");
                  update({ availableWasteTonnesPerDay: moreWaste.limit });
                }}
              >
                Raise waste to {num(moreWaste.limit)} t a day
              </button>
              <span>{gain(moreWaste)}</span>
            </li>
          )}
        </ul>
      )}
    </>
  );
}
