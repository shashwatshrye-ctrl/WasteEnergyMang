import { useState } from "react";
import { crore, downloadCsv, num, perKwh, toNumber } from "../format.js";
import { cercNorms, numbersOnly } from "../scenario.js";
import useLive from "../useLive.js";
import CostChart, { costParts } from "./CostChart.jsx";
import NumberField from "./NumberField.jsx";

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
      ["dailyWasteTonnes", "Waste per working day", "tonnes", { min: 0.1 }],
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
      ["capitalCostCrore", "Capital cost", "₹ crore", { min: 0.1 }],
      ["grantCrore", "Grant or subsidy", "₹ crore", {}],
      ["debtSharePercent", "Share borrowed", "%", { max: 100 }],
      [
        "averageSbiMclrPercent",
        "SBI MCLR, six-month average",
        "%",
        { max: 100 },
      ],
      ["matRatePercent", "MAT rate", "%", { max: 99 }],
    ],
  },
  {
    title: "Running it",
    fields: [
      ["omPercentOfCapital", "O&M in year 1", "% of capital", { max: 100 }],
      ["omEscalationPercent", "O&M rise a year", "%", { max: 50 }],
      ["tippingFeeRupeesPerTonne", "Tipping fee earned", "₹ a tonne", {}],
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

  const capacity = toNumber(project.plantCapacityMw);
  const applyNorms = () => {
    const { capitalCostPerMw, ...norms } = cercNorms;
    onChange({
      ...norms,
      ...(capacity > 0 && {
        capitalCostCrore: +(capacity * capitalCostPerMw).toFixed(1),
      }),
    });
  };

  const shownYear = data?.years[(hoverYear ?? year) - 1];
  const first = data?.years[0];
  const last = data?.years.at(-1);
  const cheapest = data?.years.reduce((a, b) =>
    b.costRupeesPerKwh < a.costRupeesPerKwh ? b : a,
  );

  return (
    <div className="cost-layout">
      <form
        className="card cost-form"
        onSubmit={(event) => event.preventDefault()}
      >
        <div className="card-head">
          <h2>Assumptions</h2>
          <button type="button" onClick={applyNorms}>
            Use CERC norms
          </button>
        </div>
        <p className="card-note">
          Norms are for refuse-derived fuel plants: ₹22 crore per MW, 80%
          utilization, O&amp;M at 8.5% of capital.
        </p>
        {groups.map((group) => (
          <fieldset key={group.title}>
            <legend>{group.title}</legend>
            {group.fields.map(([key, label, unit, limits]) => (
              <NumberField
                key={key}
                label={label}
                unit={unit}
                {...limits}
                value={project[key]}
                onChange={(value) => onChange({ [key]: value })}
              />
            ))}
          </fieldset>
        ))}
      </form>

      <div className={pending && data ? "results updating" : "results"}>
        <section className="verdict" aria-live="polite">
          {data ? (
            <>
              <h1>
                <em>{perKwh(data.levelisedCostRupeesPerKwh)}</em> per kWh over
                20 years
              </h1>
              <p>
                That is the price that covers every cost and the allowed return.
                It starts at {perKwh(first.costRupeesPerKwh)}
                {cheapest.year > 1 &&
                  cheapest.year < 20 &&
                  `, is lowest in year ${cheapest.year} at ${perKwh(cheapest.costRupeesPerKwh)}`}{" "}
                and ends at {perKwh(last.costRupeesPerKwh)}.
              </p>
            </>
          ) : (
            <h1>
              {error
                ? "The cost could not be worked out"
                : "Working out the cost"}
            </h1>
          )}
          {error && (
            <p className="problem" role="alert">
              {error}
              {data && " Showing the last result that worked."}
            </p>
          )}
        </section>

        {data && (
          <section className="card">
            <div className="card-head">
              <h2>What each unit has to pay for</h2>
              <button
                type="button"
                className="quiet"
                onClick={() => exportYears(data.years)}
              >
                Export CSV
              </button>
            </div>
            <p className="card-note">
              ₹ per kWh sold. Pick a year to see its bill.
            </p>
            <CostChart
              data={data}
              year={hoverYear ?? year}
              onHover={setHoverYear}
              onSelect={setYear}
            />
            <table className="plain breakdown">
              <caption>Year {shownYear.year}</caption>
              <thead>
                <tr>
                  <th>Cost</th>
                  <th>₹ crore</th>
                  <th>₹ per kWh</th>
                </tr>
              </thead>
              <tbody>
                {costParts.toReversed().map(([key, label], i) => (
                  <tr key={key}>
                    <td>
                      <i
                        className={`swatch part-${costParts.length - 1 - i}`}
                      />
                      {label}
                    </td>
                    <td>{num(shownYear[key], 2)}</td>
                    <td>{perUnit(shownYear[key], data)}</td>
                  </tr>
                ))}
                {shownYear.tippingIncomeCrore > 0 && (
                  <tr>
                    <td>Less tipping fees</td>
                    <td>−{num(shownYear.tippingIncomeCrore, 2)}</td>
                    <td>−{perUnit(shownYear.tippingIncomeCrore, data)}</td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr>
                  <td>To recover from sales</td>
                  <td>{num(shownYear.revenueRequiredCrore, 2)}</td>
                  <td>{shownYear.costRupeesPerKwh.toFixed(2)}</td>
                </tr>
              </tfoot>
            </table>
          </section>
        )}

        {data && (
          <section className="card">
            <h2>Behind the price</h2>
            <dl className="facts">
              <Fact
                term="Power sold a year"
                value={`${num(data.netGenerationMwhPerYear)} MWh`}
              />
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
                term="Capital after grants"
                value={crore(sent.capitalCostCrore - sent.grantCrore)}
              />
              <Fact
                term={`Loan left after year ${shownYear.year}`}
                value={crore(shownYear.loanOutstandingCrore)}
              />
            </dl>
            <details>
              <summary>See all 20 years as a table</summary>
              <div className="table-scroll">
                <table className="plain">
                  <thead>
                    <tr>
                      <th>Year</th>
                      {costParts.map(([key, label]) => (
                        <th key={key}>{label}</th>
                      ))}
                      <th>₹ per kWh</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.years.map((entry) => (
                      <tr key={entry.year}>
                        <td>{entry.year}</td>
                        {costParts.map(([key]) => (
                          <td key={key}>{num(entry[key], 2)}</td>
                        ))}
                        <td>{entry.costRupeesPerKwh.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </section>
        )}
      </div>
    </div>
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
