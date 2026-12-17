import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, Trash2, Search } from 'lucide-react';
import { apiFetch } from '../lib/api';

interface HistoryItem {
  id: number;
  query: string;
  query_clean: string;
  top_problem_id: string | null;
  top_score: number | null;
  latency_ms: number | null;
  created_at: string;
}

export const HistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);

  const load = () => {
    setLoading(true);
    apiFetch<{ history: HistoryItem[] }>('/api/history?limit=50')
      .then((res) => setItems(res.history || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleDeleteOne = async (id: number) => {
    setItems((prev) => prev.filter((x) => x.id !== id));
    await apiFetch(`/api/history/${id}`, { method: 'DELETE' }).catch(() => load());
  };

  const handleClearAll = async () => {
    setConfirmClear(false);
    setItems([]);
    await apiFetch('/api/history', { method: 'DELETE' }).catch(() => load());
  };

  return (
    <div className="glass-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-current/10">
        <div className="flex items-center gap-2">
          <Clock className="w-5 h-5 text-[#6E0F2E]" />
          <h1 className="font-serif text-[20px] font-bold">Historique des recherches</h1>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="text-[12px] text-[#6E0F2E] font-medium hover:underline cursor-pointer"
          >
            Tout effacer
          </button>
        )}
      </div>

      {confirmClear && (
        <div className="bg-[#6E0F2E]/10 border border-[#6E0F2E]/25 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
          <span>Voulez-vous vraiment supprimer tout votre historique ?</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="glass-pill px-3 py-1 rounded-full text-[11.5px] cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="bg-[#6E0F2E] text-white px-3 py-1 rounded-full text-[11.5px] cursor-pointer"
            >
              Confirmer
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-2 animate-pulse">
          <div className="h-10 bg-current/10 rounded" />
          <div className="h-10 bg-current/10 rounded" />
        </div>
      ) : items.length === 0 ? (
        <p className="text-[13px] opacity-70 py-6 text-center">
          Aucune recherche enregistrée pour le moment.
        </p>
      ) : (
        <ul className="divide-y divide-current/10">
          {items.map((item) => (
            <li
              key={item.id}
              className="py-2.5 flex items-center justify-between gap-3"
            >
              <button
                type="button"
                onClick={() => navigate(`/search?q=${encodeURIComponent(item.query)}`)}
                className="flex-1 text-left min-w-0 cursor-pointer group"
              >
                <div className="flex items-center gap-2">
                  <Search className="w-3.5 h-3.5 text-[#6E0F2E] shrink-0" />
                  <span className="text-[13px] font-semibold group-hover:text-[#6E0F2E] truncate">
                    {item.query}
                  </span>
                </div>
                <div className="text-[11px] opacity-65 mt-0.5 flex flex-wrap gap-3">
                  <span>{new Date(item.created_at).toLocaleString()}</span>
                  {item.top_score !== null && (
                    <span>Score : {Math.round(item.top_score * 100)}%</span>
                  )}
                </div>
              </button>
              <button
                type="button"
                onClick={() => handleDeleteOne(item.id)}
                aria-label="Supprimer cette entrée"
                className="p-1.5 rounded-lg hover:bg-[#6E0F2E]/10 text-[#6E0F2E] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
