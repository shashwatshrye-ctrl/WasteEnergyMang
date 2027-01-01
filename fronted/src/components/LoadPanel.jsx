import { num } from "../format.js";
import { maxItems, tiers } from "../scenario.js";
import NumberField from "./NumberField.jsx";

export default function LoadPanel({
  scenario,
  dispatch,
  update,
  updateWithUndo,
}) {
  const { loads } = scenario;
  const served = new Map(dispatch?.loads.map((load) => [load.id, load]));
  const ordered = [...loads].sort((a, b) => b.priority - a.priority);
  const edit = (id, key, value) =>
    update({
      loads: loads.map((load) =>
        load.id === id ? { ...load, [key]: value } : load,
      ),
    });

  return (
    <section className="card services">
      <div className="card-head">
        <h2>Who gets power first</h2>
        <button
          type="button"
          disabled={loads.length >= maxItems}
          onClick={() =>
            update({
              loads: [
                ...loads,
                {
                  id: `load-${Date.now()}`,
                  name: `New service ${loads.length + 1}`,
                  priority: 2,
                  demandMwhPerDay: 10,
                },
              ],
            })
          }
        >
          Add service
        </button>
      </div>
      <p className="card-note">
        Higher tiers are served in full before the next one gets anything.
      </p>
      <div className="load-list">
        {ordered.map((load) => {
          const result = served.get(load.id);
          const share = result
            ? result.demandMwhPerDay > 0
              ? (result.allocatedMwhPerDay / result.demandMwhPerDay) * 100
              : 100
            : 0;
          return (
            <div className="load-row" key={load.id}>
              <select
                aria-label={`${load.name} priority`}
                value={load.priority}
                onChange={(event) =>
                  edit(load.id, "priority", Number(event.target.value))
                }
              >
                {[5, 4, 3, 2, 1].map((tier) => (
                  <option
                    key={tier}
                    value={tier}
                  >{`${tier} ${tiers[tier]}`}</option>
                ))}
              </select>
              <input
                type="text"
                aria-label="Service name"
                value={load.name}
                maxLength={48}
                onChange={(event) => edit(load.id, "name", event.target.value)}
              />
              <label className="cell-field unit-field">
                <input
                  type="number"
                  inputMode="decimal"
                  required
                  min="0"
                  step="any"
                  aria-label={`${load.name} need in MWh a day`}
                  value={load.demandMwhPerDay}
                  onChange={(event) =>
                    edit(load.id, "demandMwhPerDay", event.target.value)
                  }
                />
                <span>MWh a day</span>
              </label>
              <div className="coverage">
                <span className="meter" aria-hidden="true">
                  <i style={{ width: `${share}%` }} />
                </span>
                <span>
                  {!result
                    ? "–"
                    : share > 99.95
                      ? "Fully served"
                      : share > 0
                        ? `${num(share)}% served`
                        : "Gets nothing"}
                </span>
              </div>
              <button
                type="button"
                className="link"
                aria-label={`Remove ${load.name}`}
                onClick={() =>
                  updateWithUndo(
                    { loads: loads.filter((item) => item.id !== load.id) },
                    `Removed ${load.name}.`,
                  )
                }
              >
                Remove
              </button>
            </div>
          );
        })}
        {loads.length === 0 && (
          <p className="empty">
            No services listed, so all the power goes to street lamps.
          </p>
        )}
      </div>
    </section>
  );
}

export function LampPanel({ scenario, dispatch, update }) {
  return (
    <section className="card lamps">
      <h2>Street lamps on what is left</h2>
      {dispatch && <LampStreet dispatch={dispatch} />}
      <div className="lamp-fields">
        <NumberField
          label="Lamp power"
          unit="W"
          min={1}
          value={scenario.streetLampWattage}
          onChange={(streetLampWattage) => update({ streetLampWattage })}
        />
        <NumberField
          label="Hours a night"
          unit="h"
          min={0.1}
          max={24}
          value={scenario.streetLampHoursPerNight}
          onChange={(streetLampHoursPerNight) =>
            update({ streetLampHoursPerNight })
          }
        />
        <NumberField
          label="Plants' own use"
          unit="%"
          max={99}
          value={scenario.auxiliaryConsumptionPercent}
          onChange={(auxiliaryConsumptionPercent) =>
            update({ auxiliaryConsumptionPercent })
          }
        />
      </div>
    </section>
  );
}

const perRow = 24;

function LampStreet({ dispatch }) {
  const stored = dispatch.streetLampsPowered;
  const direct = dispatch.streetLampsWithoutStorage;
  if (stored === 0) {
    return (
      <p className="empty">
        The services above use everything. No lamps are lit.
      </p>
    );
  }
  // Round each dot to 1, 2 or 5 times a power of ten, for at most 72 dots.
  const power = 10 ** Math.floor(Math.log10(Math.max(1, stored / 72)));
  const each = [1, 2, 5, 10]
    .map((step) => step * power)
    .find((size) => stored / size <= 72);
  const total = Math.max(1, Math.round(stored / each));
  const lit = Math.min(total, Math.round(direct / each));
  const rows = Math.ceil(total / perRow);

  return (
    <>
      <p className="lamp-count">
        <strong>{num(direct)}</strong> lamps straight from the plants, or{" "}
        <strong>{num(stored)}</strong> if daytime surplus can be stored for the
        night.
      </p>
      <svg
        className="lamp-street"
        viewBox={`0 0 ${perRow * 14} ${rows * 16}`}
        role="img"
        aria-label={`${num(direct)} lamps without storage, ${num(stored)} with storage`}
      >
        {Array.from({ length: total }, (_, i) => (
          <circle
            key={i}
            className={i < lit ? "lamp-lit" : "lamp-stored"}
            cx={(i % perRow) * 14 + 7}
            cy={Math.floor(i / perRow) * 16 + 8}
            r="4"
          />
        ))}
      </svg>
      <p className="lamp-key">
        Each dot is {each === 1 ? "one lamp" : `${num(each)} lamps`}. Hollow
        dots need storage.
      </p>
    </>
  );
}
