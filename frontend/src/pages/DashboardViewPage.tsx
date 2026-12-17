import React, { useEffect, useState } from 'react';
import { BarChart2 } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch } from '../lib/api';

interface DashboardScope {
  searches_per_day: { date: string; count: number }[];
  top_categories: { category: string; count: number }[];
  avg_latency_ms: number;
  useful_feedback_share: number;
  low_confidence_share: number;
}

interface DashboardResponse {
  user: DashboardScope;
  global: DashboardScope;
}

export const DashboardViewPage: React.FC = () => {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [benchmarks, setBenchmarks] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<DashboardResponse>('/api/dashboard').catch(() => null),
      apiFetch<Record<string, unknown>[]>('/api/benchmarks').catch(() => []),
    ])
      .then(([dash, bench]) => {
        setData(dash);
        setBenchmarks(Array.isArray(bench) ? bench : []);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="glass-card p-6 animate-pulse h-64" />
    );
  }

  const g = data?.global;
  const hasSearches = (g?.searches_per_day?.length ?? 0) > 0;

  return (
    <div className="space-y-4">
      <div className="glass-card p-5">
        <div className="flex items-center gap-2 pb-3 border-b border-current/10">
          <BarChart2 className="w-5 h-5 text-[#6E0F2E]" />
          <h1 className="font-serif text-[20px] font-bold">Tableau de bord</h1>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
          <div className="glass-pill p-3.5 rounded-xl">
            <div className="text-[11px] opacity-70">Latence moyenne</div>
            <div className="font-serif text-[22px] font-bold text-[#6E0F2E]">
              {g ? `${g.avg_latency_ms} ms` : '—'}
            </div>
          </div>
          <div className="glass-pill p-3.5 rounded-xl">
            <div className="text-[11px] opacity-70">Part de retours utiles</div>
            <div className="font-serif text-[22px] font-bold text-[#6E0F2E]">
              {g ? `${Math.round(g.useful_feedback_share * 100)}%` : '—'}
            </div>
          </div>
          <div className="glass-pill p-3.5 rounded-xl">
            <div className="text-[11px] opacity-70">Part faible confiance</div>
            <div className="font-serif text-[22px] font-bold text-[#6E0F2E]">
              {g ? `${Math.round(g.low_confidence_share * 100)}%` : '—'}
            </div>
          </div>
        </div>

        <div className="mt-5">
          <h2 className="text-[13px] font-semibold mb-2">Recherches par jour (30 derniers jours)</h2>
          {!hasSearches ? (
            <div className="py-8 text-center text-[12.5px] opacity-70">
              Aucune recherche enregistrée pour le moment.
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={g?.searches_per_day || []}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="#6E0F2E"
                    fill="#6E0F2E"
                    fillOpacity={0.2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="glass-card p-5">
        <h2 className="font-serif text-[17px] font-bold mb-2">
          Benchmarks qualité & latence
        </h2>
        {benchmarks.length === 0 ? (
          <p className="text-[12.5px] opacity-75">
            Aucun résultat de benchmark disponible. Exécutez{' '}
            <code className="px-1.5 py-0.5 rounded bg-black/10 text-[11.5px]">
              python -m benchmarks.evaluate
            </code>{' '}
            pour générer les métriques.
          </p>
        ) : (
          <div className="text-[12px] opacity-85">
            {benchmarks.length} entrées chargées depuis <code className="text-[11px]">/api/benchmarks</code>.
          </div>
        )}
      </div>
    </div>
  );
};
