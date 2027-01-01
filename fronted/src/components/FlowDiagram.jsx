import { mwh, num } from "../format.js";
import useWidth from "../useWidth.js";

const bar = 10;
const headHeight = 54;

/** Stacks items in a column, leaving each at least `minimum` px for its label. */
function stack(items, minimum, gap) {
  let y = 0;
  const placed = items.map((item) => {
    const slot = Math.max(item.size, minimum);
    const result = { ...item, slot, middle: y + slot / 2 };
    y += slot + gap;
    return result;
  });
  return { placed, height: Math.max(0, y - gap) };
}

function ribbon(x1, top1, x2, top2, size) {
  const middle = (x1 + x2) / 2;
  return (
    `M${x1},${top1} C${middle},${top1} ${middle},${top2} ${x2},${top2} V${top2 + size} ` +
    `C${middle},${top2 + size} ${middle},${top1 + size} ${x1},${top1 + size} Z`
  );
}

let ruler;
/** Shortens a name only when it is really wider than the space it has. */
function fit(name, space) {
  ruler ??= document.createElement("canvas").getContext("2d");
  ruler.font = '600 14.5px "DM Sans Variable", "Segoe UI", sans-serif';
  if (ruler.measureText(name).width <= space) return name;
  let text = name;
  while (text && ruler.measureText(`${text}…`).width > space)
    text = text.slice(0, -1);
  return `${text.trimEnd()}…`;
}

/** One line where there is room, otherwise up to two. */
function nameLines(name, space, twoLines) {
  const whole = fit(name, space);
  if (!twoLines || whole === name) return [whole];
  const words = name.split(" ");
  let count = words.length - 1;
  while (count > 1 && fit(words.slice(0, count).join(" "), space).endsWith("…"))
    count -= 1;
  if (count < 1) return [whole];
  return [
    fit(words.slice(0, count).join(" "), space),
    fit(words.slice(count).join(" "), space),
  ];
}

/** A name with its amount underneath, centred on y. */
function Label({ x, y, name, space, twoLines, detail, short }) {
  const lines = nameLines(name, space, twoLines);
  const top = y + 5 - (lines.length * 18) / 2;
  return (
    <>
      <text className="flow-name">
        <title>{name}</title>
        {lines.map((line, index) => (
          <tspan key={index} x={x} y={top + index * 18}>
            {line}
          </tspan>
        ))}
      </text>
      <text
        className={short ? "flow-small flow-short" : "flow-small"}
        x={x}
        y={top + lines.length * 18}
      >
        {detail}
      </text>
    </>
  );
}

