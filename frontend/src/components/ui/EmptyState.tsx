import React from "react";

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  icon,
  action,
}) => (
  <div className="surface-card rounded-xl p-10 text-center">
    {icon && <div className="text-[var(--text-muted)] mb-3">{icon}</div>}
    <p className="text-sm font-semibold text-[var(--text-primary)]">{title}</p>
    {description && (
      <p className="text-xs text-[var(--text-muted)] mt-1 max-w-md mx-auto">
        {description}
      </p>
    )}
    {action && <div className="mt-4">{action}</div>}
  </div>
);
