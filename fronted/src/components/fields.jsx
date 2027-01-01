import { useId } from "react";
import Icon from "./Icon.jsx";

/** A label on the left and a number with its unit on the right. */
export function NumberRow({
  label,
  unit,
  value,
  onChange,
  min = 0,
  max,
  step = "any",
}) {
  const id = useId();
  return (
    <div className="number-row">
      <label htmlFor={id}>{label}</label>
      <NumberBox {...{ id, unit, value, onChange, min, max, step }} />
    </div>
  );
}

export function NumberBox({
  id,
  unit,
  value,
  onChange,
  min = 0,
  max,
  step = "any",
  label,
}) {
  return (
    <span className="number-box">
      <input
        id={id}
        type="number"
        inputMode="decimal"
        required
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {unit && <span>{unit}</span>}
    </span>
  );
}

/** A number, a slider for it, and a hint about what a higher value would do. */
export function Limit({
  label,
  unit,
  value,
  onChange,
  max,
  sliderMax,
  children,
}) {
  const id = useId();
  const position = Math.min(100, ((Number(value) || 0) / sliderMax) * 100);
  return (
    <div className="limit">
      <div className="number-row">
        <label htmlFor={id}>{label}</label>
        <NumberBox {...{ id, unit, value, onChange, max }} />
      </div>
      <input
        type="range"
        aria-label={`${label} slider`}
        min="0"
        max={sliderMax}
        step="10"
        value={Number(value) || 0}
        style={{ "--fill": `${position}%` }}
        onChange={(event) => onChange(event.target.value)}
      />
      <p className="limit-hint">{children}</p>
    </div>
  );
}

export function Select({ label, value, onChange, children }) {
  return (
    <span className="select">
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </select>
      <Icon name="chevron" size={16} />
    </span>
  );
}

/** A one-line summary that opens into its own editor. */
export function EditableRow({ open, onToggle, summary, label, children }) {
  const id = useId();
  return (
    <li className={open ? "item open" : "item"}>
      <button
        type="button"
        className="item-summary"
        aria-expanded={open}
        aria-controls={id}
        aria-label={label}
        onClick={onToggle}
      >
        {summary}
        <Icon name="chevron" size={16} />
      </button>
      {open && (
        <div className="item-editor" id={id}>
          {children}
        </div>
      )}
    </li>
  );
}
