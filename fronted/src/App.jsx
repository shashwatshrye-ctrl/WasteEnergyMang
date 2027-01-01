import { useEffect, useRef, useState } from "react";
import Icon from "./components/Icon.jsx";
import CostView from "./components/CostView.jsx";
import PortfolioView from "./components/PortfolioView.jsx";
import SourcesView from "./components/SourcesView.jsx";
import {
  loadScenario,
  sampleScenario,
  saveScenario,
  shareLink,
} from "./scenario.js";

const views = {
  plan: "Portfolio",
  cost: "Cost of power",
  sources: "Method and sources",
};

export default function App() {
  const [view, setView] = useState("plan");
  const [scenario, setScenario] = useState(loadScenario);
  const [notice, setNotice] = useState(null);
  const latest = useRef(scenario);
  latest.current = scenario;

  useEffect(() => saveScenario(scenario), [scenario]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 7000);
    return () => clearTimeout(timer);
  }, [notice]);

  const update = (changes) =>
    setScenario((current) => ({ ...current, ...changes }));

  /** Applies a change that removes something, and offers to put it back. */
  function updateWithUndo(changes, text) {
    const before = latest.current;
    update(changes);
    setNotice({ text, undo: () => setScenario(before) });
  }

  async function share() {
    const link = shareLink(scenario);
    try {
      await navigator.clipboard.writeText(link);
      setNotice({ text: "Link copied. It opens this exact scenario." });
    } catch {
      setNotice({
        text: "Your browser blocked copying. Copy this link:",
        link,
      });
    }
  }

  function openCost(plant) {
    const {
      capacityMw,
      capacityUtilizationPercent,
      dailyWasteTonnes,
      capitalCostCrore,
    } = plant;
    update({
      project: {
        ...scenario.project,
        plantCapacityMw: capacityMw,
        capacityUtilizationPercent,
        dailyWasteTonnes,
        capitalCostCrore,
        grantCrore: 0,
      },
    });
    openView("cost");
  }

  function openView(next) {
    setView(next);
    window.scrollTo({ top: 0 });
  }

  function reset() {
    const before = scenario;
    setScenario(sampleScenario);
    setNotice({
      text: "Back to the sample scenario.",
      undo: () => setScenario(before),
    });
  }

  return (
    <>
      <header className="masthead">
        <span className="brand">
          <img src="/favicon.svg" alt="" width="26" height="26" />
          WattCycle
        </span>
        <nav aria-label="Views">
          {Object.entries(views).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-current={view === key ? "page" : undefined}
              onClick={() => openView(key)}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="masthead-actions">
          <IconButton icon="link" label="Copy link" onClick={share} />
          <IconButton icon="reset" label="Reset to sample" onClick={reset} />
          <ThemeButton />
        </div>
      </header>

      <main>
        {view === "plan" && (
          <PortfolioView
            scenario={scenario}
            update={update}
            updateWithUndo={updateWithUndo}
            onOpenCost={openCost}
          />
        )}
        {view === "cost" && (
          <CostView
            project={scenario.project}
            onChange={(changes) =>
              update({ project: { ...scenario.project, ...changes } })
            }
          />
        )}
        {view === "sources" && <SourcesView />}
      </main>

      <div className="notice-region" role="status">
        {notice && (
          <div className="notice">
            <span>{notice.text}</span>
            {notice.link && (
              <input
                readOnly
                value={notice.link}
                onFocus={(e) => e.target.select()}
              />
            )}
            {notice.undo && (
              <button
                type="button"
                onClick={() => {
                  notice.undo();
                  setNotice(null);
                }}
              >
                Undo
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function IconButton({ icon, label, onClick }) {
  return (
    <button
      type="button"
      className="icon-button"
      onClick={onClick}
      title={label}
      aria-label={label}
    >
      <Icon name={icon} size={19} />
    </button>
  );
}

function ThemeButton() {
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const [theme, setTheme] = useState(
    document.documentElement.dataset.theme ?? (systemDark ? "dark" : "light"),
  );
  const next = theme === "dark" ? "light" : "dark";
  return (
    <IconButton
      icon={next === "dark" ? "moon" : "sun"}
      label={`Switch to ${next} mode`}
      onClick={() => {
        document.documentElement.dataset.theme = next;
        try {
          localStorage.setItem("wattcycle:theme", next);
        } catch {
          // The choice lasts for this visit only.
        }
        setTheme(next);
      }}
    />
  );
}
