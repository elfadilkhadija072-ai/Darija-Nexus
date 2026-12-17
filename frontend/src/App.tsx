import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import {
  Sun,
  Moon,
  ChevronDown,
  Search,
  Sparkles,
  Globe,
  Zap,
  Gem,
  Rocket,
  SlidersHorizontal,
  Lightbulb,
  Bookmark,
  ThumbsUp,
  ThumbsDown,
  ArrowRight,
  Headphones,
  CheckCircle2,
  Wifi,
  LogOut,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { CherryBlossomDecor } from './components/CherryBlossomDecor';
import { SupportModal } from './components/SupportModal';
import { AuthProvider, ProtectedRoute, useAuth } from './context/AuthContext';
import { DICT, Lang } from './i18n';
import { apiFetch, ApiError } from './lib/api';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

const HistoryPage = lazy(() =>
  import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage }))
);
const FavoritesPage = lazy(() =>
  import('./pages/FavoritesPage').then((m) => ({ default: m.FavoritesPage }))
);
const DashboardViewPage = lazy(() =>
  import('./pages/DashboardViewPage').then((m) => ({ default: m.DashboardViewPage }))
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);

interface SearchResultItem {
  id: string;
  problem_id: string;
  score: number;
  category: string;
  title?: string;
  problem: string;
  solution: string;
  steps: string[];
  is_favorite: boolean;
}

interface SearchApiResponse {
  search_id: number;
  confidence: 'high' | 'low';
  results: SearchResultItem[];
}

interface SimilarItem {
  problem_id: string;
  score: number;
  category: string;
  title: string;
  problem: string;
  solution: string;
  steps: string[];
  is_favorite: boolean;
}

function CategoryImage({ category }: { category: string }) {
  const [failed, setFailed] = useState(false);
  const slug = category.toLowerCase().replace(/[^a-z0-9_-]/g, '');

  if (failed || !slug) {
    return (
      <div className="w-full h-[145px] rounded-[10px] border border-white/80 bg-[#DCE3F2]/70 flex items-center justify-center text-[#6E0F2E]">
        <Wifi className="w-10 h-10 opacity-70" />
      </div>
    );
  }

  return (
    <img
      src={`/categories/${slug}.webp`}
      alt={category}
      onError={() => setFailed(true)}
      className="w-full h-[145px] object-cover rounded-[10px] border border-white/80 shadow-sm"
    />
  );
}

