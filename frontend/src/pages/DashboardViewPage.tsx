import React, { useEffect, useState } from 'react';
import { Activity, ArrowRight, BarChart2, Gauge, GitBranch, Target } from 'lucide-react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart,
  Pie, PieChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { apiFetch } from '../lib/api';

interface Scope {
  searches_per_day: { date: string; count: number }[];
  avg_latency_ms: number;
  useful_feedback_share: number;
  low_confidence_share: number;
}
interface HistoryRow {
  id: number;
  query: string;
  query_clean: string;
  top_problem_id: string | null;
  top_score: number | null;
  latency_ms: number | null;
  created_at: string;
}
interface Stats {
  points_count: number;
  collection: string;
  model: string;
  vector_size: number;
  categories_count: number;
}
type Row = Record<string, string>;

const COLORS = ['#6E0F2E', '#C8506E', '#4A6A99', '#D99A3D', '#4C8C7A'];
const AXIS = { fontSize: 11, fill: 'currentColor' };

const short = (model: string) =>
  (model.split('/').pop() || model).replace('paraphrase-multilingual-', '').replace('multilingual-', '');
const pct = (v: number) => `${Math.round(v * 100)}%`;
const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
const percentile = (v: number[], p: number) => {
  if (!v.length) return 0;
  const s = [...v].sort((a, b) => a - b);
  return s[Math.max(0, Math.ceil(p * s.length) - 1)];
};
const scriptOf = (q: string) => {
  const ar = /[\u0600-\u06FF]/.test(q);
  const la = /[a-z]/i.test(q);
  return ar && la ? 'Mixte' : ar ? 'Arabe' : la ? 'Latin' : 'Autre';
};

const Kpi = ({ label, value, hint }: { label: string; value: string; hint: string }) => (
  <div className="glass-pill p-3 rounded-xl">
    <div className="text-[11px] opacity-70">{label}</div>
    <div className="font-serif text-[21px] font-bold text-[#A3244B]">{value}</div>
    <div className="text-[10px] opacity-60">{hint}</div>
  </div>
);

const Section = ({ icon: Icon, title, children }: { icon: React.ElementType; title: string; children: React.ReactNode }) => (
  <div className="glass-card p-5 space-y-4">
    <h2 className="flex items-center gap-2 font-serif text-[17px] font-bold">
      <Icon className="w-4 h-4 text-[#A3244B]" /> {title}
    </h2>
    {children}
  </div>
);

const Chart = ({ title, empty, children }: { title: string; empty: boolean; children: React.ReactElement }) => (
  <div className="min-w-0">
    <h3 className="text-[12.5px] font-semibold mb-2">{title}</h3>
    <div className="h-56">
      {empty ? (
        <div className="h-full grid place-items-center text-[12px] opacity-60">Pas encore de données</div>
      ) : (
        <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
      )}
    </div>
  </div>
);

