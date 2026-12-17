import React, { useEffect, useState } from 'react';
import { Info, ArrowRight } from 'lucide-react';
import { apiFetch } from '../lib/api';

interface LastSearch {
  query: string;
  query_clean: string;
  top_score: number | null;
}

export const AboutPage: React.FC = () => {
  const [lastSearch, setLastSearch] = useState<LastSearch | null>(null);

  useEffect(() => {
    apiFetch<{ history: LastSearch[] }>('/api/history?limit=1')
      .then((res) => {
        if (res.history && res.history.length > 0) {
          setLastSearch(res.history[0]);
        }
      })
      .catch(() => {});
  }, []);

  const steps = [
    {
      title: '1. Texte',
      desc: lastSearch ? `Votre requête : « ${lastSearch.query} »` : 'Question en darija, français ou arabe.',
    },
    {
      title: '2. Nettoyage',
      desc: lastSearch ? `Normalisation : « ${lastSearch.query_clean} »` : 'Suppression du bruit et normalisation.',
    },
    {
      title: '3. Embedding',
      desc: 'Encodage en vecteur dense multilingue (384 dimensions).',
    },
    {
      title: '4. Qdrant HNSW + cosinus',
      desc: lastSearch?.top_score != null
        ? `Recherche vectorielle (score max : ${Math.round(lastSearch.top_score * 100)}%).`
        : 'Recherche des plus proches voisins par similarité cosinus.',
    },
    {
      title: '5. Résultat + payload',
      desc: 'Restitution de la fiche complète stockée dans le payload.',
    },
  ];

  return (
    <div className="glass-card p-5 space-y-5">
      <div className="flex items-center gap-2 pb-3 border-b border-current/10">
        <Info className="w-5 h-5 text-[#6E0F2E]" />
        <h1 className="font-serif text-[20px] font-bold">Comment ça marche</h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {steps.map((s, idx) => (
          <div key={s.title} className="glass-pill p-3.5 rounded-xl relative">
            <div className="text-[12.5px] font-bold text-[#6E0F2E]">{s.title}</div>
            <p className="text-[11.5px] opacity-80 mt-1">{s.desc}</p>
            {idx < steps.length - 1 && (
              <ArrowRight className="hidden lg:block w-3.5 h-3.5 opacity-40 absolute -right-2.5 top-1/2 -translate-y-1/2" />
            )}
          </div>
        ))}
      </div>

      <div className="bg-[#6E0F2E]/10 border border-[#6E0F2E]/25 rounded-xl p-3.5 text-[12.5px] font-medium text-[#6E0F2E]">
        Le vecteur n&apos;est jamais reconverti en texte : le texte est stocké dans le payload.
      </div>

      <div className="space-y-1.5 text-[12px] opacity-80">
        <h2 className="font-serif text-[16px] font-bold opacity-100">Limites connues</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Jeu de test humain encore restreint pour l&apos;évaluation de bout en bout.</li>
          <li>Présence de données synthétiques dans la base de connaissances.</li>
          <li>Couverture variable selon les orthographes de la darija en script latin (arabizi).</li>
        </ul>
      </div>
    </div>
  );
};