function MainShell({ page = 'home' }: { page?: 'home' | 'search' | 'dashboard' | 'history' | 'favorites' | 'about' }) {
  const { user, logout, updatePreferences } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(() => searchParams.get('q') || '');
  const [examples, setExamples] = useState<string[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [pointsCount, setPointsCount] = useState<number | null>(null);

  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedScript, setSelectedScript] = useState('');

  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [searchId, setSearchId] = useState<number | null>(null);
  const [confidence, setConfidence] = useState<'high' | 'low' | null>(null);
  const [expandedIndex, setExpandedIndex] = useState(0);
  const [similar, setSimilar] = useState<SimilarItem[]>([]);

  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackGiven, setFeedbackGiven] = useState<'up' | 'down' | null>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [supportModal, setSupportModal] = useState<{
    open: boolean;
    kind: 'help' | 'missing_problem';
  }>({ open: false, kind: 'help' });

  const abortRef = useRef<AbortController | null>(null);

  const lang: Lang = (user?.language as Lang) || 'fr';
  const isDark = user?.theme === 'dark';
  const t = DICT[lang] || DICT.fr;

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  useEffect(() => {
    apiFetch<{ points_count: number }>('/api/stats', { skipAuthRedirect: true })
      .then((s) => setPointsCount(s.points_count))
      .catch(() => {});
    apiFetch<{ examples: string[] }>('/api/examples', { skipAuthRedirect: true })
      .then((e) => setExamples(e.examples || []))
      .catch(() => {});
    apiFetch<{ categories: string[] }>('/api/categories', { skipAuthRedirect: true })
      .then((c) => setCategories(c.categories || []))
      .catch(() => {});
  }, []);

  const runSearch = useCallback(
    async (qText: string, cat = selectedCategory, scr = selectedScript) => {
      const trimmed = qText.trim();
      if (!trimmed) return;
      if (page === 'search') {
        setSearchParams({ q: trimmed }, { replace: true });
      }

      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setHasSearched(true);
      setErrorMsg(null);
      setFeedbackGiven(null);
      setExpandedIndex(0);

      try {
        const res = await apiFetch<SearchApiResponse>('/api/search', {
          method: 'POST',
          signal: controller.signal,
          body: JSON.stringify({
            query: trimmed,
            limit: 5,
            category: cat || null,
            script: scr || null,
          }),
        });
        setResults(res.results || []);
        setSearchId(res.search_id);
        setConfidence(res.confidence);

        if (res.results && res.results.length > 0) {
          const topId = res.results[0].problem_id;
          apiFetch<{ similar: SimilarItem[] }>(`/api/problems/${topId}/similar?limit=4`)
            .then((s) => setSimilar(s.similar || []))
            .catch(() => setSimilar([]));
        } else {
          setSimilar([]);
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setErrorMsg(
          err instanceof ApiError ? err.message : 'Erreur réseau lors de la recherche.'
        );
      } finally {
        setLoading(false);
      }
    },
    [selectedCategory, selectedScript]
  );

  const handleToggleFavorite = async (problemId: string, currentlyFav: boolean) => {
    setResults((prev) =>
      prev.map((r) => (r.problem_id === problemId ? { ...r, is_favorite: !currentlyFav } : r))
    );
    try {
      if (currentlyFav) {
        await apiFetch(`/api/favorites/${problemId}`, { method: 'DELETE' });
      } else {
        await apiFetch('/api/favorites', {
          method: 'POST',
          body: JSON.stringify({ problem_id: problemId }),
        });
      }
    } catch {
      setResults((prev) =>
        prev.map((r) => (r.problem_id === problemId ? { ...r, is_favorite: currentlyFav } : r))
      );
    }
  };

  const handleFeedback = async (problemId: string, useful: boolean) => {
    if (feedbackGiven || searchId === null) return;
    setFeedbackGiven(useful ? 'up' : 'down');
    try {
      await apiFetch('/api/feedback', {
        method: 'POST',
        body: JSON.stringify({ search_id: searchId, problem_id: problemId, useful }),
      });
    } catch {
      setFeedbackGiven(null);
    }
  };

  const handleOpenSimilar = async (problemId: string) => {
    try {
      const p = await apiFetch<SearchResultItem>(`/api/problems/${problemId}`);
      setResults([{ ...p, score: 1 }]);
      setExpandedIndex(0);
      setHasSearched(true);
      setConfidence('high');
    } catch {
      // ignore
    }
  };

  const handleToggleTheme = () => {
    updatePreferences({ theme: isDark ? 'light' : 'dark' }).catch(() => {});
  };

  const handleChangeLang = (newLang: Lang) => {
    updatePreferences({ language: newLang }).catch(() => {});
  };

  const featureCards = [
    {
      id: 'multilingual',
      title: t.feat1Title,
      subtitle: t.feat1Sub,
      icon: <Globe className="w-5 h-5 text-[#6E0F2E]" />,
    },
    {
      id: 'semantic',
      title: t.feat2Title,
      subtitle: t.feat2Sub,
      icon: <Zap className="w-5 h-5 text-[#6E0F2E]" />,
    },
    {
      id: 'recommendations',
      title: t.feat3Title,
      subtitle: t.feat3Sub,
      icon: <Gem className="w-5 h-5 text-[#6E0F2E]" />,
    },
    {
      id: 'fast',
      title: t.feat4Title,
      subtitle: t.feat4Sub,
      icon: <Rocket className="w-5 h-5 text-[#6E0F2E]" />,
    },
  ];

  const initial = user?.name ? user.name.charAt(0).toUpperCase() : 'U';

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col lg:flex-row relative zellige-bg">
      <CherryBlossomDecor />

      <Sidebar lang={lang} onChangeLang={handleChangeLang} pointsCount={pointsCount} />

      <main className="flex-1 relative z-10 flex flex-col justify-between px-4 sm:px-7 lg:px-8 py-3.5 lg:py-4 max-w-[1250px] mx-auto w-full overflow-y-auto lg:overflow-hidden">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-serif italic text-[13px] opacity-85 truncate">
              {t.tagline}
            </span>
            <div className="hidden sm:flex items-center gap-1.5 opacity-60">
              <span className="w-12 h-px bg-current opacity-30" />
              <span className="w-1.5 h-1.5 rotate-45 bg-[#6E0F2E]/60" />
              <span className="w-12 h-px bg-current opacity-30" />
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 relative">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label="Basculer thème clair/sombre"
              className="glass-pill flex items-center gap-1.5 px-2.5 py-1.5 rounded-full cursor-pointer hover:bg-white/80 transition focus-visible:ring-2 focus-visible:ring-[#6E0F2E]"
            >
              <Sun className="w-3.5 h-3.5" />
              <span className="w-3 h-3 rounded-full bg-white shadow-sm border border-[#201C38]/15" />
              <Moon className="w-3.5 h-3.5 opacity-60" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="glass-pill flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full text-[12.5px] font-medium cursor-pointer hover:bg-white/80 transition focus-visible:ring-2 focus-visible:ring-[#6E0F2E]"
              >
                <span className="w-6 h-6 rounded-full bg-[#6E0F2E] text-white text-[11px] font-semibold flex items-center justify-center">
                  {initial}
                </span>
                <span>{user?.name || 'User'}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              </button>

              {menuOpen && (
                <div className="glass-card absolute right-0 mt-1.5 w-44 py-1.5 shadow-lg z-30">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                    }}
                    className="w-full px-3 py-1.5 text-left text-[12px] flex items-center gap-2 hover:bg-[#6E0F2E]/10 text-[#6E0F2E] font-medium cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{t.logout}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {page === 'dashboard' || page === 'history' || page === 'favorites' || page === 'about' ? (
          <div className="flex-1 overflow-y-auto py-4">
            <Suspense
              fallback={
                <div className="glass-card p-6 animate-pulse h-48" />
              }
            >
              {page === 'dashboard' && <DashboardViewPage />}
              {page === 'history' && <HistoryPage />}
              {page === 'favorites' && <FavoritesPage />}
              {page === 'about' && <AboutPage />}
            </Suspense>
          </div>
        ) : (
          <>
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center mt-1">
          <div className="lg:col-span-7 space-y-2.5">
            <div>
              <h1 className="font-serif text-[32px] sm:text-[38px] lg:text-[40px] font-bold leading-[1.08] tracking-tight">
                {t.heroTitle}
              </h1>
              <p className="font-serif italic text-[30px] sm:text-[36px] lg:text-[38px] font-semibold leading-[1.1] text-[#6E0F2E]">
                {t.heroSubtitle}
              </p>
              <p className="text-[12.5px] sm:text-[13px] opacity-80 mt-2 max-w-[490px] leading-relaxed">
                {t.heroDesc}
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runSearch(query);
              }}
              className="glass-card p-1.5 flex items-center gap-2 max-w-[600px] shadow-sm"
            >
              <Search className="w-4 h-4 opacity-55 ml-2.5 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="wifi tay9ta3 kol chwiya"
                aria-label={t.searchBtn}
                className="flex-1 bg-transparent text-[13px] focus:outline-none min-w-0"
              />
              <div
                className="relative flex items-center border-l border-current/15 pl-2.5 pr-1"
                title="Les solutions disponibles sont uniquement en français"
              >
                <select
                  value="FR"
                  onChange={() => {}}
                  aria-label="Langue des solutions"
                  className="appearance-none bg-transparent text-[12px] font-medium pr-4 focus:outline-none cursor-pointer"
                >
                  <option value="FR">FR</option>
                  <option value="AR" disabled>
                    AR (bientôt)
                  </option>
                  <option value="EN" disabled>
                    EN (bientôt)
                  </option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 opacity-60 pointer-events-none -ml-3.5" />
              </div>
              <button
                type="submit"
                disabled={!query.trim() || loading}
                className="bg-[#6E0F2E] hover:bg-[#560A26] disabled:opacity-50 text-white text-[12.5px] font-medium px-4 py-2 rounded-[9px] flex items-center gap-1.5 transition cursor-pointer shrink-0 shadow-sm focus-visible:ring-2 focus-visible:ring-[#6E0F2E]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t.searchBtn}</span>
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="opacity-75 font-medium mr-0.5">{t.popularExamples}</span>
              {examples.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => {
                    setQuery(example);
                    runSearch(example);
                  }}
                  className="glass-pill px-2.5 py-0.5 rounded-full opacity-85 hover:bg-white/85 transition cursor-pointer"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 relative flex justify-center lg:justify-end items-center">
            <div className="relative w-full max-w-[380px] h-[190px] sm:h-[210px] flex items-center justify-center">
              <img
                src="/arch-medina.png"
                alt="Arche marocaine"
                className="w-full h-full object-cover rounded-t-[160px] rounded-b-2xl shadow-[0_12px_32px_rgba(32,28,56,0.12)] border border-white/70"
              />
              <div className="glass-card absolute -right-1 sm:right-0 bottom-5 px-3 py-2 flex items-center gap-2 shadow-md">
                <CheckCircle2 className="w-4 h-4 text-[#6E0F2E] shrink-0" />
                <div className="text-[10.5px] leading-tight font-medium">
                  <div>{t.qdrantBadgeTop}</div>
                  <div className="text-[#6E0F2E] font-semibold">{t.qdrantBadgeBottom}</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 my-2">
          {featureCards.map((card) => (
            <div
              key={card.id}
              className="glass-card px-3.5 py-2.5 flex items-center gap-3 hover:bg-white/75 transition"
            >
              <div className="w-9 h-9 rounded-full bg-[#6E0F2E]/10 flex items-center justify-center shrink-0">
                {card.icon}
              </div>
              <div className="min-w-0">
                <h2 className="text-[12.5px] font-semibold leading-tight truncate">
                  {card.title}
                </h2>
                <p className="text-[10.5px] opacity-70 mt-0.5 truncate">{card.subtitle}</p>
              </div>
            </div>
          ))}
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          <div className="lg:col-span-8 glass-card p-4 flex flex-col justify-between relative">
            <div className="flex items-center justify-between pb-2.5 border-b border-current/10">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#6E0F2E]" />
                <h3 className="font-serif text-[16px] font-bold">{t.resultsTitle}</h3>
              </div>
              <div className="flex items-center gap-2 text-[11.5px] opacity-75 relative">
                <span>
                  {hasSearched ? `${results.length} résultats trouvés` : 'Prêt pour la recherche'}
                </span>
                <button
                  type="button"
                  onClick={() => setFilterOpen((v) => !v)}
                  aria-label="Filtrer les résultats"
                  className="p-1 rounded-md hover:bg-white/60 transition cursor-pointer focus-visible:ring-2 focus-visible:ring-[#6E0F2E]"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>

                {filterOpen && (
                  <div className="glass-card absolute right-0 top-7 w-56 p-3 shadow-xl z-30 space-y-2">
                    <div>
                      <label className="block text-[10.5px] font-semibold mb-1">
                        Catégorie
                      </label>
                      <select
                        value={selectedCategory}
                        onChange={(e) => {
                          setSelectedCategory(e.target.value);
                          if (query.trim()) runSearch(query, e.target.value, selectedScript);
                        }}
                        className="w-full bg-white/80 dark:bg-white/10 rounded px-2 py-1 text-[11.5px]"
                      >
                        <option value="">Toutes</option>
                        {categories.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10.5px] font-semibold mb-1">
                        Script
                      </label>
                      <select
                        value={selectedScript}
                        onChange={(e) => {
                          setSelectedScript(e.target.value);
                          if (query.trim()) runSearch(query, selectedCategory, e.target.value);
                        }}
                        className="w-full bg-white/80 dark:bg-white/10 rounded px-2 py-1 text-[11.5px]"
                      >
                        <option value="">Tous</option>
                        <option value="latin">Latin / Arabizi</option>
                        <option value="arabic">Arabe</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {loading ? (
              <div className="pt-4 space-y-3 animate-pulse">
                <div className="h-5 bg-current/10 rounded w-1/3" />
                <div className="h-24 bg-current/10 rounded" />
              </div>
            ) : errorMsg ? (
              <div className="py-6 text-center space-y-2">
                <p className="text-[12.5px] text-[#6E0F2E] font-medium">{errorMsg}</p>
                <button
                  type="button"
                  onClick={() => runSearch(query)}
                  className="bg-[#6E0F2E] text-white text-[11.5px] px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Réessayer</span>
                </button>
              </div>
            ) : !hasSearched ? (
              <div className="py-8 text-center text-[12.5px] opacity-70">
                Posez votre question en darija, français ou arabe pour trouver une solution.
              </div>
            ) : results.length === 0 ? (
              <div className="py-8 text-center text-[12.5px] opacity-75">
                Aucun résultat trouvé pour cette recherche.
              </div>
            ) : (
              <div className="pt-3 space-y-2.5 max-h-[245px] overflow-y-auto pr-1">
                {confidence === 'low' && (
                  <div className="bg-[#6E0F2E]/10 border border-[#6E0F2E]/25 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                    <span className="flex items-center gap-1.5 text-[#6E0F2E] font-medium">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Nous ne sommes pas sûrs de la réponse.</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSupportModal({ open: true, kind: 'missing_problem' })
                      }
                      className="text-[#6E0F2E] underline font-semibold cursor-pointer"
                    >
                      Signaler un problème manquant
                    </button>
                  </div>
                )}

                {results.slice(0, 3).map((item, idx) => {
                  const isExpanded = idx === expandedIndex;
                  const pct = Math.round(item.score * 100);
                  if (!isExpanded) {
                    return (
                      <button
                        key={item.problem_id}
                        type="button"
                        onClick={() => setExpandedIndex(idx)}
                        className="w-full text-left glass-pill px-3 py-2 rounded-lg flex items-center justify-between gap-2 hover:bg-white/80 transition cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="bg-[#6E0F2E] text-white text-[10px] px-2 py-0.5 rounded-full shrink-0">
                            {item.category}
                          </span>
                          <span className="text-[12.5px] font-semibold truncate" dir="auto">
                            {item.title || item.problem}
                          </span>
                        </div>
                        <span className="text-[11px] font-bold text-[#6E0F2E] shrink-0">
                          {pct}%
                        </span>
                      </button>
                    );
                  }

                  return (
                    <div
                      key={item.problem_id}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-center"
                    >
                      <div className="sm:col-span-4">
                        <CategoryImage category={item.category} />
                      </div>

                      <div className="sm:col-span-8 flex flex-col justify-between gap-2">
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="bg-[#6E0F2E] text-white text-[10px] font-medium px-2.5 py-0.5 rounded-full">
                                {item.category}
                              </span>
                              <span className="bg-[#DCE3F2] text-[#201C38] text-[10px] font-medium px-2 py-0.5 rounded-full">
                                FR
                              </span>
                            </div>

                            <h4 className="text-[15px] font-bold leading-snug" dir="auto">
                              {item.title || item.problem}
                            </h4>

                            <p className="text-[11.5px] opacity-75 leading-snug" dir="auto">
                              {item.problem}
                            </p>
                          </div>

                          <div
                            className="flex flex-col items-center shrink-0"
                            title="similarité cosinus entre votre question et la fiche (pas une probabilité)"
                          >
                            <div
                              className="w-14 h-14 rounded-full flex items-center justify-center p-1"
                              style={{
                                background: `conic-gradient(#6E0F2E 0% ${pct}%, rgba(32,28,56,0.12) ${pct}% 100%)`,
                              }}
                            >
                              <div className="w-full h-full rounded-full bg-white/95 text-[#201C38] flex items-center justify-center">
                                <span className="text-[13px] font-bold">{pct}%</span>
                              </div>
                            </div>
                            <span className="text-[10px] opacity-70 mt-1">{t.relevance}</span>
                          </div>
                        </div>

                        <div className="bg-white/45 dark:bg-white/5 rounded-lg px-3 py-2 border border-white/70">
                          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold mb-1">
                            <Lightbulb className="w-3.5 h-3.5 text-[#C27803]" />
                            <span>{t.solutionLabel}</span>
                          </div>
                          <ol className="space-y-0.5 text-[11px] opacity-85" dir="auto">
                            {(item.steps && item.steps.length > 0
                              ? item.steps
                              : [item.solution]
                            ).map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ol>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleFavorite(item.problem_id, item.is_favorite)
                            }
                            className={`glass-pill px-3 py-1 rounded-full text-[11px] font-medium flex items-center gap-1.5 cursor-pointer transition ${
                              item.is_favorite ? 'bg-[#6E0F2E] text-white' : 'hover:bg-white/85'
                            }`}
                          >
                            <Bookmark className="w-3.5 h-3.5" />
                            <span>{t.addFavorite}</span>
                          </button>

                          {feedbackGiven ? (
                            <span className="text-[11px] text-[#6E0F2E] font-medium">
                              Merci pour votre retour !
                            </span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleFeedback(item.problem_id, true)}
                                className="glass-pill px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 cursor-pointer hover:bg-white/85 transition"
                              >
                                <ThumbsUp className="w-3 h-3" />
                                <span>{t.useful}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleFeedback(item.problem_id, false)}
                                className="glass-pill px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 cursor-pointer hover:bg-white/85 transition"
                              >
                                <ThumbsDown className="w-3 h-3" />
                                <span>{t.notUseful}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 flex flex-col gap-3 justify-between">
            <div className="glass-card p-3.5 flex-1">
              <div className="flex items-center gap-2 pb-2 border-b border-current/10">
                <Sparkles className="w-4 h-4 text-[#6E0F2E]" />
                <h3 className="font-serif text-[15px] font-bold">{t.similarTitle}</h3>
              </div>
              {similar.length === 0 ? (
                <p className="text-[11.5px] opacity-65 mt-3">
                  Les sujets similaires apparaîtront après une recherche.
                </p>
              ) : (
                <ul className="divide-y divide-current/10 mt-1">
                  {similar.map((topic) => (
                    <li key={topic.problem_id}>
                      <button
                        type="button"
                        onClick={() => handleOpenSimilar(topic.problem_id)}
                        className="w-full flex items-center justify-between py-2 text-[12px] opacity-85 hover:text-[#6E0F2E] transition cursor-pointer group"
                      >
                        <span className="flex items-center gap-2 truncate" dir="auto">
                          <Wifi className="w-3.5 h-3.5 text-[#6E0F2E]/70 shrink-0" />
                          <span className="truncate">{topic.title || topic.problem}</span>
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 opacity-45 group-hover:text-[#6E0F2E] group-hover:translate-x-0.5 transition shrink-0" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="glass-card p-3.5 relative overflow-hidden flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 relative z-10">
                <div className="w-9 h-9 rounded-full bg-[#6E0F2E]/10 text-[#6E0F2E] flex items-center justify-center shrink-0">
                  <Headphones className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-[12.5px] font-bold">{t.helpTitle}</h4>
                  <p className="text-[10.5px] opacity-70 mt-0.5">{t.helpSub}</p>
                  <button
                    type="button"
                    onClick={() => setSupportModal({ open: true, kind: 'help' })}
                    className="mt-2 bg-[#6E0F2E] hover:bg-[#560A26] text-white text-[11px] font-medium px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 transition cursor-pointer shadow-sm"
                  >
                    <span>{t.contactSupport}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="hidden sm:block w-14 h-20 rounded-t-full bg-[#6E0F2E]/90 border-2 border-[#F3DDE4] shrink-0 -mr-1 -mb-4 opacity-90" />
            </div>
          </div>
        </section>
          </>
        )}
      </main>

      <SupportModal
        open={supportModal.open}
        kind={supportModal.kind}
        onClose={() => setSupportModal((s) => ({ ...s, open: false }))}
      />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<MainShell page="home" />} />
            <Route path="/search" element={<MainShell page="search" />} />
            <Route path="/dashboard" element={<MainShell page="dashboard" />} />
            <Route path="/history" element={<MainShell page="history" />} />
            <Route path="/favorites" element={<MainShell page="favorites" />} />
            <Route path="/about" element={<MainShell page="about" />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
