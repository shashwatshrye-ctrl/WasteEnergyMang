import { useId } from "react";
import Icon from "./Icon.jsx";

/** One of the few numbers that matter most, set large. */
export function BigField({
  label,
  prefix,
  unit,
  value,
  onChange,
  active,
  onActivate,
  min = 0,
  max,
  children,
}) {
  const id = useId();
  return (
    <div className={active ? "big-field active" : "big-field"}>
      <label htmlFor={id}>{label}</label>
      <div className="big-value">
        {prefix}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          required
          min={min}
          max={max}
          step="any"
          value={value}
          style={{ width: `${Math.max(1, String(value).length) + 0.05}ch` }}
          onFocus={onActivate}
          onChange={(event) => onChange(event.target.value)}
        />
        <span>{unit}</span>
      </div>
      {children}
    </div>
  );
}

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
      <span className="number-box">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          required
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <span>{unit}</span>
      </span>
    </div>
  );
}

export function TextRow({ label, value, onChange }) {
  const id = useId();
  return (
    <div className="number-row">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="wide-input"
        type="text"
        maxLength={48}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

/** `options` is a list of [value, label]. */
export function SelectRow({ label, value, onChange, options }) {
  const id = useId();
  return (
    <div className="number-row">
      <label htmlFor={id}>{label}</label>
      <span className="select">
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          {options.map(([key, text]) => (
            <option key={key} value={key}>
              {text}
            </option>
          ))}
        </select>
        <Icon name="chevron" size={16} />
      </span>
    </div>
  );
}

/** A one-line summary that opens into its own editor. */
export function EditableRow({ open, onToggle, summary, label, children }) {
  const id = useId();
  return (
    <li>
      <button
        type="button"
        className="row"
        aria-expanded={open}
        aria-controls={id}
        aria-label={label}
        onClick={onToggle}
      >
        {summary}
      </button>
      {open && (
        <div className="editor" id={id}>
          {children}
        </div>
      )}
    </li>
  );
}
