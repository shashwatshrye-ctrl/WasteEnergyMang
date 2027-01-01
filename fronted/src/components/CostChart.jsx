import { perKwh, ticks } from "../format.js";
import useWidth from "../useWidth.js";

/** Bottom to top. The order keeps neighbouring colours easy to tell apart. */
export const costParts = [
  {
    label: "Interest",
    value: (year) => year.loanInterestCrore + year.workingCapitalInterestCrore,
  },
  { label: "Depreciation", value: (year) => year.depreciationCrore },
  { label: "Return on equity", value: (year) => year.returnOnEquityCrore },
  { label: "Operation and maintenance", value: (year) => year.omCrore },
];

const height = 300;
const pad = { top: 26, right: 8, bottom: 42, left: 34 };
const gap = 2;

export default function CostChart({ data, year, onHover, onSelect }) {
  const [ref, width] = useWidth(700);
  const toUnit = 1e4 / data.netGenerationMwhPerYear;
  const stacks = data.years.map((entry) =>
    costParts.map((part) => part.value(entry) * toUnit),
  );
  const highest = Math.max(
    ...stacks.map((parts) => parts.reduce((a, b) => a + b, 0)),
  );
  const yTicks = ticks(highest);
  const plotHeight = height - pad.top - pad.bottom;
  const y = (value) =>
    height - pad.bottom - (value / yTicks.at(-1)) * plotHeight;
  const slot = (width - pad.left - pad.right) / stacks.length;
  const barWidth = Math.min(24, slot * 0.68);
  const levelised = data.levelisedCostRupeesPerKwh;
  const hasTipping = data.years[0].tippingIncomeCrore > 0;
  const centre = (index) => pad.left + slot * (index + 0.5);

  return (
    <div className="plot" ref={ref}>
      <svg
        width={width}
        height={height}
        role="slider"
        tabIndex={0}
        aria-label="Cost per kWh by year"
        aria-valuemin={1}
        aria-valuemax={stacks.length}
        aria-valuenow={year}
        aria-valuetext={`Year ${year}: ${perKwh(data.years[year - 1].costRupeesPerKwh)} per kWh`}
        onPointerLeave={() => onHover(null)}
        onKeyDown={(event) => {
          const move = {
            ArrowRight: 1,
            ArrowUp: 1,
            ArrowLeft: -1,
            ArrowDown: -1,
          }[event.key];
          if (!move) return;
          event.preventDefault();
          onSelect(Math.min(stacks.length, Math.max(1, year + move)));
        }}
      >
        {yTicks.map((tick) => (
          <g key={tick}>
            <line
              className="grid"
              x1={pad.left}
              x2={width - pad.right}
              y1={y(tick)}
              y2={y(tick)}
            />
            <text
              className="tick"
              x={pad.left - 8}
              y={y(tick)}
              dy="0.35em"
              textAnchor="end"
            >
              {tick}
            </text>
          </g>
        ))}
        {stacks.map((parts, index) => {
          let base = 0;
          const active = index + 1 === year;
          return (
            <g
              key={index}
              className={active ? "column active" : "column"}
              onPointerEnter={() => onHover(index + 1)}
              onClick={() => onSelect(index + 1)}
            >
              <rect
                className="column-hit"
                x={centre(index) - slot / 2}
                y={pad.top}
                width={slot}
                height={height - pad.top}
              />
              {parts.map((value, part) => {
                const top = y(base + value);
                const bottom = y(base) - (part ? gap : 0);
                base += value;
                return bottom - top > 0.4 ? (
                  <rect
                    key={part}
                    className={`part-${part}`}
                    x={centre(index) - barWidth / 2}
                    y={top}
                    width={barWidth}
                    height={bottom - top}
                  />
                ) : null;
              })}
              {hasTipping && (
                <line
                  className="after-tipping"
                  x1={centre(index) - slot / 2 + 1}
                  x2={centre(index) + slot / 2 - 1}
                  y1={y(Math.max(0, data.years[index].costRupeesPerKwh))}
                  y2={y(Math.max(0, data.years[index].costRupeesPerKwh))}
                />
              )}
              {(slot > 20 || index === 0 || (index + 1) % 5 === 0) && (
                <text
                  className={active ? "tick tick-active" : "tick"}
                  x={centre(index)}
                  y={height - pad.bottom + 17}
                  textAnchor="middle"
                >
                  {index + 1}
                </text>
              )}
            </g>
          );
        })}
        <text
          className="tick"
          x={(width + pad.left) / 2}
          y={height - 6}
          textAnchor="middle"
        >
          Year of operation
        </text>
        {levelised > 0 && (
          <>
            <line
              className="reference"
              x1={pad.left}
              x2={width - pad.right}
              y1={y(levelised)}
              y2={y(levelised)}
            />
            <text
              className="reference-label halo"
              x={pad.left + 4}
              y={Math.max(14, y(highest) - 12)}
            >
              Dashed line: 20-year price, {perKwh(levelised)}
              {hasTipping ? ". Short marks: cost after tipping fees" : ""}
            </text>
          </>
        )}
      </svg>
    </div>
  );
}
