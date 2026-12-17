import { motion } from "framer-motion";

export interface TabItem {
  id: string;
  label: string;
}

interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}

export function Tabs({ items, activeId, onChange, className = "" }: TabsProps) {
  return (
    <div
      role="tablist"
      className={`inline-flex items-center gap-1 p-1 bg-surface/70 border border-line/70 rounded-2xl ${className}`}
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            className={`relative px-4 py-1.5 text-sm font-medium rounded-xl transition-colors duration-200 cursor-pointer ${
              isActive ? "text-paper" : "text-ink hover:text-wine"
            }`}
          >
            {isActive && (
              <motion.span
                layoutId="active-tab-pill"
                transition={{ duration: 0.2 }}
                className="absolute inset-0 bg-wine rounded-xl"
              />
            )}
            <span className="relative z-10">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
