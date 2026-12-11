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
      onKeyDown={(event) => {
        const index = tabs.findIndex(tab => tab.id === activeTab);
        let next = index;
        switch (event.key) {
          case "ArrowRight": next = (index + 1) % tabs.length; break;
          case "ArrowLeft": next = (index + tabs.length - 1) % tabs.length; break;
          case "Home": next = 0; break;
          case "End": next = tabs.length - 1; break;
          default: return;
        }
        event.preventDefault();
        onChange(tabs[next].id);
        event.currentTarget.querySelectorAll<HTMLButtonElement>('button')[next]?.focus();
      }}
      className="flex flex-wrap bg-[var(--surface-2)] border border-[var(--line)] p-1 rounded-lg self-start"
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          tabIndex={activeTab === tab.id ? 0 : -1}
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
