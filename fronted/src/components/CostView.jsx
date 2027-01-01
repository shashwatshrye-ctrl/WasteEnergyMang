import { useState } from "react";
import { crore, downloadCsv, num, perKwh, toNumber } from "../format.js";
import { cercNorms, numbersOnly } from "../scenario.js";
import useLive from "../useLive.js";
import CostChart from "./CostChart.jsx";
import { BigField, NumberRow } from "./fields.jsx";
import GrantFinder from "./GrantFinder.jsx";
import { Headline, PageActions } from "./Page.jsx";

const mainFields = [
  ["plantCapacityMw", "Capacity", { unit: "MW", min: 0.1 }],
  [
    "capacityUtilizationPercent",
    "Utilization",
    { unit: "%", min: 0.1, max: 100 },
  ],
  [
    "capitalCostCrore",
    "Capital cost",
    { prefix: "₹", unit: "crore", min: 0.1 },
  ],
  ["grantCrore", "Grant", { prefix: "₹", unit: "crore" }],
];

const otherFields = [
  ["auxiliaryConsumptionPercent", "Power the plant uses", "%", { max: 99 }],
  ["dailyWasteTonnes", "Waste per working day", "t", { min: 0.1 }],
  [
    "operatingDaysPerYear",
    "Working days a year",
    "days",
    { min: 1, max: 366, step: 1 },
  ],
  ["tippingFeeRupeesPerTonne", "Tipping fee earned", "₹/t", {}],
  ["debtSharePercent", "Share borrowed", "%", { max: 100 }],
  ["averageSbiMclrPercent", "SBI MCLR, 6-month average", "%", { max: 100 }],
  ["matRatePercent", "MAT rate", "%", { max: 99 }],
  ["omPercentOfCapital", "O&M, share of capital", "%", { max: 100 }],
  ["omEscalationPercent", "O&M rise each year", "%", { max: 50 }],
];

const costParts = [
  ["Operation and maintenance", (year) => year.omCrore],
  ["Return on equity", (year) => year.returnOnEquityCrore],
  ["Depreciation", (year) => year.depreciationCrore],
  [
    "Interest",
    (year) => year.loanInterestCrore + year.workingCapitalInterestCrore,
  ],
];

export default function CostView({ project, onChange, actions }) {
  const { data, sent, error } = useLive("/api/lifetime", numbersOnly(project));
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
  const perUnit = (value) =>
    ((value * 1e4) / data.netGenerationMwhPerYear).toFixed(2);

  return (
    <div className="page">
      <Headline
        title={
          data
            ? `Each unit has to sell for ${perKwh(data.levelisedCostRupeesPerKwh)}`
            : error
              ? "The price could not be worked out"
              : "Working out the price"
        }
        error={error}
        stale={Boolean(data)}
      >
        {data && (
          <p>
            At that price, {num(data.netGenerationMwhPerYear / 1000, 1)} GWh a
            year covers every cost and the allowed return over 20 years.
          </p>
        )}
      </Headline>

      <div className="big-fields four">
        {mainFields.map(([key, label, options]) => (
          <BigField
            key={key}
            label={label}
            {...options}
            value={project[key]}
            onChange={(value) => onChange({ [key]: value })}
          />
        ))}
      </div>

      {data && !error && <GrantFinder project={project} onChange={onChange} />}

      {data && (
        <div className="columns chart-and-bill">
          <section>
            <h2>
              Cost by year <small>dashed line: the 20-year price</small>
            </h2>
            <CostChart
              data={data}
              year={hoverYear ?? year}
              onHover={setHoverYear}
              onSelect={setYear}
            />
          </section>
          <section>
            <h2>
              Year {shown.year} <small>₹ per kWh</small>
            </h2>
            <dl className="bill">
              {costParts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{perUnit(value(shown))}</dd>
                </div>
              ))}
              {shown.tippingIncomeCrore > 0 && (
                <div>
                  <dt>Tipping fees</dt>
                  <dd>−{perUnit(shown.tippingIncomeCrore)}</dd>
                </div>
              )}
              <div className="total">
                <dt>Total</dt>
                <dd>{shown.costRupeesPerKwh.toFixed(2)}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}

      <details>
        <summary>Assumptions</summary>
        <p className="hint">
          <button type="button" className="link" onClick={applyNorms}>
            Use CERC norms
          </button>{" "}
          for a refuse-derived fuel plant: ₹22 crore per MW, 80% utilization,
          O&amp;M at 8.5% of capital.
        </p>
        <div className="assumptions">
          {otherFields.map(([key, label, unit, limits]) => (
            <NumberRow
              key={key}
              label={label}
              unit={unit}
              {...limits}
              value={project[key]}
              onChange={(value) => onChange({ [key]: value })}
            />
          ))}
        </div>
        {data && (
          <p className="hint">
            These give a loan rate of {num(sent.averageSbiMclrPercent + 2, 2)}%
            and a discount rate of {num(data.discountRatePercent, 2)}%.
          </p>
        )}
      </details>

      {data && (
        <details>
          <summary>All 20 years</summary>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Year</th>
                  {costParts.map(([label]) => (
                    <th key={label}>{label}</th>
                  ))}
                  <th>Loan left</th>
                  <th>₹ per kWh</th>
                </tr>
              </thead>
              <tbody>
                {data.years.map((entry) => (
                  <tr key={entry.year}>
                    <td>{entry.year}</td>
                    {costParts.map(([label, value]) => (
                      <td key={label}>₹{value(entry).toFixed(2)} cr</td>
                    ))}
                    <td>{crore(entry.loanOutstandingCrore)}</td>
                    <td>{entry.costRupeesPerKwh.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      <PageActions
        actions={actions}
        onDownload={data && (() => exportYears(data.years))}
      />
    </div>
  );
}

function exportYears(years) {
  const keys = Object.keys(years[0]);
  downloadCsv("wattcycle-price.csv", [
    keys,
    ...years.map((entry) => keys.map((key) => +entry[key].toFixed(4))),
  ]);
}
