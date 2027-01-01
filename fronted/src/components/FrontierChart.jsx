import { useState } from "react";
import { crore, gwh, num, ticks } from "../format.js";
import useWidth from "../useWidth.js";

const axes = {
  capital: {
    tab: "Budget",
    frontier: "capitalFrontier",
    field: "capitalBudgetCrore",
    label: (value) => crore(value),
    title: "Capital budget, ₹ crore",
    column: "Budget",
  },
  waste: {
    tab: "Waste",
    frontier: "wasteFrontier",
    field: "availableWasteTonnesPerDay",
    label: (value) => `${num(value)} t/day`,
    title: "Waste supply, tonnes a day",
    column: "Waste supply",
  },
};

const height = 290;
const pad = { top: 26, right: 14, bottom: 46, left: 42 };

/** Best output at every limit. The optimizer's table answers all of them at once. */
export default function FrontierChart({
  portfolio,
  body,
  axis,
  onAxis,
  update,
}) {
  const [ref, width] = useWidth(440);
  const [hover, setHover] = useState(null);
  const config = axes[axis];
  const points = portfolio[config.frontier];
  const current = body[config.field];
  const last = points.at(-1);
  const xTicks = ticks(Math.max(last.limit, 1) * 1.04, width < 380 ? 3 : 5);
  const yTicks = ticks(Math.max(last.annualGenerationMwh / 1000, 1));
  const xMax = xTicks.at(-1);
  const yMax = yTicks.at(-1);
  const x = (value) =>
    pad.left + (Math.min(value, xMax) / xMax) * (width - pad.left - pad.right);
  const y = (mwhValue) =>
    height -
    pad.bottom -
    (mwhValue / 1000 / yMax) * (height - pad.top - pad.bottom);

  const stepAt = (limit) =>
    points.findLast((point) => point.limit <= limit + 1e-9) ?? points[0];
  const steps =
    points
      .map(
        (point, i) =>
          `${i ? `H${x(point.limit)}V` : `M${x(0)},`}${y(point.annualGenerationMwh)}`,
      )
      .join("") + `H${x(xMax)}`;
  const choose = (point) => update({ [config.field]: point.limit });
  const shown = hover === null ? null : points[hover];
  const here = stepAt(current);

  function onMove(event) {
    const box = event.currentTarget.getBoundingClientRect();
    const value =
      ((event.clientX - box.left - pad.left) / (width - pad.left - pad.right)) *
      xMax;
    setHover(points.indexOf(stepAt(Math.max(0, value))));
  }

  return (
    <section className="card frontier">
      <div className="card-head">
        <h2>What a bigger limit buys</h2>
        <div className="segmented" role="group" aria-label="Limit to explore">
          {Object.entries(axes).map(([key, { tab }]) => (
            <button
              key={key}
              type="button"
              aria-pressed={axis === key}
              onClick={() => {
                setHover(null);
                onAxis(key);
              }}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>
      <p className="card-note">
        Each step is a different best mix, in GWh a year. Click one to use it.
      </p>
      <div className="plot" ref={ref}>
        <svg
          width={width}
          height={height}
          role="slider"
          tabIndex={0}
          aria-label={`${config.title}: step through the best mixes`}
          aria-valuemin={0}
          aria-valuemax={points.length - 1}
          aria-valuenow={hover ?? points.indexOf(here)}
          aria-valuetext={`${config.label((shown ?? here).limit)}: ${gwh((shown ?? here).annualGenerationMwh)}`}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          onClick={() => shown && choose(shown)}
          onBlur={() => setHover(null)}
          onKeyDown={(event) => {
            const move = {
              ArrowRight: 1,
              ArrowUp: 1,
              ArrowLeft: -1,
              ArrowDown: -1,
            }[event.key];
            if (move) {
              event.preventDefault();
              const from = hover ?? points.indexOf(here);
              setHover(Math.min(points.length - 1, Math.max(0, from + move)));
            } else if (event.key === "Enter" && shown) {
              choose(shown);
            }
          }}
        >
          {yTicks.map((tick) => (
            <g key={tick}>
              <line
                className="grid"
                x1={pad.left}
                x2={width - pad.right}
                y1={y(tick * 1000)}
                y2={y(tick * 1000)}
              />
              <text
                className="tick"
                x={pad.left - 8}
                y={y(tick * 1000)}
                dy="0.35em"
                textAnchor="end"
              >
                {num(tick, 1)}
              </text>
            </g>
          ))}
          {xTicks.map((tick) => (
            <text
              key={tick}
              className="tick"
              x={x(tick)}
              y={height - pad.bottom + 18}
              textAnchor="middle"
            >
              {num(tick)}
            </text>
          ))}
          <text
            className="tick"
            x={(width + pad.left) / 2}
            y={height - 8}
            textAnchor="middle"
          >
            {config.title}
          </text>
          <path className="step-area" d={`${steps}V${y(0)}H${x(0)}Z`} />
          <path className="step-line" d={steps} />
          <line
            className="reference"
            x1={x(current)}
            x2={x(current)}
            y1={pad.top}
            y2={height - pad.bottom}
          />
          <text
            className="reference-label"
            x={x(current) + (x(current) > width * 0.6 ? -7 : 7)}
            y={pad.top - 10}
            textAnchor={x(current) > width * 0.6 ? "end" : "start"}
          >
            Now: {config.label(current)}
            {current > xMax ? ", past the last step" : ""}
          </text>
          <circle
            className="step-dot"
            cx={x(current)}
            cy={y(here.annualGenerationMwh)}
            r="5"
          />
          {shown && (
            <circle
              className="step-dot step-hover"
              cx={x(shown.limit)}
              cy={y(shown.annualGenerationMwh)}
              r="6"
            />
          )}
        </svg>
        {shown && (
          <div
            className="tip"
            style={{
              left: Math.min(Math.max(x(shown.limit), 76), width - 76),
              top: y(shown.annualGenerationMwh) - 12,
            }}
          >
            <strong>{gwh(shown.annualGenerationMwh)}</strong>
            from {config.label(shown.limit)}
          </div>
        )}
      </div>
      <details>
        <summary>See every step as a table</summary>
        <div className="table-scroll">
          <table className="plain">
            <thead>
              <tr>
                <th>{config.column} from</th>
                <th>Best output a year</th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr
                  key={point.limit}
                  className={point === here ? "here" : undefined}
                >
                  <td>{config.label(point.limit)}</td>
                  <td>{gwh(point.annualGenerationMwh)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
