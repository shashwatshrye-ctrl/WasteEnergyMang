import { useState } from "react";
import { crore, downloadCsv, num, perKwh, toNumber } from "../format.js";
import { cercNorms, numbersOnly } from "../scenario.js";
import useLive from "../useLive.js";
import CostChart, { costParts } from "./CostChart.jsx";
import { NumberRow } from "./fields.jsx";
import Workspace, { Figure, StageHead } from "./Workspace.jsx";

const groups = [
  {
    title: "The plant",
    fields: [
      ["plantCapacityMw", "Capacity", "MW", { min: 0.1 }],
      [
        "capacityUtilizationPercent",
        "Capacity utilization",
        "%",
        { min: 0.1, max: 100 },
      ],
      ["auxiliaryConsumptionPercent", "Own use", "%", { max: 99 }],
      ["dailyWasteTonnes", "Waste per working day", "t", { min: 0.1 }],
      [
        "operatingDaysPerYear",
        "Working days a year",
        "days",
        { min: 1, max: 366, step: 1 },
      ],
    ],
  },
  {
    title: "Paying for it",
    fields: [
      ["capitalCostCrore", "Capital cost", "₹ cr", { min: 0.1 }],
      ["grantCrore", "Grant or subsidy", "₹ cr", {}],
      ["debtSharePercent", "Share borrowed", "%", { max: 100 }],
      ["averageSbiMclrPercent", "SBI MCLR, 6-month average", "%", { max: 100 }],
      ["matRatePercent", "MAT rate", "%", { max: 99 }],
    ],
  },
  {
    title: "Running it",
    fields: [
      ["omPercentOfCapital", "O&M, share of capital", "%", { max: 100 }],
      ["omEscalationPercent", "O&M rise each year", "%", { max: 50 }],
      ["tippingFeeRupeesPerTonne", "Tipping fee earned", "₹/t", {}],
    ],
  },
];

