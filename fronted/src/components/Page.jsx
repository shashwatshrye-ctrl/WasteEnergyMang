import Icon from "./Icon.jsx";

export function Headline({ title, error, stale, children }) {
  return (
    <div className="headline">
      <div aria-live="polite">
        <h1>{title}</h1>
        {children}
      </div>
      {error && (
        <p className="problem" role="alert">
          <Icon name="warning" />
          <span>
            {error}
            {stale && " Showing the last result that worked."}
          </span>
        </p>
      )}
    </div>
  );
}

export function PageActions({ actions, onDownload }) {
  return (
    <div className="page-actions">
      <button type="button" className="link" onClick={actions.share}>
        Copy link
      </button>
      {onDownload && (
        <button type="button" className="link" onClick={onDownload}>
          Download CSV
        </button>
      )}
      <button type="button" className="link" onClick={actions.reset}>
        Reset to sample
      </button>
    </div>
  );
}
