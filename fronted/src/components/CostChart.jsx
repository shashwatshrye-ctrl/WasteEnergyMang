import { perKwh, ticks } from "../format.js";
import useWidth from "../useWidth.js";

const height = 280;
const pad = { top: 34, right: 0, bottom: 30, left: 30 };

/** Cost of a unit in each year, with the 20-year price as a dashed line. */
export default function CostChart({ data, year, onHover, onSelect }) {
  const [ref, width] = useWidth(600);
  const costs = data.years.map((entry) => Math.max(0, entry.costRupeesPerKwh));
  const levelised = data.levelisedCostRupeesPerKwh;
  const yTicks = ticks(Math.max(...costs, levelised, 1), 3);
  const plotHeight = height - pad.top - pad.bottom;
  const y = (value) =>
    height - pad.bottom - (value / yTicks.at(-1)) * plotHeight;
  const slot = (width - pad.left - pad.right) / costs.length;
  const barWidth = Math.min(24, slot * 0.7);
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
        aria-valuemax={costs.length}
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
          onSelect(Math.min(costs.length, Math.max(1, year + move)));
        }}
      >
        <text className="tick" y="12">
          ₹ per kWh
        </text>
        {yTicks.map((tick) => (
          <g key={tick}>
            <line
              className="grid"
              x1={pad.left}
              x2={width}
              y1={y(tick)}
              y2={y(tick)}
            />
            <text className="tick" y={y(tick)} dy="0.35em">
              {tick}
            </text>
          </g>
        ))}
        {costs.map((cost, index) => {
          const active = index + 1 === year;
          return (
            <g
              key={index}
              className={active ? "year active" : "year"}
              onPointerEnter={() => onHover(index + 1)}
              onClick={() => onSelect(index + 1)}
            >
              <rect
                className="hit"
                x={centre(index) - slot / 2}
                y={pad.top}
                width={slot}
                height={height - pad.top}
              />
              <rect
                className="year-bar"
                x={centre(index) - barWidth / 2}
                y={y(cost)}
                width={barWidth}
                height={y(0) - y(cost)}
              />
              {(active || index === 0 || (index + 1) % 5 === 0) && (
                <text
                  className="tick"
                  x={centre(index)}
                  y={height - 6}
                  textAnchor="middle"
                >
                  {index + 1}
                </text>
              )}
            </g>
          );
        })}
        {levelised > 0 && (
          <line
            className="reference"
            x1={pad.left}
            x2={width}
            y1={y(levelised)}
            y2={y(levelised)}
          />
        )}
      </svg>
    </div>
  );
}
