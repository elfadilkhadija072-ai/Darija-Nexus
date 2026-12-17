import { createContext, useContext, useState, type ReactNode } from "react";
import type { SearchResponse } from "../api/client";
import type { Lang } from "../i18n";

interface AppContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  lastRawQuery: string;
  lastSearch: SearchResponse | null;
  setLastSearchRecord: (rawQuery: string, response: SearchResponse) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>("fr");
  const [lastRawQuery, setLastRawQuery] = useState("");
  const [lastSearch, setLastSearch] = useState<SearchResponse | null>(null);

  const setLastSearchRecord = (rawQuery: string, response: SearchResponse) => {
    setLastRawQuery(rawQuery);
    setLastSearch(response);
  };

  return (
    <AppContext.Provider
      value={{ lang, setLang, lastRawQuery, lastSearch, setLastSearchRecord }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppContext must be used within AppProvider");
  }
  return ctx;
}
