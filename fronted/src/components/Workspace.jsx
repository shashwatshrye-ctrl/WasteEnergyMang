import Icon from "./Icon.jsx";

/** Inputs in a side panel, the answer on a green stage, supporting charts below. */
export default function Workspace({
  panel,
  panelLabel,
  stage,
  children,
  updating,
}) {
  return (
    <div className="workspace">
      <aside className="panel" aria-label={panelLabel}>
        {panel}
      </aside>
      <section className={updating ? "stage updating" : "stage"}>
        {stage}
      </section>
      <div className={updating ? "lower updating" : "lower"}>{children}</div>
    </div>
  );
}

export function StageHead({ title, children, onExport, error, stale }) {
  return (
    <>
      <div className="stage-head">
        <div aria-live="polite">
          <h1>{title}</h1>
          {children && <p>{children}</p>}
        </div>
        {onExport && (
          <button type="button" className="stage-button" onClick={onExport}>
            <Icon name="download" size={17} />
            Export CSV
          </button>
        )}
      </div>
      {error && (
        <p className="stage-error" role="alert">
          <Icon name="warning" size={18} />
          <span>
            {error}
            {stale && " Showing the last result that worked."}
          </span>
        </p>
      )}
    </>
  );
}

export function Figure({ label, value, unit, detail, used }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        {value} <small>{unit}</small>
      </dd>
      {used !== undefined && (
        <dd className="used" aria-hidden="true">
          <i style={{ width: `${Math.min(100, used * 100)}%` }} />
        </dd>
      )}
      {detail && <dd className="figure-detail">{detail}</dd>}
    </div>
  );
}
