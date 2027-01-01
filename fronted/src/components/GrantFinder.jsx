import { num, perKwh } from "../format.js";
import { numbersOnly } from "../scenario.js";
import useLive from "../useLive.js";

/** Turns a target price into the grant it would take to get there. */
export default function GrantFinder({ project, onChange }) {
  const target = project.targetRupeesPerKwh;
  const { data, sent, error } = useLive("/api/grant", numbersOnly(project));

  return (
    <section className="grant">
      <p>
        To sell at{" "}
        <span className="inline-input">
          ₹
          <input
            type="number"
            inputMode="decimal"
            required
            min="0.01"
            step="any"
            aria-label="Target price, rupees per unit"
            value={target}
            style={{ width: `${Math.max(1, String(target).length) + 0.2}ch` }}
            onChange={(event) =>
              onChange({ targetRupeesPerKwh: event.target.value })
            }
          />
        </span>{" "}
        a unit,{" "}
        <span aria-live="polite">
          {error
            ? "enter a price above zero."
            : data && <Answer data={data} sent={sent} onChange={onChange} />}
        </span>
      </p>
    </section>
  );
}

function Answer({ data, sent, onChange }) {
  const { grantCrore, priceWithoutGrant, lowestPrice } = data;
  const capital = sent.capitalCostCrore;
  if (grantCrore === 0) {
    return `you need no grant. Without one, the price is ${perKwh(priceWithoutGrant)}.`;
  }
  if (lowestPrice > sent.targetRupeesPerKwh) {
    return `no grant is enough. With all ₹${num(capital, 1)} crore paid for, running costs alone still come to ${perKwh(lowestPrice)}.`;
  }
  // Rounded up, so using it never leaves the price just above the target.
  const grant = Math.min(capital, Math.ceil(grantCrore * 10 - 1e-6) / 10);
  return (
    <>
      you need a grant of <strong>₹{num(grant, 1)} crore</strong>,{" "}
      {num((grant / capital) * 100)}% of the capital cost.{" "}
      {sent.grantCrore !== grant && (
        <button
          type="button"
          className="link"
          onClick={() => onChange({ grantCrore: grant })}
        >
          Use it
        </button>
      )}
    </>
  );
}
