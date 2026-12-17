import { NavLink } from "react-router-dom";
import { useAppContext } from "../context/SearchContext";
import { DICT } from "../i18n";

export function Navbar() {
  const { lang, setLang } = useAppContext();
  const t = DICT[lang];

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `px-2.5 py-1 text-sm rounded-xl transition-colors duration-150 ${
      isActive
        ? "bg-wine text-paper font-medium"
        : "text-ink hover:text-wine hover:bg-surface/60"
    }`;

  return (
    <header className="sticky top-0 z-30 bg-bg/90 backdrop-blur-sm border-b border-line/60">
      <nav
        aria-label="Navigation principale"
        className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3"
      >
        <NavLink
          to="/"
          className="font-serif text-xl sm:text-2xl font-semibold text-wine tracking-tight"
        >
          Darija Tech Support
        </NavLink>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <NavLink to="/" end className={linkClass}>
            {t.navSearch}
          </NavLink>
          <NavLink to="/how-it-works" className={linkClass}>
            {t.navHow}
          </NavLink>
          <NavLink to="/benchmarks" className={linkClass}>
            {t.navBenchmarks}
          </NavLink>

          <button
            type="button"
            onClick={() => setLang(lang === "fr" ? "en" : "fr")}
            aria-label="Changer de langue / Switch language"
            className="ml-1 px-2.5 py-1 text-xs font-semibold rounded-full bg-paper text-wine border border-line hover:bg-surface/50 transition-colors cursor-pointer"
          >
            {lang === "fr" ? "FR / EN" : "EN / FR"}
          </button>
        </div>
      </nav>
    </header>
  );
}
