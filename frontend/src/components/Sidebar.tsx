import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Home,
  Search,
  BarChart2,
  Clock,
  Heart,
  Info,
  Cpu,
  Globe,
} from 'lucide-react';
import { DICT, Lang } from '../i18n';

interface SidebarProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  pointsCount?: number | null;
}

export const Sidebar: React.FC<SidebarProps> = ({ lang, onChangeLang, pointsCount }) => {
  const t = DICT[lang];
  const links = [
    { to: '/', label: t.navHome, icon: <Home className="w-4 h-4" /> },
    { to: '/search', label: t.navSearch, icon: <Search className="w-4 h-4" /> },
    { to: '/dashboard', label: t.navDashboard, icon: <BarChart2 className="w-4 h-4" /> },
    { to: '/history', label: t.navHistory, icon: <Clock className="w-4 h-4" /> },
    { to: '/favorites', label: t.navFavorites, icon: <Heart className="w-4 h-4" /> },
    { to: '/about', label: t.navAbout, icon: <Info className="w-4 h-4" /> },
  ];

  return (
    <aside className="w-full lg:w-[190px] lg:h-screen shrink-0 bg-[#560A26] text-white flex flex-col justify-between relative overflow-hidden select-none z-20">
      <div
        className="absolute inset-0 opacity-10 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 20%, rgba(255,255,255,0.25) 1px, transparent 1px), radial-gradient(circle at 80% 80%, rgba(255,255,255,0.2) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      <div className="relative z-10 pt-5 px-3">
        <div className="flex flex-col items-center text-center mb-5">
          <svg
            width="44"
            height="48"
            viewBox="0 0 44 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="mb-1.5"
          >
            <path
              d="M22 3C13.5 3 7 10.5 7 19.5V43H37V19.5C37 10.5 30.5 3 22 3Z"
              stroke="rgba(255,255,255,0.9)"
              strokeWidth="1.6"
              fill="rgba(255,255,255,0.08)"
            />
            <path
              d="M22 8C16 8 11.5 13.5 11.5 20V39H32.5V20C32.5 13.5 28 8 22 8Z"
              stroke="rgba(255,255,255,0.65)"
              strokeWidth="1.2"
              fill="none"
            />
            <circle cx="22" cy="18" r="2.2" fill="#F3DDE4" />
            <path
              d="M22 22V33M17 27H27"
              stroke="#F3DDE4"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
          </svg>
          <div className="font-serif tracking-[0.16em] text-[15px] font-semibold leading-tight text-white">
            DARIJA
          </div>
          <div className="font-serif tracking-[0.22em] text-[13px] font-medium leading-tight text-[#F3DDE4]">
            NEXUS
          </div>
          <div className="text-[9.5px] text-white/70 mt-1 tracking-wide">
            {t.brandSub}
          </div>
          <div className="w-24 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent mt-2.5" />
        </div>

        <nav className="space-y-1">
          {links.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12.5px] transition-all ${
                  isActive
                    ? 'bg-[#7A183B] text-white font-medium shadow-[0_4px_14px_rgba(0,0,0,0.22)] border border-white/15'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`
              }
            >
              <span>{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="relative z-10 px-3 pb-3.5 mt-4">
        <div className="relative bg-gradient-to-b from-[#F5ECEF] to-[#E6D5DC] text-[#201C38] rounded-t-[44px] rounded-b-xl pt-5 pb-3 px-3 text-center shadow-md overflow-hidden">
          <div className="w-8 h-8 rounded-lg bg-[#6E0F2E]/10 text-[#6E0F2E] flex items-center justify-center mx-auto mb-1.5">
            <Cpu className="w-4 h-4" />
          </div>
          <div className="font-serif text-[22px] font-bold leading-none text-[#201C38]">
            {pointsCount !== null && pointsCount !== undefined ? pointsCount : '—'}
          </div>
          <div className="text-[10.5px] font-medium text-[#201C38]/80 mt-1">
            {t.statsProblems}
          </div>
          <svg
            viewBox="0 0 160 28"
            className="w-full h-5 mt-1.5 opacity-25 text-[#560A26]"
            fill="currentColor"
          >
            <path d="M0 28V18h14v-6h10v6h12v-9l5-6 5 6v9h14v-5h18v5h12v-8h10v8h14v-11l4-5 4 5v11h16v-6h12v6h10v10H0z" />
          </svg>
        </div>

        <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] text-white/85">
          <Globe className="w-3.5 h-3.5 text-white/70" />
          {(['fr', 'en', 'ar'] as Lang[]).map((code, idx) => (
            <React.Fragment key={code}>
              {idx > 0 && <span className="text-white/35">|</span>}
              <button
                type="button"
                onClick={() => onChangeLang(code)}
                className={`cursor-pointer uppercase transition-colors ${
                  lang === code ? 'font-semibold text-white' : 'text-white/60 hover:text-white'
                }`}
              >
                {code}
              </button>
            </React.Fragment>
          ))}
        </div>
      </div>
    </aside>
  );
};
