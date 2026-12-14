import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Copy, ExternalLink, Search, X } from 'lucide-react';
import type { GlossaryItem, VerifiedSource } from '../types';

interface GlossaryDrawerProps {
  open: boolean;
  onClose: () => void;
  glossary: GlossaryItem[];
  sources: VerifiedSource[];
}

export const GlossaryDrawer: React.FC<GlossaryDrawerProps> = ({
  open,
  onClose,
  glossary,
  sources,
}) => {
  const [query, setQuery] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return glossary;
    return glossary.filter(
      (item) =>
        item.term.toLowerCase().includes(q) ||
        item.symbol.toLowerCase().includes(q) ||
        item.definition.toLowerCase().includes(q) ||
        item.equation.toLowerCase().includes(q)
    );
  }, [glossary, query]);

  const handleCopyBibtex = async (key: string, bibtex: string) => {
    try {
      await navigator.clipboard.writeText(bibtex);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[1000] flex justify-end bg-black/70">
      <div className="w-full max-w-xl bg-white dark:bg-[#11151e] border-l border-slate-300 dark:border-[#1e2636] h-full flex flex-col">
        {/* Header */}
        <div className="px-3.5 py-3 border-b border-slate-300 dark:border-[#1e2636] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-slate-600 dark:text-[#94a3b8]" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-[#e2e8f0]">
                Scientific Glossary, Equations &amp; Sources
              </h2>
              <p className="text-[11px] text-slate-600 dark:text-[#94a3b8]">
                Peer-reviewed formulations, BibTeX entries &amp; primary open-data portals
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-600 dark:text-[#94a3b8] hover:text-slate-900 dark:hover:text-[#e2e8f0] hover:bg-slate-100 dark:hover:bg-[#1a2230] transition-colors"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search */}
        <div className="px-3.5 py-2.5 border-b border-slate-300 dark:border-[#1e2636] bg-slate-50 dark:bg-[#0b0e14]">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-600 dark:text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search equations, symbols (VPD, ET0, Z, H'), or definitions..."
              className="w-full pl-9 pr-3 py-2 rounded-md bg-white dark:bg-[#11151e] border border-slate-300 dark:border-[#1e2636] text-xs text-slate-900 dark:text-[#e2e8f0] placeholder-slate-500 dark:placeholder-[#94a3b8] focus:outline-none focus:border-slate-500 dark:focus:border-[#94a3b8]"
            />
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
          <div className="space-y-2.5">
            <h3 className="observatory-label font-semibold">
              Formulas &amp; Definitions ({filtered.length})
            </h3>
            {filtered.map((item) => (
              <div
                key={item.term}
                className="observatory-panel p-3.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-[#e2e8f0]">{item.term}</h4>
                    <span className="text-[11px] font-mono text-slate-600 dark:text-[#94a3b8]">
                      Symbol: {item.symbol} · Units: {item.units}
                    </span>
                  </div>
                  <button
                    onClick={() => handleCopyBibtex(item.term, item.bibtex)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white dark:bg-[#11151e] hover:bg-slate-100 dark:hover:bg-[#1a2230] text-[11px] text-slate-900 dark:text-[#e2e8f0] border border-slate-300 dark:border-[#1e2636] shrink-0"
                  >
                    {copiedKey === item.term ? (
                      <>
                        <Check className="w-3 h-3 text-teal-700 dark:text-[#2dd4bf]" />
                        Copied BibTeX
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3 text-slate-600 dark:text-[#94a3b8]" />
                        Copy BibTeX
                      </>
                    )}
                  </button>
                </div>

                <div className="observatory-inset px-3 py-2 font-mono text-xs text-slate-900 dark:text-[#e2e8f0] overflow-x-auto">
                  {item.equation}
                </div>

                <p className="text-xs text-slate-600 dark:text-[#94a3b8] leading-relaxed">{item.definition}</p>
              </div>
            ))}
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-300 dark:border-[#1e2636]">
            <h3 className="observatory-label font-semibold">
              Verified Primary Open-Data Portals
            </h3>
            <div className="grid grid-cols-1 gap-2">
              {sources.map((src) => (
                <a
                  key={src.name}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 p-3 rounded-md bg-slate-50 dark:bg-[#0b0e14] border border-slate-300 dark:border-[#1e2636] hover:border-slate-500 dark:hover:border-[#94a3b8] transition-colors group"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-[#e2e8f0]">
                      {src.name}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-[#94a3b8] mt-0.5">{src.role}</div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-slate-600 dark:text-[#94a3b8] shrink-0" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
