import { useState } from "react";
import { num, toNumber } from "../format.js";
import { maxItems, tiers } from "../scenario.js";
import { EditableRow, NumberRow, SelectRow, TextRow } from "./fields.jsx";

/** Who gets the power, highest priority first, and what is left for lamps. */
export default function PowerList({ loads, data, onChange, onRemove }) {
  const [open, setOpen] = useState(null);
  const dispatch = data?.dispatch;
  const spare = dispatch?.remainingEnergyMwhPerDay ?? 0;
  const ownUse = data?.ownUseMwhPerDay ?? 0;
  const longest = Math.max(
    1,
    spare,
    ownUse,
    ...loads.map((load) => toNumber(load.demandMwhPerDay) || 0),
  );

  function add() {
    const id = `loads-${Date.now()}`;
    onChange([
      ...loads,
      {
        id,
        name: `New service ${loads.length + 1}`,
        priority: 2,
        demandMwhPerDay: 10,
      },
    ]);
    setOpen(id);
  }

  return (
    <section>
      <h2>
        Power <small>MWh a day, highest priority first</small>
      </h2>
      <ul className="rows">
        {[...loads]
          .sort((a, b) => b.priority - a.priority)
          .map((load) => {
            const need = toNumber(load.demandMwhPerDay) || 0;
            const gets =
              dispatch?.loads.find((item) => item.id === load.id)
                ?.allocatedMwhPerDay ?? 0;
            const short = dispatch && gets < need - 0.05;
            const edit = (key) => (value) =>
              onChange(
                loads.map((item) =>
                  item.id === load.id ? { ...item, [key]: value } : item,
                ),
              );
            return (
              <EditableRow
                key={load.id}
                open={open === load.id}
                onToggle={() => setOpen(open === load.id ? null : load.id)}
                label={`${load.name}, gets ${num(gets, 1)} of ${num(need, 1)} MWh a day. Edit`}
                summary={
                  <Bar
                    name={load.name}
                    need={need / longest}
                    gets={Math.min(gets, need) / longest}
                    value={
                      short
                        ? `${num(gets, 1)} of ${num(need, 1)}`
                        : num(need, 1)
                    }
                  />
                }
              >
                <TextRow
                  label="Name"
                  value={load.name}
                  onChange={edit("name")}
                />
                <SelectRow
                  label="Priority"
                  value={load.priority}
                  onChange={(value) => edit("priority")(Number(value))}
                  options={[5, 4, 3, 2, 1].map((tier) => [tier, tiers[tier]])}
                />
                <NumberRow
                  label="Needs each day"
                  unit="MWh"
                  value={load.demandMwhPerDay}
                  onChange={edit("demandMwhPerDay")}
                />
                <div className="editor-actions">
                  <button
                    type="button"
                    className="link"
                    onClick={() => onRemove(load)}
                  >
                    Remove
                  </button>
                </div>
              </EditableRow>
            );
          })}
        {dispatch && (
          <>
            <li className="row still">
              <Bar
                name="Street lamps"
                note={
                  spare > 0.05 &&
                  `${num(dispatch.streetLampsWithoutStorage)} lamps, or ${num(dispatch.streetLampsPowered)} with storage`
                }
                need={spare / longest}
                gets={spare / longest}
                value={num(spare, 1)}
              />
            </li>
            <li className="row still">
              <Bar
                name="Used by the plants"
                need={ownUse / longest}
                gets={ownUse / longest}
                value={num(ownUse, 1)}
              />
            </li>
          </>
        )}
      </ul>
      {loads.length < maxItems && (
        <button type="button" className="link add" onClick={add}>
          Add a service
        </button>
      )}
    </section>
  );
}

function Bar({ name, note, need, gets, value }) {
  return (
    <>
      <span className="row-text">
        {name}
        {note && <small>{note}</small>}
        <span className="bar" aria-hidden="true">
          <i className="bar-need" style={{ width: `${need * 100}%` }} />
          <i className="bar-gets" style={{ width: `${gets * 100}%` }} />
        </span>
      </span>
      <span className="row-value">{value}</span>
    </>
  );
}
