import React, { useEffect, useId, useState } from 'react';
import { BookOpen, Database, Globe2, Layers, X } from 'lucide-react';

interface HelpAboutModalProps {
  open: boolean;
  onClose: () => void;
}

type HelpTab = 'guide' | 'about';

export const HelpAboutModal: React.FC<HelpAboutModalProps> = ({
  open,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<HelpTab>('guide');
  const id = useId();
  const guideTabId = `${id}-guide-tab`;
  const aboutTabId = `${id}-about-tab`;
  const guidePanelId = `${id}-guide-panel`;
  const aboutPanelId = `${id}-about-panel`;

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isGuide = activeTab === 'guide';

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/70 p-3.5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        id="help-about-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        className="w-full max-w-3xl max-h-[85vh] bg-white dark:bg-[#11151e] border border-slate-300 dark:border-[#1e2636] rounded-md flex flex-col"
      >
        <header className="px-3.5 py-3 border-b border-slate-300 dark:border-[#1e2636] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-slate-600 dark:text-[#94a3b8]" />
            <div>
              <h2
                id={`${id}-title`}
                className="text-sm font-semibold text-slate-900 dark:text-[#e2e8f0]"
              >
                Help &amp; About
              </h2>
              <p className="text-[11px] text-slate-600 dark:text-[#94a3b8]">
                Using the TerraPulse Open Research Workbench
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-600 dark:text-[#94a3b8] hover:text-slate-900 dark:hover:text-[#e2e8f0] hover:bg-slate-100 dark:hover:bg-[#1a2230] transition-colors"
            aria-label="Close Help & About"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div
          role="tablist"
          aria-label="Help and about sections"
          className="flex gap-1 px-3.5 pt-2.5 border-b border-slate-300 dark:border-[#1e2636]"
        >
          <button
            id={guideTabId}
            type="button"
            role="tab"
            aria-selected={isGuide}
            aria-controls={guidePanelId}
            onClick={() => setActiveTab('guide')}
            className={`px-3 py-2 border-b-2 text-xs font-medium transition-colors ${
              isGuide
                ? 'border-slate-700 dark:border-[#94a3b8] text-slate-900 dark:text-[#e2e8f0]'
                : 'border-transparent text-slate-600 dark:text-[#94a3b8] hover:text-slate-900 dark:hover:text-[#e2e8f0]'
            }`}
          >
            Navigation Guide
          </button>
          <button
            id={aboutTabId}
            type="button"
            role="tab"
            aria-selected={!isGuide}
            aria-controls={aboutPanelId}
            onClick={() => setActiveTab('about')}
            className={`px-3 py-2 border-b-2 text-xs font-medium transition-colors ${
              !isGuide
                ? 'border-slate-700 dark:border-[#94a3b8] text-slate-900 dark:text-[#e2e8f0]'
                : 'border-transparent text-slate-600 dark:text-[#94a3b8] hover:text-slate-900 dark:hover:text-[#e2e8f0]'
            }`}
          >
            About &amp; Intentions
          </button>
        </div>

        <div
          id={guidePanelId}
          role="tabpanel"
          aria-labelledby={guideTabId}
          tabIndex={0}
          hidden={!isGuide}
          className="overflow-y-auto p-3.5 space-y-3"
        >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <section className="observatory-panel p-3.5 space-y-2">
                <h3 className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-[#e2e8f0]">
                  <Database className="w-3.5 h-3.5 text-slate-600 dark:text-[#94a3b8]" />
                  Data Freshness Badge
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-[#94a3b8]">
                  <span className="font-mono text-teal-700 dark:text-[#2dd4bf]">LIVE API SYNCED</span>{' '}
                  means the latest data check succeeded, including open sources such as
                  Open-Meteo, GBIF, and World Bank where available.{' '}
                  <span className="font-mono text-amber-700 dark:text-[#f59e0b]">
                    CACHED / VERIFIED BASELINE ACTIVE
                  </span>{' '}
                  means a verified baseline or saved session snapshot is being used
                  instead of a current live sync. Click <strong>Verify &amp; Update Data</strong>{' '}
                  to check for refreshed data, especially after connectivity returns.
                </p>
              </section>

              <section className="observatory-panel p-3.5 space-y-2">
                <h3 className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-[#e2e8f0]">
                  <Globe2 className="w-3.5 h-3.5 text-slate-600 dark:text-[#94a3b8]" />
                  South Africa &amp; Global Modes
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-[#94a3b8]">
                  In South Africa mode, select one of the nine provinces from the
                  quick-select buttons or its map marker. Choose{' '}
                  <strong>Global Coordinates Mode</strong> to click anywhere on the
                  map or enter custom latitude and longitude coordinates.
                </p>
              </section>

              <section className="observatory-panel p-3.5 space-y-2">
                <h3 className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-[#e2e8f0]">
                  <Layers className="w-3.5 h-3.5 text-slate-600 dark:text-[#94a3b8]" />
                  Geospatial Atlas
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-[#94a3b8]">
                  Use the five layer controls to explore water scarcity and dam
                  levels, climate anomalies, grid and pumping stress, economic
                  exposure, or GBIF biodiversity. Enable disaster epicenters and
                  select an event marker to load its historical conditions into
                  the simulator.
                </p>
              </section>

              <section className="observatory-panel p-3.5 space-y-2">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-[#e2e8f0]">
                  Observed Data &amp; Simulation
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-[#94a3b8]">
                  <strong>Section A</strong> presents observed trends, climatological
                  baselines, and site analytics. <strong>Section B</strong> models a
                  90-day response to climate, outage, NRW repair, and solar backup
                  settings. Click <strong>Pin Scenario A</strong> to compare a saved
                  run with the current Scenario B.
                </p>
              </section>

              <section className="observatory-panel p-3.5 space-y-2 md:col-span-2">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-[#e2e8f0]">
                  Exports
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-[#94a3b8]">
                  <strong>Export CSV</strong> downloads observational site data,
                  simulation controls, and the 90-day trajectory.{' '}
                  <strong>Export JSON</strong> creates a structured research bundle
                  with provenance, site analytics, simulation results, controls,
                  and citations. Chart <strong>SVG</strong> buttons export an
                  individual chart as a vector image. <strong>Print / PDF</strong>{' '}
                  opens the browser print view for a report-style copy.
                </p>
              </section>
            </div>
        </div>

        <div
          id={aboutPanelId}
          role="tabpanel"
          aria-labelledby={aboutTabId}
          tabIndex={0}
          hidden={isGuide}
          className="overflow-y-auto p-3.5 space-y-3"
        >
            <section className="observatory-panel p-3.5 space-y-2">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-[#e2e8f0]">
                Intentions
              </h3>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-[#94a3b8]">
                TerraPulse is an open-source, zero-disk-footprint research sandbox
                for exploring how climate anomalies (ΔT, ΔP), water infrastructure
                losses (NRW), electricity grid outages, and biodiversity interact.
                It is designed to support investigation and discussion, not to
                prescribe interventions.
              </p>
            </section>

            <section className="observatory-panel p-3.5 space-y-2">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-[#e2e8f0]">
                Model Honesty &amp; Limitations
              </h3>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-[#94a3b8]">
                Section A and the provincial baselines use verified institutional
                and live open-API data. Section B&apos;s 90-day simulator is an{' '}
                <strong>exploratory mechanistic approximation</strong> using
                Tetens VPD, FAO-56 ET<sub>0</sub>, and a Thornthwaite-Mather water
                balance. It is intended for scenario stress-testing and hypothesis
                generation—not as an official engineering design tool, validated
                forecast, or municipal financial audit.
              </p>
            </section>

            <section className="observatory-panel p-3.5 space-y-2">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-[#e2e8f0]">
                Who Can Use It
              </h3>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-[#94a3b8]">
                The workbench is intended for climate and ecology researchers,
                water and energy policy analysts, journalists, educators, and
                students worldwide. It is 100% open-source, with no paywalls,
                accounts, or heavy local databases required.
              </p>
            </section>
        </div>

        <footer className="px-3.5 py-2 border-t border-slate-300 dark:border-[#1e2636] text-[11px] text-slate-600 dark:text-[#94a3b8]">
          Press Esc or click outside this panel to close.
        </footer>
      </section>
    </div>
  );
};
