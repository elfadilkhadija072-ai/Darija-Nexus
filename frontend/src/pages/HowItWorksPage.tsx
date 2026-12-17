import { motion } from "framer-motion";
import { Info } from "lucide-react";

import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { useAppContext } from "../context/SearchContext";
import { DICT } from "../i18n";
import { getTextDirection } from "../utils/rtl";

export function HowItWorksPage() {
  const { lang, lastRawQuery, lastSearch } = useAppContext();
  const t = DICT[lang];

  const topHit = lastSearch?.results[0];

  const steps = [
    {
      title: t.step1Title,
      desc: t.step1Desc,
      live: lastRawQuery || null,
    },
    {
      title: t.step2Title,
      desc: t.step2Desc,
      live: lastSearch ? lastSearch.query_clean : null,
    },
    {
      title: t.step3Title,
      desc: t.step3Desc,
      live: lastSearch
        ? `${lastSearch.vector_size}d (${lastSearch.embedding_ms}ms) → [${lastSearch.embedding_preview
            .slice(0, 4)
            .join(", ")}, ...]`
        : null,
    },
    {
      title: t.step4Title,
      desc: t.step4Desc,
      live: lastSearch
        ? `Qdrant ${lastSearch.qdrant_ms}ms (${lastSearch.results.length} hits)`
        : null,
    },
    {
      title: t.step5Title,
      desc: t.step5Desc,
      live: topHit
        ? `${Math.round(topHit.score * 100)}% — ${topHit.category} : ${topHit.problem}`
        : null,
    },
  ];

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <header className="space-y-2">
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-wine">
          {t.howTitle}
        </h1>
        <p className="text-sm sm:text-base text-ink/85">{t.howSubtitle}</p>
        {!lastSearch && (
          <p className="text-xs text-ink/70 italic">{t.howNoLastSearch}</p>
        )}
      </header>

      <div className="space-y-3">
        {steps.map((step, idx) => (
          <motion.div
            key={step.title}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, delay: idx * 0.05 }}
          >
            <Card className="p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-xl font-semibold text-wine">
                  {step.title}
                </h2>
                <Badge variant="surface">0{idx + 1}</Badge>
              </div>
              <p className="text-sm text-ink/90">{step.desc}</p>
              {step.live && (
                <div
                  dir={getTextDirection(step.live)}
                  className="mt-1 px-3 py-2 rounded-xl bg-surface/50 border border-line/60 font-mono text-xs text-ink overflow-x-auto"
                >
                  {step.live}
                </div>
              )}
            </Card>
          </motion.div>
        ))}
      </div>

      <Card variant="surface" className="p-5 border-wine/50 flex items-start gap-3">
        <Info className="w-5 h-5 text-wine shrink-0 mt-0.5" />
        <p className="text-sm font-medium text-wine">{t.howCallout}</p>
      </Card>

      <Card className="p-6 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-serif text-lg font-semibold text-ink">
            2D Vector Space
          </span>
          <Badge variant="blossom">{t.howSchemaLabel}</Badge>
        </div>
        <svg
          viewBox="0 0 420 180"
          className="w-full max-w-md mx-auto block"
          role="img"
          aria-label={t.howSchemaLabel}
        >
          <line x1="30" y1="150" x2="390" y2="150" stroke="#7F9BBE" strokeWidth="1.5" />
          <line x1="30" y1="150" x2="30" y2="20" stroke="#7F9BBE" strokeWidth="1.5" />
          <circle cx="150" cy="65" r="36" fill="#E8A0AA" fillOpacity="0.28" stroke="#C8102E" strokeDasharray="4 3" />
          <circle cx="145" cy="68" r="6" fill="#C8102E" />
          <text x="156" y="64" fontSize="11" fill="#6B1020" fontWeight="600">
            query: wifi tay9ta3
          </text>
          <circle cx="165" cy="82" r="5" fill="#26364A" />
          <text x="174" y="86" fontSize="10" fill="#26364A">
            Wi-Fi déconnecté
          </text>
          <circle cx="315" cy="118" r="5" fill="#7F9BBE" />
          <text x="278" y="135" fontSize="10" fill="#26364A">
            batterie faible
          </text>
        </svg>
      </Card>
    </main>
  );
}