export default function FlowDiagram({ data, wasteSupply }) {
  const [ref, width] = useWidth(700);
  const { portfolio, dispatch, grossMwhPerDay, ownUseMwhPerDay } = data;
  const plants = portfolio.selectedPlants;

  // Phones drop the waste column; each plant still says how much it burns.
  const compact = width < 540;
  const roomy = width > 860;
  const area = compact ? 190 : 220;
  const block = compact ? 132 : 188;
  const sinkText = compact ? 126 : 164;
  const x = {
    plant: compact ? 0 : Math.max(100, width * (roomy ? 0.24 : 0.17)),
    grid: width * (compact ? 0.5 : roomy ? 0.66 : 0.62),
    sink: width - sinkText - bar,
  };
  const wasteScale = area / Math.max(wasteSupply, 1);
  const powerScale = area / grossMwhPerDay;
  const unused = wasteSupply - portfolio.dailyWasteTonnes;

  const plantItems = plants.map((plant) => {
    const power =
      (plant.capacityMw * 8766 * plant.capacityUtilizationPercent) / 100 / 365;
    const wasteSize = plant.dailyWasteTonnes * wasteScale;
    const powerSize = power * powerScale;
    return {
      ...plant,
      power,
      wasteSize,
      powerSize,
      size: compact ? powerSize : Math.max(wasteSize, powerSize),
    };
  });
  if (unused > 0.5 && !compact) {
    const wasteSize = unused * wasteScale;
    plantItems.push({
      id: "unused",
      unused: true,
      wasteSize,
      powerSize: 0,
      size: wasteSize,
    });
  }

  const sinkItems = [
    ...dispatch.orderedLoads.map((load) => ({
      id: load.id,
      name: load.name,
      value: load.allocatedMwhPerDay,
      need: load.demandMwhPerDay,
    })),
    {
      id: "surplus",
      name: "Street lamps",
      value: dispatch.remainingEnergyMwhPerDay,
    },
    { id: "own", name: "Plants' own use", value: ownUseMwhPerDay, own: true },
  ].map((sink) => ({ ...sink, size: sink.value * powerScale }));

  const plantColumn = stack(plantItems, compact ? 68 : 50, 12);
  const sinkColumn = stack(sinkItems, compact ? 54 : 38, 8);
  const body = Math.max(area, plantColumn.height, sinkColumn.height);
  const top = (columnHeight) => headHeight + (body - columnHeight) / 2;
  const barTop = top(area);

  let wasteCursor = barTop;
  let powerCursor = barTop;
  const sources = plantColumn.placed.map((item) => {
    const centre = top(plantColumn.height) + item.middle;
    const placed = {
      ...item,
      centre,
      wasteFrom: wasteCursor,
      powerTo: powerCursor,
    };
    wasteCursor += item.wasteSize;
    powerCursor += item.powerSize;
    return placed;
  });
  let gridCursor = barTop;
  const sinks = sinkColumn.placed.map((item) => {
    const centre = top(sinkColumn.height) + item.middle;
    const placed = { ...item, centre, from: gridCursor };
    gridCursor += item.size;
    return placed;
  });

  const summary =
    `${num(portfolio.dailyWasteTonnes)} tonnes of waste a day feeds ` +
    `${plants.map((plant) => plant.name).join(", ")}, making ${mwh(grossMwhPerDay)} a day. ` +
    sinks.map((sink) => `${sink.name}: ${mwh(sink.value)}`).join(". ");

  return (
    <div className="flow" ref={ref}>
      <svg
        width={width}
        height={headHeight + body + 4}
        role="img"
        aria-label={summary}
      >
        <defs>
          <linearGradient
            id="to-power"
            gradientUnits="userSpaceOnUse"
            x1={x.plant + block}
            x2={x.grid}
          >
            <stop offset="0" className="stop-waste" />
            <stop offset="0.75" className="stop-power" />
          </linearGradient>
          <linearGradient
            id="to-nothing"
            gradientUnits="userSpaceOnUse"
            x1={bar}
            x2={x.plant}
          >
            <stop offset="0" className="stop-waste" stopOpacity="0.55" />
            <stop offset="1" className="stop-waste" stopOpacity="0.08" />
          </linearGradient>
        </defs>

        {!compact && (
          <ColumnHead x={0} title="Waste" value={`${num(wasteSupply)} t/day`} />
        )}
        <ColumnHead
          x={x.plant}
          title="Plants"
          value={`${plants.length} running`}
        />
        <ColumnHead
          x={x.grid}
          title="Power"
          value={`${num(grossMwhPerDay)} MWh/day`}
        />

        {!compact && (
          <>
            {sources.map((item) => (
              <path
                key={item.id}
                className={item.unused ? "ribbon-unused" : "ribbon-waste"}
                d={ribbon(
                  bar,
                  item.wasteFrom,
                  x.plant,
                  item.centre - item.wasteSize / 2,
                  item.wasteSize,
                )}
              />
            ))}
            <rect
              className="bar-waste"
              y={barTop}
              width={bar}
              height={area}
              rx="2"
            />
          </>
        )}

        {sources.map((item) =>
          item.unused ? (
            <text
              key={item.id}
              className="flow-small"
              x={x.plant + 14}
              y={item.centre}
              dy="0.35em"
            >
              {num(unused)} t/day not needed
            </text>
          ) : (
            <g key={item.id}>
              <path
                fill="url(#to-power)"
                d={ribbon(
                  x.plant + block - 4,
                  item.centre - item.powerSize / 2,
                  x.grid,
                  item.powerTo,
                  item.powerSize,
                )}
              />
              <rect
                className="plant-block"
                x={x.plant}
                y={item.centre - item.slot / 2}
                width={block}
                height={item.slot}
                rx="6"
              />
              <Label
                x={x.plant + 12}
                y={item.centre}
                name={item.name}
                space={block - 22}
                twoLines={compact}
                detail={
                  compact
                    ? `${num(item.dailyWasteTonnes)} t/day`
                    : `${num(item.dailyWasteTonnes)} t → ${num(item.power)} MWh`
                }
              />
            </g>
          ),
        )}

        {sinks.map((sink) => {
          const short = sink.need > sink.value + 0.05;
          return (
            <g key={sink.id}>
              {sink.size > 0.3 && (
                <path
                  className={sink.own ? "ribbon-own" : "ribbon-power"}
                  d={ribbon(
                    x.grid + bar,
                    sink.from,
                    x.sink,
                    sink.centre - sink.size / 2,
                    sink.size,
                  )}
                />
              )}
              <rect
                className={sink.own ? "bar-own" : "bar-power"}
                x={x.sink}
                y={sink.centre - Math.max(sink.size, 3) / 2}
                width={bar}
                height={Math.max(sink.size, 3)}
                rx="2"
              />
              <Label
                x={x.sink + bar + 10}
                y={sink.centre}
                name={sink.name}
                space={sinkText - 12}
                twoLines={compact}
                short={short}
                detail={`${short ? `${num(sink.value, 1)} of ${num(sink.need, 1)}` : num(sink.value, 1)} MWh`}
              />
            </g>
          );
        })}
        <rect
          className="bar-grid"
          x={x.grid}
          y={barTop}
          width={bar}
          height={area}
          rx="2"
        />
      </svg>
    </div>
  );
}

function ColumnHead({ x, title, value }) {
  return (
    <text x={x}>
      <tspan className="flow-small" x={x} y="13">
        {title}
      </tspan>
      <tspan className="flow-head" x={x} y="33">
        {value}
      </tspan>
    </text>
  );
}
