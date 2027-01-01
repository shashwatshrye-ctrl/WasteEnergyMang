import { useId } from "react";

export default function NumberField({
  label,
  value,
  onChange,
  unit,
  min = 0,
  max,
  step = "any",
  hint,
  slider,
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-box">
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
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
        {unit && <span>{unit}</span>}
      </div>
      {slider && (
        <input
          type="range"
          aria-label={`${label} slider`}
          min="0"
          max={slider.max}
          step={slider.step}
          value={Number(value) || 0}
          style={{
            "--fill": `${Math.min(100, ((Number(value) || 0) / slider.max) * 100)}%`,
          }}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}
