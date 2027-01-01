import { useId, useState } from "react";
import { gwh, num, ticks } from "../format.js";
import useWidth from "../useWidth.js";

const height = 280;
const pad = { top: 34, right: 16, bottom: 30, left: 36 };

/**
 * The best output at every limit, from the optimizer's own table. Dragging
 * moves the limit to the cheapest point of each step.
 */
export default function FrontierChart({
  points,
  current,
  label,
  name,
  onPick,
}) {
  const [ref, width] = useWidth(700);
  const [hover, setHover] = useState(null);
  const clip = useId();
  const last = points.at(-1);
  const xTicks = ticks(Math.max(last.limit, 1) * 1.04, width < 480 ? 3 : 6);
  const yTicks = ticks(Math.max(last.annualGenerationMwh / 1000, 1), 3);
  const xMax = xTicks.at(-1);
  const plotWidth = width - pad.left - pad.right;
  const plotHeight = height - pad.top - pad.bottom;
  const x = (value) => pad.left + (Math.min(value, xMax) / xMax) * plotWidth;
  const y = (mwh) =>
    height - pad.bottom - (mwh / 1000 / yTicks.at(-1)) * plotHeight;

  const stepAt = (limit) =>
    points.findLast((point) => point.limit <= limit + 1e-9) ?? points[0];
  const here = stepAt(current);
  const steps =
    points
      .map(
        (point, i) =>
          `${i ? `H${x(point.limit)}V` : `M${x(0)},`}${y(point.annualGenerationMwh)}`,
      )
      .join("") + `H${x(xMax)}`;

  const pointUnder = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const value = ((event.clientX - box.left - pad.left) / plotWidth) * xMax;
    return stepAt(Math.max(0, value));
  };
  const shown =
    hover && points.includes(hover) && hover !== here ? hover : null;
  // Earlier steps are lower, so the label is clear of the line on that side.
  const labelEnd = x(current) > pad.left + 80;

  return (
    <div className="plot" ref={ref}>
      <svg
        width={width}
        height={height}
        role="slider"
        tabIndex={0}
        aria-label={`${name}, by best mix of plants`}
        aria-valuemin={0}
        aria-valuemax={points.length - 1}
        aria-valuenow={points.indexOf(here)}
        aria-valuetext={`${label(current)}: ${gwh(here.annualGenerationMwh)} a year`}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          onPick(pointUnder(event).limit);
        }}
        onPointerMove={(event) => {
          const point = pointUnder(event);
          setHover(point);
          if (event.buttons === 1 && point.limit !== current)
            onPick(point.limit);
        }}
        onPointerLeave={() => setHover(null)}
        onKeyDown={(event) => {
          const move = {
            ArrowRight: 1,
            ArrowUp: 1,
            ArrowLeft: -1,
            ArrowDown: -1,
          }[event.key];
          if (!move) return;
          event.preventDefault();
          const next = points[points.indexOf(here) + move];
          if (next) onPick(next.limit);
        }}
      >
        <clipPath id={clip}>
          <rect width={x(current)} height={height} />
        </clipPath>
        <text className="tick" y="12">
          GWh a year
        </text>
        {yTicks.map((tick) => (
          <g key={tick}>
            <line
              className="grid"
              x1={pad.left}
              x2={width - pad.right}
              y1={y(tick * 1000)}
              y2={y(tick * 1000)}
            />
            <text className="tick" y={y(tick * 1000)} dy="0.35em">
              {num(tick, 1)}
            </text>
          </g>
        ))}
        {xTicks.map((tick, i) => (
          <text
            key={tick}
            className="tick"
            x={x(tick)}
            y={height - 6}
            textAnchor={i === xTicks.length - 1 ? "end" : "middle"}
          >
            {i === xTicks.length - 1 ? label(tick) : num(tick)}
          </text>
        ))}
        <path className="step-line" d={steps} />
        <path
          className="step-area"
          clipPath={`url(#${clip})`}
          d={`${steps}V${y(0)}H${x(0)}Z`}
        />
        {shown && (
          <>
            <line
              className="hover-line"
              x1={x(shown.limit)}
              x2={x(shown.limit)}
              y1={y(shown.annualGenerationMwh)}
              y2={y(0)}
            />
            <circle
              className="hover-dot"
              cx={x(shown.limit)}
              cy={y(shown.annualGenerationMwh)}
              r="4"
            />
          </>
        )}
        <circle
          className="handle"
          cx={x(current)}
          cy={y(here.annualGenerationMwh)}
          r="8"
        />
        {!shown && (
          <text
            className="handle-label"
            x={x(current) + (labelEnd ? 0 : -8)}
            y={y(here.annualGenerationMwh) - 18}
            textAnchor={labelEnd ? "end" : "start"}
          >
            {gwh(here.annualGenerationMwh)}
          </text>
        )}
      </svg>
      {shown && (
        <div
          className="tip"
          style={{
            left: Math.min(Math.max(x(shown.limit), 80), width - 80),
            top: y(shown.annualGenerationMwh) - 12,
          }}
        >
          {label(shown.limit)} makes {gwh(shown.annualGenerationMwh)}
        </div>
      )}
    </div>
  );
}
