import { useState } from "react";
import { motion } from "framer-motion";
import { Search, Sparkles } from "lucide-react";

import { ArchFrame } from "../components/ui/ArchFrame";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { CherryBranch } from "../components/ui/CherryBranch";
import { Input } from "../components/ui/Input";
import { Tabs } from "../components/ui/Tabs";
import { getTextDirection, hasArabic } from "../utils/rtl";

const TOKENS = [
  { name: "bg", hex: "#DCE6F1", role: "Dusty powder-blue wall" },
  { name: "surface", hex: "#B9CBE0", role: "Elevated panel" },
  { name: "paper", hex: "#F6F1EC", role: "Editorial card" },
  { name: "line", hex: "#7F9BBE", role: "1px hairline border" },
  { name: "ink", hex: "#26364A", role: "Primary text (9.73:1 on bg)" },
  { name: "wine", hex: "#6B1020", role: "Door & heading accent" },
  { name: "cherry", hex: "#C8102E", role: "Primary CTA (5.24:1 w/ paper)" },
  { name: "cherry-text", hex: "#9E0B24", role: "AA-safe red text on surface" },
  { name: "blossom", hex: "#E8A0AA", role: "Soft floral highlight" },
];

export function DesignPage() {
  const [sampleQuery, setSampleQuery] = useState("الويفي كيتقطع بزاف");
  const [activeTab, setActiveTab] = useState("all");

  return (
    <main className="max-w-5xl mx-auto px-6 py-10 space-y-10">
      <motion.header
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="relative"
      >
        <CherryBranch className="w-44 h-24 absolute -top-4 right-0 opacity-90" />
        <Badge variant="blossom">Design System / /design</Badge>
        <h1 className="mt-3 font-serif text-4xl md:text-5xl font-semibold text-wine tracking-tight">
          Darija Tech Support
        </h1>
        <p className="mt-2 max-w-2xl text-ink/85">
          Editorial palette inspired by dusty powder-blue walls, cherry-wine doors,
          arched frames, and magazine typography.
        </p>
      </motion.header>

      <section className="space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-ink">Color Tokens</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {TOKENS.map((t) => (
            <Card key={t.name} className="p-3">
              <div
                className="h-12 w-full rounded-xl border border-line/50"
                style={{ backgroundColor: t.hex }}
              />
              <div className="mt-2 text-xs font-semibold text-ink">{t.name}</div>
              <div className="text-[11px] font-mono text-ink/75">{t.hex}</div>
              <div className="text-[11px] text-ink/70 mt-0.5">{t.role}</div>
            </Card>
          ))}
        </div>
      </section>

      <section className="grid md:grid-cols-2 gap-6 items-start">
        <ArchFrame className="p-8 pt-12 space-y-4">
          <Badge variant="wine">ArchFrame</Badge>
          <h3 className="font-serif text-2xl font-semibold text-wine">
            Search in Moroccan Darija
          </h3>
          <Input
            label="Auto-RTL Input (Latin / Arabic / Mixed)"
            value={sampleQuery}
            onChange={(e) => setSampleQuery(e.target.value)}
            placeholder="lwifi kayt9ta3..."
          />
          <p
            dir={getTextDirection(sampleQuery)}
            className={`text-sm text-ink/80 ${
              hasArabic(sampleQuery) ? "font-arabic" : "font-sans"
            }`}
          >
            Preview ({getTextDirection(sampleQuery).toUpperCase()}): {sampleQuery}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button variant="primary">
              <Search className="w-4 h-4" /> Search
            </Button>
            <Button variant="wine">
              <Sparkles className="w-4 h-4" /> Wine CTA
            </Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
          </div>
        </ArchFrame>

        <Card className="p-6 space-y-5">
          <h3 className="font-serif text-2xl font-semibold text-ink">
            Tabs, Badges &amp; Typography
          </h3>
          <Tabs
            items={[
              { id: "all", label: "All Scripts" },
              { id: "latin", label: "Latin (3/7/9)" },
              { id: "arabic", label: "Arabic" },
              { id: "mixed", label: "Mixed" },
            ]}
            activeId={activeTab}
            onChange={setActiveTab}
          />
          <div className="flex flex-wrap gap-2">
            <Badge variant="neutral">Neutral</Badge>
            <Badge variant="wine">Wine</Badge>
            <Badge variant="blossom">Blossom</Badge>
            <Badge variant="surface">Surface</Badge>
          </div>
          <div className="space-y-2 border-t border-line/50 pt-4">
            <p className="font-serif text-xl text-wine">
              Cormorant Garamond — Editorial Headings
            </p>
            <p className="font-sans text-sm text-ink">
              DM Sans — Crisp technical solutions &amp; UI controls.
            </p>
            <p dir="rtl" className="font-arabic text-base text-ink">
              Cairo — الدعم التقني بالدارجة المغربية
            </p>
          </div>
        </Card>
      </section>
    </main>
  );
}
