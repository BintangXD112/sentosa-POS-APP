import { useEffect, useState, type FormEvent } from "react";
import { inventoryApi } from "../../api/inventory";
import { suppliersApi } from "../../api/suppliers";
import type { Supplier } from "../../types";
import type { RestockCandidate } from "../../types/inventory";

interface RestockPanelProps {
  branchId: string;
}

export function RestockPanel({ branchId }: RestockPanelProps) {
  const [items, setItems] = useState<RestockCandidate[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplierId, setSupplierId] = useState("");
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [createdOrder, setCreatedOrder] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([inventoryApi.restockCandidates(), suppliersApi.list()])
      .then(([restock, result]) => {
        if (!active) return;
        setItems(restock.items);
        setSuppliers(result.suppliers);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Gagal memuat daftar restock.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [branchId, refresh]);

  const reload = () => {
    setError("");
    setLoading(true);
    setRefresh((value) => value + 1);
  };

  const saveDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading || saving || !supplierId || error) return;

    const lines = items
      .filter((item) => item.product_id in quantities)
      .map((item) => ({
        product_id: item.product_id,
        quantity: Number(quantities[item.product_id]),
      }));
    if (!lines.length) return;

    setSaving(true);
    setCreatedOrder("");
    try {
      const result = await inventoryApi.createRestockDraft(
        branchId,
        supplierId,
        lines,
      );
      setCreatedOrder(result.order_number);
      setQuantities({});
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat draft PO.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={saveDraft}
      className="surface-card rounded-xl p-4 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">Daftar Restock</h2>
        <button
          type="button"
          className="btn-secondary"
          onClick={reload}
          disabled={loading || saving}
        >
          Muat Ulang
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-[var(--danger-text)]">
          {error}
        </p>
      )}
      {createdOrder && (
        <p role="status" className="text-sm">
          Draft {createdOrder} berhasil dibuat. Lanjutkan dari menu Supplier,
          tab Purchase Order.
        </p>
      )}
      {loading ? (
        <p role="status" className="text-sm">
          Memuat daftar restock…
        </p>
      ) : items.length === 0 ? (
        !error && (
          <p className="text-sm">
            Semua produk di cabang ini berada di atas batas minimum stok.
          </p>
        )
      ) : (
        <fieldset disabled={saving} className="space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-[var(--text-secondary)]">
                <tr>
                  <th scope="col" className="p-2">
                    Pilih
                  </th>
                  <th scope="col" className="p-2">
                    Produk
                  </th>
                  <th scope="col" className="p-2">
                    Stok / minimum
                  </th>
                  <th scope="col" className="p-2">
                    Jumlah di PO terbuka
                  </th>
                  <th scope="col" className="p-2">
                    Jumlah dipesan
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const selected = item.product_id in quantities;
                  return (
                    <tr
                      key={item.product_id}
                      className="border-t border-[var(--line)]"
                    >
                      <td className="p-2">
                        <input
                          type="checkbox"
                          aria-label={`Pilih ${item.product_name} (${item.sku})`}
                          checked={selected}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            setQuantities((previous) => {
                              const next = { ...previous };
                              if (checked) {
                                const suggested =
                                  item.min_stock_alert +
                                  1 -
                                  item.stock_quantity -
                                  item.open_po_quantity;
                                next[item.product_id] =
                                  suggested > 0
                                    ? String(Math.min(suggested, 2147483647))
                                    : "";
                              } else {
                                delete next[item.product_id];
                              }
                              return next;
                            });
                          }}
                        />
                      </td>
                      <th scope="row" className="p-2">
                        {item.product_name}
                        <span className="block text-xs text-[var(--text-muted)]">
                          {item.sku}
                        </span>
                      </th>
                      <td className="p-2">
                        {item.stock_quantity} / {item.min_stock_alert}
                      </td>
                      <td className="p-2">{item.open_po_quantity}</td>
                      <td className="p-2">
                        <input
                          aria-label={`Jumlah dipesan untuk ${item.product_name} (${item.sku})`}
                          type="number"
                          min={1}
                          max={2147483647}
                          step={1}
                          required={selected}
                          disabled={!selected}
                          value={quantities[item.product_id] ?? ""}
                          onChange={(event) =>
                            setQuantities({
                              ...quantities,
                              [item.product_id]: event.target.value,
                            })
                          }
                          className="input-field w-28 px-2"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1 text-sm">
              <label htmlFor="restock-supplier">Supplier</label>
              <select
                id="restock-supplier"
                required
                className="input-field px-3"
                value={supplierId}
                onChange={(event) => setSupplierId(event.target.value)}
              >
                <option value="">
                  {suppliers.length ? "Pilih supplier" : "Belum ada supplier"}
                </option>
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="btn-primary"
              disabled={
                !supplierId ||
                !items.some((item) => item.product_id in quantities) ||
                Boolean(error)
              }
            >
              {saving ? "Menyimpan…" : "Buat Draft PO"}
            </button>
          </div>
        </fieldset>
      )}
    </form>
  );
}
