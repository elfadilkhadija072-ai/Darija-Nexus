import { useEffect, useRef, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { AlertCircle, ChevronDown, RotateCcw, Search } from "lucide-react";

import {
  getCategories,
  searchProblems,
  type SearchResponse,
} from "../api/client";
import { ArchFrame } from "../components/ui/ArchFrame";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { CherryBranch } from "../components/ui/CherryBranch";
import { Input } from "../components/ui/Input";
import { useAppContext } from "../context/SearchContext";
import { DICT } from "../i18n";
import { getTextDirection, hasArabic } from "../utils/rtl";

const EXAMPLES = [
  "wifi tay9ta3 kol chwiya",
  "l'app dyal l'bank makat-ouvrich",
  "telephone ma3ndich stockage",
  "الطابعة ما كتبانش",
];

const SCRIPTS = ["all", "latin", "arabic", "mixed"] as const;

export function SearchPage() {
  const { lang, setLastSearchRecord } = useAppContext();
  const t = DICT[lang];

  const [query, setQuery] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedScript, setSelectedScript] = useState<string>("all");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<SearchResponse | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getCategories(controller.signal)
      .then((res) => setCategories(res.categories))
      .catch(() => {
        // Non-blocking: filter pills remain optional if API is offline
      });
    return () => controller.abort();
  }, []);

  const runSearch = async (
    rawQuery: string,
    cat = selectedCategory,
    scr = selectedScript
  ) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const response = await searchProblems(
        {
          query: trimmed,
          limit: 5,
          category: cat === "all" ? null : cat,
          script: scr === "all" ? null : scr,
        },
        controller.signal
      );
      setData(response);
      setLastSearchRecord(trimmed, response);
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setError((err as Error).message || "Request failed");
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(query);
  };

  const handleExampleClick = (example: string) => {
    setQuery(example);
    void runSearch(example);
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="relative text-center space-y-3"
      >
        <CherryBranch className="w-36 sm:w-44 h-24 absolute -top-5 right-0 opacity-85 hidden sm:block" />
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-wine leading-tight max-w-2xl mx-auto">
          {t.heroTitle}
        </h1>
        <p className="text-sm sm:text-base text-ink/85 max-w-xl mx-auto">
          {t.heroSubtitle}
        </p>
      </motion.section>

      <ArchFrame className="px-5 sm:px-10 pt-10 pb-7 space-y-5">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <Input
              aria-label={t.searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              maxLength={500}
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={loading || !query.trim()}
            className="sm:w-auto w-full"
          >
            <Search className="w-4 h-4" />
            {t.searchBtn}
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-ink/75">{t.examplesLabel}</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              dir={getTextDirection(ex)}
              onClick={() => handleExampleClick(ex)}
              className={`px-3 py-1 rounded-full bg-surface/65 text-ink border border-line/70 hover:bg-blossom/45 hover:text-wine transition-colors cursor-pointer ${
                hasArabic(ex) ? "font-arabic" : "font-sans"
              }`}
            >
              {ex}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line/40">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtre script">
            {SCRIPTS.map((scr) => {
              const active = selectedScript === scr;
              return (
                <button
                  key={scr}
                  type="button"
                  onClick={() => {
                    setSelectedScript(scr);
                    if (query.trim()) void runSearch(query, selectedCategory, scr);
                  }}
                  className={`px-2.5 py-1 text-xs rounded-full border transition-colors cursor-pointer ${
                    active
                      ? "bg-wine text-paper border-wine"
                      : "bg-paper text-ink border-line/70 hover:bg-surface/40"
                  }`}
                >
                  {scr === "all" ? t.allScripts : scr}
                </button>
              );
            })}
          </div>

          {categories.length > 0 && (
            <select
              aria-label={t.allCategories}
              value={selectedCategory}
              onChange={(e) => {
                const nextCat = e.target.value;
                setSelectedCategory(nextCat);
                if (query.trim()) void runSearch(query, nextCat, selectedScript);
              }}
              className="px-3 py-1 text-xs rounded-full bg-paper text-ink border border-line cursor-pointer"
            >
              <option value="all">{t.allCategories}</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          )}
        </div>
      </ArchFrame>

      {loading && (
        <div role="status" aria-label="Chargement" className="space-y-4">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="p-6 animate-pulse space-y-3">
              <div className="h-5 w-2/3 bg-surface/80 rounded" />
              <div className="h-4 w-full bg-surface/50 rounded" />
              <div className="h-2 w-1/3 bg-blossom/60 rounded" />
            </Card>
          ))}
        </div>
      )}

      {!loading && error && (
        <Card role="alert" className="p-6 border-cherry/60 space-y-3">
          <div className="flex items-center gap-2 text-cherry-text font-medium">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{t.errorTitle}</span>
          </div>
          <p className="text-sm text-ink/80">{error}</p>
          <Button variant="secondary" size="sm" onClick={() => void runSearch(query)}>
            <RotateCcw className="w-4 h-4" />
            {t.retryBtn}
          </Button>
        </Card>
      )}

      {!loading && !error && !data && (
        <Card variant="surface" className="p-6 text-center space-y-1">
          <p className="font-serif text-xl font-semibold text-wine">
            {t.emptyStateTitle}
          </p>
          <p className="text-sm text-ink/85">{t.emptyStateBody}</p>
        </Card>
      )}

      {!loading && !error && data && data.results.length === 0 && (
        <Card className="p-6 text-center space-y-1">
          <p className="font-serif text-xl font-semibold text-wine">
            {t.noResultsTitle}
          </p>
          <p className="text-sm text-ink/80">{t.noResultsBody}</p>
        </Card>
      )}

      {!loading && !error && data && data.results.length > 0 && (
        <section className="space-y-4">
          {data.results.map((item, idx) => {
            const pct = Math.max(0, Math.min(100, Math.round(item.score * 100)));
            const isFirst = idx === 0;
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: idx * 0.04 }}
              >
                <Card
                  className={`${
                    isFirst ? "p-6 sm:p-7 border-wine/60" : "p-5"
                  } space-y-3`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {isFirst && <Badge variant="wine">{t.bestMatch}</Badge>}
                      <Badge variant="blossom">{item.category}</Badge>
                      <Badge variant="surface">{item.script}</Badge>
                    </div>
                    <span className="text-xs font-semibold text-cherry-text">
                      {pct}%
                    </span>
                  </div>

                  <div className="h-1.5 w-full bg-surface/60 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-cherry rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <h2
                    dir={getTextDirection(item.problem)}
                    className={`font-serif font-semibold text-wine ${
                      isFirst ? "text-2xl sm:text-3xl" : "text-xl"
                    } ${hasArabic(item.problem) ? "font-arabic" : ""}`}
                  >
                    {item.problem}
                  </h2>

                  <div className="pt-1">
                    <span className="text-[11px] uppercase tracking-wider font-semibold text-ink/65">
                      {t.solutionLabel}
                    </span>
                    <p className="mt-0.5 text-sm sm:text-base text-ink leading-relaxed">
                      {item.solution}
                    </p>
                  </div>
                </Card>
              </motion.div>
            );
          })}

          <Card variant="surface" className="p-4">
            <button
              type="button"
              aria-expanded={detailsOpen}
              onClick={() => setDetailsOpen((v) => !v)}
              className="w-full flex items-center justify-between text-sm font-medium text-ink hover:text-wine cursor-pointer"
            >
              <span>{t.techDetails}</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  detailsOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {detailsOpen && (
              <div className="mt-3 pt-3 border-t border-line/50 grid sm:grid-cols-2 gap-3 text-xs text-ink">
                <div>
                  <span className="font-semibold">{t.cleanedQuery}:</span>{" "}
                  <code className="font-mono bg-paper px-1.5 py-0.5 rounded">
                    {data.query_clean}
                  </code>
                </div>
                <div>
                  <span className="font-semibold">{t.timings}:</span>{" "}
                  embed {data.embedding_ms}ms · qdrant {data.qdrant_ms}ms · total{" "}
                  {data.total_ms}ms
                </div>
                <div>
                  <span className="font-semibold">{t.vectorSize}:</span>{" "}
                  {data.vector_size}
                </div>
                <div>
                  <span className="font-semibold">{t.filterUsed}:</span>{" "}
                  {Object.keys(data.filter_used).length > 0
                    ? JSON.stringify(data.filter_used)
                    : t.none}
                </div>
                <div className="sm:col-span-2">
                  <span className="font-semibold">{t.vectorPreview}:</span>
                  <div className="mt-1 font-mono bg-paper p-2 rounded-xl border border-line/60 overflow-x-auto">
                    [{data.embedding_preview.join(", ")}]
                  </div>
                </div>
              </div>
            )}
          </Card>
        </section>
      )}
    </main>
  );
}
