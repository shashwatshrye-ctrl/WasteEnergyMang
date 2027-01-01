import { num } from "../format.js";

const perRow = 20;
const maxDots = 100;

/** Lamps the surplus can light: filled straight from the plants, hollow with storage. */
export default function LampStreet({ dispatch }) {
  const stored = dispatch.streetLampsPowered;
  const direct = dispatch.streetLampsWithoutStorage;
  const power = 10 ** Math.floor(Math.log10(Math.max(1, stored / maxDots)));
  const each = [1, 2, 5, 10]
    .map((step) => step * power)
    .find((size) => stored / size <= maxDots);
  const total = Math.max(1, Math.round(stored / each));
  const lit = Math.min(total, Math.round(direct / each));
  const rows = Math.ceil(total / perRow);

  return (
    <section className="lamps">
      <h2>Street lamps lit by what is left</h2>
      {stored === 0 ? (
        <p className="quiet-note">
          The services use all the power, so no lamps are lit.
        </p>
      ) : (
        <>
          <dl className="lamp-figures">
            <div>
              <dt>
                <i className="lamp-key lamp-lit" /> Straight from the plants
              </dt>
              <dd>{num(direct)}</dd>
            </div>
            <div>
              <dt>
                <i className="lamp-key lamp-stored" /> With daytime power stored
              </dt>
              <dd>{num(stored)}</dd>
            </div>
          </dl>
          <svg
            viewBox={`0 0 ${perRow * 16} ${rows * 16}`}
            role="img"
            aria-label={`${num(direct)} lamps without storage, ${num(stored)} with storage`}
          >
            {Array.from({ length: total }, (_, i) => (
              <circle
                key={i}
                className={i < lit ? "lamp-lit" : "lamp-stored"}
                cx={(i % perRow) * 16 + 8}
                cy={Math.floor(i / perRow) * 16 + 8}
                r="5"
              />
            ))}
          </svg>
          <p className="quiet-note">
            Each dot is {num(each)} {each === 1 ? "lamp" : "lamps"}.
          </p>
        </>
      )}
    </section>
  );
}
