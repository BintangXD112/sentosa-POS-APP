import React from "react";

export interface PageTab<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
}

interface PageTabsProps<T extends string> {
  tabs: PageTab<T>[];
  activeTab: T;
  onChange: (tab: T) => void;
  label: string;
}

export function PageTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  label,
}: PageTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex flex-wrap bg-[var(--surface-2)] border border-[var(--line)] p-1 rounded-lg self-start"
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={activeTab === tab.id}
          onClick={() => onChange(tab.id)}
          className={`min-h-[38px] px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${activeTab === tab.id ? "bg-[var(--surface-1)] text-[var(--text-primary)] border border-[var(--line)] shadow-xs" : "text-[var(--text-secondary)]"}`}
        >
          {tab.icon}
          {tab.label}
        </button>
      ))}
    </div>
  );
}
