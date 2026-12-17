import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  getBenchmarks,
  getStats,
  type BenchmarkRow,
  type StatsResponse,
} from "../api/client";
import { Card } from "../components/ui/Card";
import { useAppContext } from "../context/SearchContext";
import { DICT } from "../i18n";

export function BenchmarksPage() {
  const { lang } = useAppContext();
  const t = DICT[lang];

  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [rows, setRows] = useState<BenchmarkRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    Promise.allSettled([
      getStats(controller.signal),
      getBenchmarks(controller.signal),
    ])
      .then(([statsRes, benchRes]) => {
        if (statsRes.status === "fulfilled") setStats(statsRes.value);
        if (benchRes.status === "fulfilled") setRows(benchRes.value);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const qualityData = rows
    .filter((r) => r.recall_at_1 !== undefined && r.script === "all")
    .map((r) => ({
      model: r.model.split("/").pop() || r.model,
      Recall1: Number(r.recall_at_1),
      Recall5: Number(r.recall_at_5),
      MRR: Number(r.mrr),
      nDCG10: Number(r.ndcg_at_10),
    }));

  const perfRows = rows.filter((r) => r.p50_ms !== undefined);
  const latencyByScale = Array.from(
    new Set(perfRows.map((r) => r.num_points))
  ).map((scale) => {
    const fp32 = perfRows.find(
      (r) => r.num_points === scale && r.quantization === "none_fp32"
    );
    const int8 = perfRows.find(
      (r) => r.num_points === scale && r.quantization === "int8_always_ram"
    );
    return {
      scale: `${scale}`,
      fp32_p50: fp32 ? Number(fp32.p50_ms) : 0,
      fp32_p95: fp32 ? Number(fp32.p95_ms) : 0,
      int8_p50: int8 ? Number(int8.p50_ms) : 0,
      int8_p95: int8 ? Number(int8.p95_ms) : 0,
      fp32_ram: fp32 ? Number(fp32.est_vector_ram_mb) : 0,
      int8_ram: int8 ? Number(int8.est_vector_ram_mb) : 0,
    };
  });

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <header className="space-y-2">
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-wine">
          {t.benchTitle}
        </h1>
        <p className="text-sm sm:text-base text-ink/85">{t.benchSubtitle}</p>
      </header>

      {stats && (
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card className="p-4">
            <div className="text-xs text-ink/70">{t.statsPoints}</div>
            <div className="font-serif text-2xl font-semibold text-wine">
              {stats.points_count}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-ink/70">{t.statsCollection}</div>
            <div className="font-mono text-sm font-semibold text-ink mt-1">
              {stats.collection}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-ink/70">{t.statsDim}</div>
            <div className="font-serif text-2xl font-semibold text-ink">
              {stats.vector_size}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-ink/70">{t.statsModel}</div>
            <div className="font-mono text-xs text-ink mt-1 break-all">
              {stats.model.split("/").pop()}
            </div>
          </Card>
        </section>
      )}

      {!loading && qualityData.length === 0 && latencyByScale.length === 0 && (
        <Card variant="surface" className="p-8 text-center space-y-2">
          <h2 className="font-serif text-2xl font-semibold text-wine">
            {t.benchEmptyTitle}
          </h2>
          <p className="text-sm text-ink/85 font-mono">{t.benchEmptyBody}</p>
        </Card>
      )}

      {qualityData.length > 0 && (
        <Card className="p-5 sm:p-6 space-y-4">
          <h2 className="font-serif text-2xl font-semibold text-ink">
            {t.qualityChartTitle}
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={qualityData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#7F9BBE" opacity={0.35} />
                <XAxis dataKey="model" stroke="#26364A" fontSize={12} />
                <YAxis domain={[0, 1]} stroke="#26364A" fontSize={12} />
                <Tooltip />
                <Legend />
                <Bar dataKey="Recall1" fill="#C8102E" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Recall5" fill="#6B1020" radius={[6, 6, 0, 0]} />
                <Bar dataKey="MRR" fill="#26364A" radius={[6, 6, 0, 0]} />
                <Bar dataKey="nDCG10" fill="#7F9BBE" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {latencyByScale.length > 0 && (
        <div className="grid md:grid-cols-2 gap-6">
          <Card className="p-5 sm:p-6 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              {t.latencyChartTitle}
            </h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={latencyByScale}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#7F9BBE" opacity={0.35} />
                  <XAxis dataKey="scale" stroke="#26364A" fontSize={12} />
                  <YAxis stroke="#26364A" fontSize={12} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="fp32_p50" stroke="#26364A" strokeWidth={2} />
                  <Line type="monotone" dataKey="fp32_p95" stroke="#7F9BBE" strokeWidth={2} strokeDasharray="4 4" />
                  <Line type="monotone" dataKey="int8_p50" stroke="#C8102E" strokeWidth={2} />
                  <Line type="monotone" dataKey="int8_p95" stroke="#6B1020" strokeWidth={2} strokeDasharray="4 4" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5 sm:p-6 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              {t.memoryChartTitle}
            </h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={latencyByScale}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#7F9BBE" opacity={0.35} />
                  <XAxis dataKey="scale" stroke="#26364A" fontSize={12} />
                  <YAxis stroke="#26364A" fontSize={12} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="fp32_ram" name="FP32 (MB)" fill="#26364A" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="int8_ram" name="INT8 (MB)" fill="#C8102E" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}
    </main>
  );
}
