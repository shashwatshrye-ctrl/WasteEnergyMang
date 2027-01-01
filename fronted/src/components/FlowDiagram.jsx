import { mwh, num } from "../format.js";
import useWidth from "../useWidth.js";

const bandArea = 210; // Height, in px, of all waste and of all electricity.
const nodeWidth = 9;

/** Stacks items in a column, leaving each at least `minimum` px for its label. */
function stack(items, minimum, gap) {
  let y = 0;
  const placed = items.map((item) => {
    const slot = Math.max(item.size, minimum);
    const result = { ...item, slot, top: y, middle: y + slot / 2 };
    y += slot + gap;
    return result;
  });
  return { placed, height: Math.max(0, y - gap) };
}

function band(x1, top1, x2, top2, size1, size2 = size1) {
  const middle = (x1 + x2) / 2;
  return [
    `M${x1},${top1}`,
    `C${middle},${top1} ${middle},${top2} ${x2},${top2}`,
    `V${top2 + size2}`,
    `C${middle},${top2 + size2} ${middle},${top1 + size1} ${x1},${top1 + size1}`,
    "Z",
  ].join(" ");
}

const line = (x1, y1, x2, y2) =>
  `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`;

export default function FlowDiagram({ data, wasteSupply }) {
  const [ref, available] = useWidth(1100);
  const { portfolio, dispatch, grossMwhPerDay, ownUseMwhPerDay } = data;
  const plants = portfolio.selectedPlants;

  if (plants.length === 0) {
    return (
      <p className="empty" ref={ref}>
        No plant fits, so there is no power to share out yet.
      </p>
    );
  }

  const width = Math.max(available, 720);
  const wide = width > 900;
  const wasteScale = bandArea / Math.max(wasteSupply, 1);
  const powerScale = bandArea / grossMwhPerDay;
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
      size: Math.max(wasteSize, powerSize),
    };
  });
  if (unused > 0.5) {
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
      kind: "load",
    })),
    {
      id: "surplus",
      name: "Left for street lamps",
      value: dispatch.remainingEnergyMwhPerDay,
      kind: "surplus",
    },
    {
      id: "own",
      name: "Used by the plants",
      value: ownUseMwhPerDay,
      kind: "own",
    },
  ].map((sink) => ({ ...sink, size: sink.value * powerScale }));

  const middleColumn = stack(plantItems, 38, 16);
  const sinkColumn = stack(sinkItems, 36, 10);
  const height = Math.max(bandArea, middleColumn.height, sinkColumn.height) + 8;
  const offset = (column) => (height - column) / 2;

  const x = {
    waste: wide ? 104 : 84,
    plant: width * (wide ? 0.34 : 0.33),
    grid: width * (wide ? 0.66 : 0.64),
    sink: width - (wide ? 210 : 168),
  };
  const barTop = offset(bandArea);
  const middleTop = offset(middleColumn.height);
  const sinkTop = offset(sinkColumn.height);

  let wasteCursor = barTop;
  let powerCursor = barTop;
  const sources = middleColumn.placed.map((item) => {
    const centre = middleTop + item.middle;
    const placed = {
      ...item,
      centre,
      wasteFrom: wasteCursor,
      wasteTo: centre - item.wasteSize / 2,
      powerFrom: centre - item.powerSize / 2,
      powerTo: powerCursor,
    };
    wasteCursor += item.wasteSize;
    powerCursor += item.powerSize;
    return placed;
  });

  let gridCursor = barTop;
  const sinks = sinkColumn.placed.map((item) => {
    const centre = sinkTop + item.middle;
    const placed = {
      ...item,
      centre,
      from: gridCursor,
      to: centre - item.size / 2,
    };
    gridCursor += item.size;
    return placed;
  });

  const summary = `${num(portfolio.dailyWasteTonnes)} tonnes of waste a day feeds ${plants
    .map((plant) => plant.name)
    .join(", ")}, making ${mwh(grossMwhPerDay)} a day. ${sinks
    .map((sink) => `${sink.name}: ${mwh(sink.value)}`)
    .join(". ")}.`;

  return (
    <div
      className="flow"
      ref={ref}
      tabIndex={width > available ? 0 : undefined}
    >
      <svg width={width} height={height} role="img" aria-label={summary}>
        {sources.map((item) => (
          <g key={item.id} className={item.unused ? "flow-unused" : undefined}>
            <path
              className="band band-waste"
              d={band(
                x.waste + nodeWidth,
                item.wasteFrom,
                x.plant,
                item.wasteTo,
                item.wasteSize,
              )}
            />
            {!item.unused && (
              <>
                <path
                  className="band band-power"
                  d={band(
                    x.plant + nodeWidth,
                    item.powerFrom,
                    x.grid,
                    item.powerTo,
                    item.powerSize,
                  )}
                />
                <path
                  className="pulse"
                  d={line(
                    x.plant + nodeWidth,
                    item.centre,
                    x.grid,
                    item.powerTo + item.powerSize / 2,
                  )}
                />
              </>
            )}
          </g>
        ))}
        {sinks.map(
          (sink) =>
            sink.size > 0.3 && (
              <g key={sink.id}>
                <path
                  className={`band band-${sink.kind}`}
                  d={band(
                    x.grid + nodeWidth,
                    sink.from,
                    x.sink,
                    sink.to,
                    sink.size,
                  )}
                />
                {sink.kind !== "own" && (
                  <path
                    className="pulse"
                    d={line(
                      x.grid + nodeWidth,
                      sink.from + sink.size / 2,
                      x.sink,
                      sink.centre,
                    )}
                  />
                )}
              </g>
            ),
        )}

        <rect
          className="node-waste"
          x={x.waste}
          y={barTop}
          width={nodeWidth}
          height={bandArea}
        />
        <FlowLabel
          x={x.waste - 10}
          y={height / 2}
          anchor="end"
          name="City waste"
          detail={`${num(wasteSupply)} t/day`}
        />

        {sources.map((item) =>
          item.unused ? (
            <g key={item.id}>
              <rect
                className="node-unused"
                x={x.plant}
                y={item.wasteTo}
                width={nodeWidth}
                height={Math.max(item.wasteSize, 2)}
              />
              <FlowLabel
                x={x.plant + 18}
                y={item.centre}
                name="No plant for it"
                detail={`${num(unused)} t/day`}
              />
            </g>
          ) : (
            <g key={item.id}>
              <rect
                className="node-plant"
                x={x.plant}
                y={item.centre - item.size / 2}
                width={nodeWidth}
                height={Math.max(item.size, 2)}
              />
              <FlowLabel
                x={x.plant + 18}
                y={item.centre}
                name={item.name}
                detail={`${num(item.dailyWasteTonnes)} t makes ${mwh(item.power)}`}
              />
            </g>
          ),
        )}

        <rect
          className="node-power"
          x={x.grid}
          y={barTop}
          width={nodeWidth}
          height={bandArea}
        />
        <text
          className="flow-name"
          x={x.grid + nodeWidth / 2}
          y={barTop - 10}
          textAnchor="middle"
        >
          {mwh(grossMwhPerDay)} a day
        </text>

        {sinks.map((sink) => (
          <g key={sink.id}>
            <rect
              className={`node-${sink.kind}`}
              x={x.sink}
              y={sink.centre - Math.max(sink.size, 2) / 2}
              width={nodeWidth}
              height={Math.max(sink.size, 2)}
            />
            <FlowLabel
              x={x.sink + 18}
              y={sink.centre}
              name={sink.name}
              detail={
                sink.need > sink.value + 0.05
                  ? `${num(sink.value, 1)} of ${mwh(sink.need)}`
                  : mwh(sink.value)
              }
              short={sink.need > sink.value + 0.05}
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

function FlowLabel({ x, y, name, detail, anchor = "start", short }) {
  const shown = name.length > 24 ? `${name.slice(0, 23)}…` : name;
  return (
    <text x={x} y={y} textAnchor={anchor}>
      <title>{name}</title>
      <tspan className="flow-name" x={x} dy="-0.2em">
        {shown}
      </tspan>
      <tspan
        className={short ? "flow-detail flow-short" : "flow-detail"}
        x={x}
        dy="1.2em"
      >
        {detail}
      </tspan>
    </text>
  );
}