export const DashboardViewPage: React.FC = () => {
  const [dash, setDash] = useState<{ user: Scope; global: Scope } | null>(null);
  const [bench, setBench] = useState<Row[]>([]);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<{ user: Scope; global: Scope }>('/api/dashboard').catch(() => null),
      apiFetch<Row[]>('/api/benchmarks').catch(() => [] as Row[]),
      apiFetch<{ history: HistoryRow[] }>('/api/history?limit=200').catch(() => ({ history: [] })),
      apiFetch<Stats>('/api/stats').catch(() => null),
    ])
      .then(([d, b, h, s]) => {
        setDash(d);
        setBench(b);
        setHistory(h.history);
        setStats(s);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="glass-card p-6 animate-pulse h-64" />;

  const g = dash?.global;

  // Pertinence (benchmarks/results/quality.csv)
  const quality = bench.filter((r) => r.recall_at_1 !== undefined);
  const overall = quality.filter((r) => r.script === 'all');
  const active = overall.find((r) => r.model === stats?.model);
  const metrics = overall.map((r) => ({
    model: short(r.model),
    'Recall@1': Number(r.recall_at_1),
    'Recall@5': Number(r.recall_at_5),
    MRR: Number(r.mrr),
    'nDCG@10': Number(r.ndcg_at_10),
  }));
  const models = overall.map((r) => r.model);
  const byScript = ['latin', 'arabic', 'mixed'].map((script) => {
    const point: Record<string, string | number> = { script };
    quality.filter((r) => r.script === script).forEach((r) => (point[short(r.model)] = Number(r.mrr)));
    return point;
  });

  // Performance (benchmarks/results/perf.csv)
  const perf = bench.filter((r) => r.p50_ms !== undefined);
  const scales = Array.from(new Set(perf.map((r) => r.num_points))).map((n) => {
    const f = perf.find((r) => r.num_points === n && r.quantization === 'none_fp32');
    const i = perf.find((r) => r.num_points === n && r.quantization === 'int8_always_ram');
    return {
      points: n,
      'FP32 p50': Number(f?.p50_ms), 'FP32 p95': Number(f?.p95_ms),
      'INT8 p50': Number(i?.p50_ms), 'INT8 p95': Number(i?.p95_ms),
      'FP32 Mo': Number(f?.est_vector_ram_mb), 'INT8 Mo': Number(i?.est_vector_ram_mb),
    };
  });

  // Questions de l'utilisateur connecté (200 dernières)
  const timeline = [...history].reverse().map((h, i) => ({
    n: i + 1,
    latence: h.latency_ms,
    score: h.top_score,
  }));
  const latencies = history.flatMap((h) => (h.latency_ms === null ? [] : [h.latency_ms]));
  const scores = history.flatMap((h) => (h.top_score === null ? [] : [h.top_score]));
  const count = (keys: string[]) =>
    Object.entries(keys.reduce<Record<string, number>>((a, k) => ({ ...a, [k]: (a[k] || 0) + 1 }), {}))
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  const scripts = count(history.map((h) => scriptOf(h.query)));
  const topProblems = count(history.flatMap((h) => (h.top_problem_id ? [h.top_problem_id] : []))).slice(0, 6);

  const days = g?.searches_per_day ?? [];
  const total30 = days.reduce((a, d) => a + d.count, 0);
  const cleaned = history.filter((h) => h.query_clean !== h.query).length;

  const flow = [
    { step: '1. Questions', value: String(history.length), hint: 'vos dernières (max 200)' },
    { step: '2. Nettoyage', value: String(cleaned), hint: 'textes modifiés' },
    { step: '3. Embedding', value: stats ? `${stats.vector_size} dim.` : '—', hint: stats ? short(stats.model) : '' },
    { step: '4. Recherche Qdrant', value: stats ? `${stats.points_count} points` : '—', hint: stats ? `${stats.categories_count} catégories` : '' },
    { step: '5. Réponse', value: scores.length ? mean(scores).toFixed(2) : '—', hint: 'score moyen du 1er résultat' },
  ];

  return (
    <div className="space-y-4">
      <div className="glass-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <BarChart2 className="w-5 h-5 text-[#A3244B]" />
          <h1 className="font-serif text-[20px] font-bold">Tableau de bord</h1>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Kpi label="Questions (30 jours)" value={String(total30)} hint="tous les utilisateurs" />
          <Kpi label="Questions par jour actif" value={days.length ? (total30 / days.length).toFixed(1) : '—'} hint={`${days.length} jour(s) actif(s)`} />
          <Kpi label="Latence moyenne" value={g ? `${g.avg_latency_ms} ms` : '—'} hint="globale" />
          <Kpi label="Latence p95" value={latencies.length ? `${Math.round(percentile(latencies, 0.95))} ms` : '—'} hint="vos questions" />
          <Kpi label="Recall@1" value={active ? pct(Number(active.recall_at_1)) : '—'} hint="benchmark, modèle actif" />
          <Kpi label="MRR" value={active ? Number(active.mrr).toFixed(2) : '—'} hint="benchmark, modèle actif" />
          <Kpi label="Faible confiance" value={g ? pct(g.low_confidence_share) : '—'} hint="globale" />
          <Kpi label="Retours utiles" value={g ? pct(g.useful_feedback_share) : '—'} hint="globale (0% si aucun vote)" />
        </div>
      </div>

      <Section icon={GitBranch} title="Parcours de la donnée">
        <div className="flex flex-col md:flex-row md:items-stretch gap-2">
          {flow.map((f, i) => (
            <React.Fragment key={f.step}>
              {i > 0 && <ArrowRight className="w-4 h-4 self-center shrink-0 rotate-90 md:rotate-0 opacity-50" />}
              <div className="glass-pill rounded-xl p-3 flex-1 min-w-0">
                <div className="text-[11px] opacity-70">{f.step}</div>
                <div className="font-serif text-[17px] font-bold text-[#A3244B]">{f.value}</div>
                <div className="text-[10px] opacity-60 break-words">{f.hint}</div>
              </div>
            </React.Fragment>
          ))}
        </div>
      </Section>

      <Section icon={Target} title="Pertinence du modèle">
        <div className="grid xl:grid-cols-2 gap-5">
          <Chart title="Qualité par modèle (0 à 1)" empty={!metrics.length}>
            <BarChart data={metrics}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="model" tick={AXIS} />
              <YAxis domain={[0, 1]} tick={AXIS} />
              <Tooltip /><Legend />
              {['Recall@1', 'Recall@5', 'MRR', 'nDCG@10'].map((k, i) => (
                <Bar key={k} dataKey={k} fill={COLORS[i]} />
              ))}
            </BarChart>
          </Chart>
          <Chart title="MRR par type d'écriture" empty={!models.length}>
            <RadarChart data={byScript}>
              <PolarGrid opacity={0.3} />
              <PolarAngleAxis dataKey="script" tick={AXIS} />
              <PolarRadiusAxis domain={[0, 1]} tick={false} axisLine={false} />
              {models.map((m, i) => (
                <Radar key={m} dataKey={short(m)} stroke={COLORS[i]} fill={COLORS[i]} fillOpacity={0.12} />
              ))}
              <Tooltip /><Legend />
            </RadarChart>
          </Chart>
        </div>
        {overall[0] && (
          <p className="text-[11px] opacity-60">
            Benchmark sur {overall[0].num_queries} questions seulement : résultats indicatifs.
          </p>
        )}
      </Section>

      <Section icon={Gauge} title="Latence et performance">
        <div className="grid xl:grid-cols-2 gap-5">
          <Chart title="Latence de vos questions (ms)" empty={!latencies.length}>
            <LineChart data={timeline}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="n" tick={AXIS} />
              <YAxis tick={AXIS} />
              <Tooltip />
              <Line dataKey="latence" stroke={COLORS[0]} strokeWidth={2} />
            </LineChart>
          </Chart>
          <Chart title="Score du 1er résultat, question par question" empty={!scores.length}>
            <LineChart data={timeline}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="n" tick={AXIS} />
              <YAxis tick={AXIS} />
              <Tooltip />
              <Line dataKey="score" stroke={COLORS[2]} strokeWidth={2} />
            </LineChart>
          </Chart>
          <Chart title="Benchmark : latence FP32 / INT8 (ms)" empty={!scales.length}>
            <BarChart data={scales}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="points" tick={AXIS} />
              <YAxis tick={AXIS} />
              <Tooltip /><Legend />
              {['FP32 p50', 'FP32 p95', 'INT8 p50', 'INT8 p95'].map((k, i) => (
                <Bar key={k} dataKey={k} fill={COLORS[i]} />
              ))}
            </BarChart>
          </Chart>
          <Chart title="Benchmark : mémoire des vecteurs (Mo)" empty={!scales.length}>
            <BarChart data={scales}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="points" tick={AXIS} />
              <YAxis tick={AXIS} />
              <Tooltip /><Legend />
              <Bar dataKey="FP32 Mo" fill={COLORS[0]} />
              <Bar dataKey="INT8 Mo" fill={COLORS[1]} />
            </BarChart>
          </Chart>
        </div>
      </Section>

      <Section icon={Activity} title="Questions posées">
        <div className="grid xl:grid-cols-3 gap-5">
          <Chart title="Questions par jour (global)" empty={!days.length}>
            <AreaChart data={days}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="date" tick={AXIS} />
              <YAxis allowDecimals={false} tick={AXIS} />
              <Tooltip />
              <Area dataKey="count" name="questions" stroke={COLORS[0]} fill={COLORS[0]} fillOpacity={0.2} dot />
            </AreaChart>
          </Chart>
          <Chart title="Écriture de vos questions" empty={!scripts.length}>
            <PieChart>
              <Pie data={scripts} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75}>
                {scripts.map((s, i) => <Cell key={s.name} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip /><Legend />
            </PieChart>
          </Chart>
          <Chart title="Problèmes les plus trouvés" empty={!topProblems.length}>
            <BarChart data={topProblems} layout="vertical">
              <XAxis type="number" allowDecimals={false} tick={AXIS} />
              <YAxis type="category" dataKey="name" width={90} tick={AXIS} />
              <Tooltip />
              <Bar dataKey="value" name="fois" fill={COLORS[1]} />
            </BarChart>
          </Chart>
        </div>
      </Section>
    </div>
  );
};
