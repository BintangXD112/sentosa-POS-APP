import React from "react";
import { ActionButton } from "../ui/ActionButton";
import { EmptyState } from "../ui/EmptyState";
import type { PurchaseOrder } from "../../types/suppliers";

interface PurchaseOrderPanelProps {
  items: PurchaseOrder[];
  canApprove: boolean;
  onCreate: () => void;
  onUpdate: (id: string, action: "approve" | "receive") => void;
}

export const PurchaseOrderPanel: React.FC<PurchaseOrderPanelProps> = ({
  items,
  canApprove,
  onCreate,
  onUpdate,
}) => (
  <section className="surface-card rounded-xl overflow-hidden">
    <div className="p-4 sm:p-5 border-b border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--accent-text)] font-bold">
          Pengadaan
        </p>
        <h2 className="font-semibold text-[var(--text-primary)] mt-1">
          Purchase Order
        </h2>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          Buat, setujui, dan terima pesanan supplier.
        </p>
      </div>
      <ActionButton size="md" onClick={onCreate} className="w-full sm:w-auto">
        Buat PO
      </ActionButton>
    </div>
    <div className="divide-y divide-[var(--line)]">
      {items.length === 0 ? (
        <EmptyState
          title="Belum ada purchase order"
          description="Purchase order baru akan muncul di sini."
        />
      ) : (
        items.map((item) => (
          <div
            key={item.id}
            className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="font-mono font-semibold text-sm text-[var(--text-primary)]">
                {item.order_number}
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-1 truncate">
                {item.supplier_name || "Supplier umum"} · {item.total_quantity}{" "}
                unit
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <span className="px-2 py-1 rounded-md bg-[var(--surface-2)] border border-[var(--line)] text-xs font-semibold text-[var(--accent-text)] capitalize">
                {item.status}
              </span>
              <div className="w-28 shrink-0">
                {item.status === "draft" && canApprove && (
                  <ActionButton
                    variant="secondary"
                    onClick={() => onUpdate(item.id, "approve")}
                    className="w-full"
                  >
                    Setujui
                  </ActionButton>
                )}
                {item.status === "approved" && (
                  <ActionButton
                    onClick={() => onUpdate(item.id, "receive")}
                    className="w-full"
                  >
                    Terima
                  </ActionButton>
                )}
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  </section>
);
