import React from "react";

type ActionButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger";
  size?: "sm" | "md";
};

export const ActionButton: React.FC<ActionButtonProps> = ({
  variant = "primary",
  size = "sm",
  className = "",
  children,
  ...props
}) => {
  const variantClass =
    variant === "secondary"
      ? "btn-secondary"
      : variant === "danger"
        ? "btn-danger"
        : "btn-primary";
  const sizeClass = size === "md" ? "min-h-[42px] px-5" : "min-h-[38px] px-4";
  return (
    <button
      {...props}
      className={`${variantClass} inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${sizeClass} ${className}`}
    >
      {children}
    </button>
  );
};