export default function CostView({ project, onChange }) {
  const { data, sent, error, pending } = useLive(
    "/api/lifetime",
    numbersOnly(project),
  );
  const [year, setYear] = useState(1);
  const [hoverYear, setHoverYear] = useState(null);

  function applyNorms() {
    const { capitalCostPerMw, ...norms } = cercNorms;
    const capacity = toNumber(project.plantCapacityMw);
    onChange({
      ...norms,
      ...(capacity > 0 && {
        capitalCostCrore: +(capacity * capitalCostPerMw).toFixed(1),
      }),
    });
  }

  const shown = data?.years[(hoverYear ?? year) - 1];
  const first = data?.years[0];
  const last = data?.years.at(-1);

  return (
    <Workspace
      updating={pending && Boolean(data)}
      panelLabel="Cost assumptions"
      panel={
        <>
          <section>
            <p className="panel-note">
              CERC's norms for refuse-derived fuel plants are ₹22 crore per MW,
              80% utilization and O&amp;M at 8.5% of capital.
            </p>
            <button type="button" className="button" onClick={applyNorms}>
              Use CERC norms
            </button>
          </section>
          {groups.map((group) => (
            <section key={group.title}>
              <h2>{group.title}</h2>
              {group.fields.map(([key, label, unit, limits]) => (
                <NumberRow
                  key={key}
                  label={label}
                  unit={unit}
                  {...limits}
                  value={project[key]}
                  onChange={(value) => onChange({ [key]: value })}
                />
              ))}
            </section>
          ))}
        </>
      }
      stage={
        <>
          <StageHead
            title={
              data
                ? `Each unit has to sell for ${perKwh(data.levelisedCostRupeesPerKwh)}`
                : error
                  ? "The cost could not be worked out"
                  : "Working out the cost"
            }
            error={error}
            stale={Boolean(data)}
            onExport={data && (() => exportYears(data.years))}
          >
            {data &&
              "That price per kWh covers every cost and the allowed return over 20 years."}
          </StageHead>
          {data && (
            <dl className="figures">
              <Figure
                label="First year"
                value={perKwh(first.costRupeesPerKwh)}
                unit="per kWh"
              />
              <Figure
                label="Last year"
                value={perKwh(last.costRupeesPerKwh)}
                unit="per kWh"
              />
              <Figure
                label="Sold each year"
                value={num(data.netGenerationMwhPerYear / 1000, 1)}
                unit="GWh"
              />
              <Figure
                label="Net capital"
                value={`₹${num(sent.capitalCostCrore - sent.grantCrore, 1)}`}
                unit="crore"
              />
            </dl>
          )}
        </>
      }
    >
      {data && (
        <>
          <section className="cost-chart">
            <h2>What the price pays for, year by year</h2>
            <p className="quiet-note">
              ₹ per kWh. Point at a year to see its bill.
            </p>
            <CostChart
              data={data}
              year={hoverYear ?? year}
              onHover={setHoverYear}
              onSelect={setYear}
            />
          </section>

          <section className="bill">
            <h2>Year {shown.year}</h2>
            <table className="plain">
              <thead>
                <tr>
                  <th>Cost</th>
                  <th>₹ crore</th>
                  <th>₹ per kWh</th>
                </tr>
              </thead>
              <tbody>
                {costParts
                  .map((part, index) => ({ ...part, index }))
                  .reverse()
                  .map(({ label, value, index }) => (
                    <tr key={label}>
                      <td>
                        <i className={`swatch part-${index}`} />
                        {label}
                      </td>
                      <td>{value(shown).toFixed(2)}</td>
                      <td>{perUnit(value(shown), data)}</td>
                    </tr>
                  ))}
                {shown.tippingIncomeCrore > 0 && (
                  <tr>
                    <td>Less tipping fees</td>
                    <td>−{shown.tippingIncomeCrore.toFixed(2)}</td>
                    <td>−{perUnit(shown.tippingIncomeCrore, data)}</td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td>{shown.revenueRequiredCrore.toFixed(2)}</td>
                  <td>{shown.costRupeesPerKwh.toFixed(2)}</td>
                </tr>
              </tfoot>
            </table>
          </section>

          <section className="behind">
            <h2>Behind the price</h2>
            <dl className="facts">
              <Fact
                term="Waste burned a year"
                value={`${num(sent.dailyWasteTonnes * sent.operatingDaysPerYear)} t`}
              />
              <Fact
                term="Loan interest rate"
                value={`${num(sent.averageSbiMclrPercent + 2, 2)}%`}
              />
              <Fact
                term="Discount rate"
                value={`${num(data.discountRatePercent, 2)}%`}
              />
              <Fact
                term={`Loan left after year ${shown.year}`}
                value={crore(shown.loanOutstandingCrore)}
              />
            </dl>
            <details>
              <summary>All 20 years as a table</summary>
              <div className="table-scroll">
                <table className="plain">
                  <thead>
                    <tr>
                      <th>Year</th>
                      {costParts.map(({ label }) => (
                        <th key={label}>{label}, ₹ cr</th>
                      ))}
                      <th>₹ per kWh</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.years.map((entry) => (
                      <tr key={entry.year}>
                        <td>{entry.year}</td>
                        {costParts.map(({ label, value }) => (
                          <td key={label}>{value(entry).toFixed(2)}</td>
                        ))}
                        <td>{entry.costRupeesPerKwh.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </section>
        </>
      )}
    </Workspace>
  );
}

const perUnit = (croreValue, data) =>
  ((croreValue * 1e4) / data.netGenerationMwhPerYear).toFixed(2);

function Fact({ term, value }) {
  return (
    <div>
      <dt>{term}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function exportYears(years) {
  const keys = Object.keys(years[0]);
  downloadCsv("wattcycle-lifetime-cost.csv", [
    keys,
    ...years.map((entry) => keys.map((key) => +entry[key].toFixed(4))),
  ]);
}
