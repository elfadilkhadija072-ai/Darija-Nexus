import React, { useEffect, useState } from 'react';
import { Heart, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';

interface FavoriteItem {
  problem_id: string;
  created_at: string;
}

export const FavoritesPage: React.FC = () => {
  const [items, setItems] = useState<FavoriteItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ favorites: FavoriteItem[] }>('/api/favorites')
      .then((res) => setItems(res.favorites || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleRemove = async (problemId: string) => {
    setItems((prev) => prev.filter((f) => f.problem_id !== problemId));
    await apiFetch(`/api/favorites/${problemId}`, { method: 'DELETE' }).catch(() => {});
  };

  return (
    <div className="glass-card p-5 space-y-4">
      <div className="flex items-center gap-2 pb-3 border-b border-current/10">
        <Heart className="w-5 h-5 text-[#6E0F2E]" />
        <h1 className="font-serif text-[20px] font-bold">Favoris</h1>
      </div>

      {loading ? (
        <div className="h-20 bg-current/10 rounded animate-pulse" />
      ) : items.length === 0 ? (
        <p className="text-[13px] opacity-70 py-6 text-center">
          Aucun favori enregistré. Ajoutez une solution depuis la recherche.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {items.map((fav) => (
            <div
              key={fav.problem_id}
              className="glass-pill p-3.5 rounded-xl flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-[13px] font-semibold truncate">
                  Fiche #{fav.problem_id}
                </div>
                <div className="text-[11px] opacity-65">
                  {new Date(fav.created_at).toLocaleDateString()}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleRemove(fav.problem_id)}
                aria-label="Retirer des favoris"
                className="p-1.5 rounded-lg hover:bg-[#6E0F2E]/10 text-[#6E0F2E] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
