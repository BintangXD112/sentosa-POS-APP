import React from "react";
import { ActionButton } from "../ui/ActionButton";
import { EmptyState } from "../ui/EmptyState";
import type { Stocktake, StockTransfer } from "../../types/inventory";

interface StocktakePanelProps {
  items: Stocktake[];
  canApprove: boolean;
  onStart: () => void;
  onApprove: (id: string) => void;
}

export const StocktakePanel: React.FC<StocktakePanelProps> = ({
  items,
  canApprove,
  onStart,
  onApprove,
}) => (
  <section className="surface-card rounded-2xl overflow-hidden">
    <div className="p-4 sm:p-5 border-b border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--accent-text)] font-bold">
          Audit inventaris
        </p>
        <h2 className="font-semibold text-[var(--text-primary)] mt-1">
          Stock Opname
        </h2>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          Catat hitung fisik dan ajukan penyesuaian stok.
        </p>
      </div>
      <ActionButton size="md" onClick={onStart} className="w-full sm:w-auto">
        Mulai Opname
      </ActionButton>
    </div>
    <div className="divide-y divide-[var(--line)]">
      {items.length === 0 ? (
        <EmptyState
          title="Belum ada stock opname"
          description="Mulai opname untuk mencatat hasil hitung fisik cabang."
        />
      ) : (
        items.map((item) => (
          <div
            key={item.id}
            className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="font-mono text-sm text-[var(--text-primary)]">
                #{item.id.slice(0, 8)}
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                {item.line_count} produk ·{" "}
                <span className="capitalize">{item.status}</span>
              </p>
            </div>
            {item.status === "draft" && canApprove && (
              <ActionButton
                onClick={() => onApprove(item.id)}
                className="w-full sm:w-32"
              >
                Setujui Opname
              </ActionButton>
            )}
          </div>
        ))
      )}
    </div>
  </section>
);

interface TransferPanelProps {
  items: StockTransfer[];
  onStart: () => void;
  onUpdate: (id: string, action: "dispatch" | "receive") => void;
}

export const TransferPanel: React.FC<TransferPanelProps> = ({
  items,
  onStart,
  onUpdate,
}) => (
  <section className="surface-card rounded-2xl overflow-hidden">
    <div className="p-4 sm:p-5 border-b border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--accent-text)] font-bold">
          Perpindahan antar cabang
        </p>
        <h2 className="font-semibold text-[var(--text-primary)] mt-1">
          Transfer Stok
        </h2>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          Kirim stok ke cabang lain dan konfirmasi penerimaan.
        </p>
      </div>
      <ActionButton size="md" onClick={onStart} className="w-full sm:w-auto">
        Buat Transfer
      </ActionButton>
    </div>
    <div className="divide-y divide-[var(--line)]">
      {items.length === 0 ? (
        <EmptyState
          title="Belum ada transfer stok"
          description="Transfer antar cabang yang dibuat akan muncul di sini."
        />
      ) : (
        items.map((item) => (
          <div
            key={item.id}
            className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--text-primary)] break-words">
                {item.from_branch} → {item.to_branch}
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                {item.total_quantity} unit ·{" "}
                <span className="capitalize">{item.status}</span>
              </p>
            </div>
            <div className="w-full sm:w-32 shrink-0">
              {item.status === "draft" && (
                <ActionButton
                  variant="secondary"
                  onClick={() => onUpdate(item.id, "dispatch")}
                  className="w-full"
                >
                  Kirim
                </ActionButton>
              )}
              {item.status === "dispatched" && (
                <ActionButton
                  onClick={() => onUpdate(item.id, "receive")}
                  className="w-full"
                >
                  Terima
                </ActionButton>
              )}
            </div>
          </div>
        ))
      )}
    </div>
  </section>
);
