import React, { useState, useEffect, useRef, useCallback } from "react";
import QRCodeSVG from "react-qr-code";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  CreditCard,
  CheckCircle2,
  X,
  Printer,
  ShoppingBag,
  QrCode,
  Banknote,
  Building2,
  RefreshCw,
  RotateCcw,
  AlertCircle,
} from "lucide-react";
import { apiRequest } from "../../api/client";
import { useAuthStore } from "../../store/authStore";
import { useCartStore } from "../../store/cartStore";
import type { Category, Product, SaleDetail } from "../../types";

export const PosPage: React.FC = () => {
  const { currentBranch, user } = useAuthStore();
  const { items, addItem, updateQuantity, removeItem, clearCart, getSubtotal } =
    useCartStore();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<
    "cash" | "transfer" | "qris" | "debit"
  >("cash");
  const [isSplitPayment, setIsSplitPayment] = useState(false);
  const [splitPaymentMethod, setSplitPaymentMethod] = useState<
    "transfer" | "debit"
  >("transfer");
  const [splitPaymentAmount, setSplitPaymentAmount] = useState(0);
  const [cashTendered, setCashTendered] = useState<number>(0);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [customers, setCustomers] = useState<
    Array<{ id: string; name: string; phone: string; points_balance: number }>
  >([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [loyaltyPointsToRedeem, setLoyaltyPointsToRedeem] = useState(0);
  const [promoCode, setPromoCode] = useState("");
  const [legacyOfflineCount, setLegacyOfflineCount] = useState(0);
  const offlineKey = "sentosa_offline_checkouts";
  const checkoutKeyRef = useRef<{ fingerprint: string; key: string } | null>(
    null,
  );

  const [completedSale, setCompletedSale] = useState<SaleDetail | null>(null);
  const [shift, setShift] = useState<any>(null);
  const [shiftLoading, setShiftLoading] = useState(true);
  const [shiftBusy, setShiftBusy] = useState(false);
  const [shiftError, setShiftError] = useState<string | null>(null);
  const [shiftSummary, setShiftSummary] = useState<{
    expected: number;
  } | null>(null);
  const [quantityDrafts, setQuantityDrafts] = useState<Record<string, string>>(
    {},
  );

  const [qrisStatus, setQrisStatus] = useState<"idle" | "pending" | "paid">(
    "idle",
  );
  const [qrisPayUrl, setQrisPayUrl] = useState<string>("");
  const qrisPollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        !(e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.closest("input, textarea, select"))) &&
        !isCheckoutOpen &&
        !completedSale
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === "Escape") {
        if (isCheckoutOpen) setIsCheckoutOpen(false);
        if (completedSale) setCompletedSale(null);
        if (isMobileCartOpen) setIsMobileCartOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isCheckoutOpen, completedSale, isMobileCartOpen]);

  const loadCategories = useCallback(async () => {
    try {
      const res = await apiRequest<{ categories: Category[] }>("/categories");
      setCategories(res.categories || []);
    } catch (e) {
      console.error(e);
    }
  }, []);

  const loadProducts = useCallback(async () => {
    if (!currentBranch) return;
    setLoading(true);
    setLoadError(null);
    try {
      let url = `/products?limit=150`;
      if (debouncedSearchQuery)
        url += `&q=${encodeURIComponent(debouncedSearchQuery)}`;
      if (selectedCategory)
        url += `&category_id=${encodeURIComponent(selectedCategory)}`;

      const res = await apiRequest<{ products: Product[] }>(url);
      setProducts(res.products || []);
    } catch (e: any) {
      setLoadError(e?.message || "Gagal memuat daftar produk cabang.");
    } finally {
      setLoading(false);
    }
  }, [currentBranch, selectedCategory, debouncedSearchQuery]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedSearchQuery(searchQuery.trim()),
      150,
    );
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories, currentBranch]);

  useEffect(() => {
    apiRequest<{ customers: typeof customers }>("/customers")
      .then((res) => setCustomers(res.customers || []))
      .catch(() => undefined);
  }, [currentBranch]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const loadShift = useCallback(async () => {
    setShiftLoading(true);
    try {
      const res = await apiRequest<{ shift: any | null }>("/shifts/current");
      setShift(res.shift || null);
    } catch (e: any) {
      setShiftError(e?.message || "Gagal memuat status shift.");
    } finally {
      setShiftLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShift();
  }, [loadShift, currentBranch]);

  const openShift = async () => {
    setShiftBusy(true);
    setShiftError(null);
    setShiftSummary(null);
    try {
      await apiRequest("/shifts/open", { method: "POST" });
      await loadShift();
    } catch (e: any) {
      setShiftError(e?.message || "Gagal membuka shift.");
    } finally {
      setShiftBusy(false);
    }
  };

  const closeShift = async () => {
    setShiftBusy(true);
    setShiftError(null);
    try {
      const result = await apiRequest<{
        expected_cash: number;
      }>("/shifts/close", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setShiftSummary({
        expected: result.expected_cash,
      });
      await loadShift();
    } catch (e: any) {
      setShiftError(e?.message || "Gagal menutup shift.");
    } finally {
      setShiftBusy(false);
    }
  };

  const subtotal = getSubtotal();
  const selectedCustomer = customers.find(
    (customer) => customer.id === selectedCustomerId,
  );
  const loyaltyDiscount = Math.min(loyaltyPointsToRedeem * 100, subtotal);
  const estimatedTotal = subtotal - loyaltyDiscount;
  const cashDue = Math.max(
    0,
    estimatedTotal - (isSplitPayment ? splitPaymentAmount : 0),
  );
  const totalCartItems = items.reduce((acc, i) => acc + i.quantity, 0);

  const formatIDR = (val: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val || 0);

  const stopQrisPoll = useCallback(() => {
    if (qrisPollRef.current) {
      clearInterval(qrisPollRef.current);
      qrisPollRef.current = null;
    }
  }, []);

  const startQrisSession = useCallback(
    async (amount: number) => {
      try {
        setQrisPayUrl("");
        setQrisStatus("pending");
        const res = await apiRequest<{
          session_id: string;
          pay_url?: string;
          server_ip?: string;
        }>("/qris/session", {
          method: "POST",
          body: JSON.stringify({ amount }),
        });
        const sid = res.session_id;
        let payUrl = res.pay_url;
        if (!payUrl) {
          if (
            window.location.hostname === "localhost" ||
            window.location.hostname === "127.0.0.1"
          ) {
            const host = res.server_ip || window.location.hostname;
            payUrl = `http://${host}:8080/api/v1/qris/confirm/${sid}`;
          } else {
            payUrl = `${window.location.origin}/api/v1/qris/confirm/${sid}`;
          }
        }
        setQrisPayUrl(payUrl);

        stopQrisPoll();
        qrisPollRef.current = setInterval(async () => {
          try {
            const status = await apiRequest<{ status: string }>(
              `/qris/status/${sid}`,
            );
            if (status.status === "paid") {
              setQrisStatus("paid");
              stopQrisPoll();
            }
          } catch {
            // silent poll error
          }
        }, 2000);
      } catch (err: any) {
        setCheckoutError(
          "Gagal membuat sesi QRIS: " + (err?.message || "Kesalahan server"),
        );
        setQrisStatus("idle");
      }
    },
    [stopQrisPoll],
  );

  useEffect(() => () => stopQrisPoll(), [stopQrisPoll]);

  useEffect(() => {
    try {
      const queue = JSON.parse(localStorage.getItem(offlineKey) || "[]");
      setLegacyOfflineCount(Array.isArray(queue) ? queue.length : 0);
    } catch {
      setLegacyOfflineCount(0);
    }
  }, []);

  const handleOpenCheckout = () => {
    if (!shift) {
      setShiftError("Buka shift kasir sebelum memproses transaksi.");
      return;
    }
    setCashTendered(estimatedTotal);
    setPaymentMethod("cash");
    setIsSplitPayment(false);
    setSplitPaymentAmount(0);
    setCheckoutError(null);
    setQrisStatus("idle");
    setIsMobileCartOpen(false);
    setIsCheckoutOpen(true);
  };

  const handleSelectPaymentMethod = (
    method: "cash" | "transfer" | "qris" | "debit",
  ) => {
    setPaymentMethod(method);
    setCheckoutError(null);
    if (method !== "cash") {
      setIsSplitPayment(false);
      setSplitPaymentAmount(0);
    }
    if (method === "qris" && qrisStatus === "idle") {
      setLoyaltyPointsToRedeem(0);
      startQrisSession(subtotal);
    }
    if (method !== "qris") {
      stopQrisPoll();
      setQrisStatus("idle");
    }
  };

  const executeCheckout = async () => {
    if (paymentMethod === "qris") {
      setIsCheckoutOpen(false);
      return;
    }
    if (!currentBranch) return;
    if (paymentMethod === "cash" && cashTendered < cashDue) {
      setCheckoutError("Jumlah uang tunai kurang dari sisa tagihan.");
      return;
    }
    setCheckoutLoading(true);
    setCheckoutError(null);

    try {
      const checkoutData = {
        items: items.map((i) => ({
          product_id: i.product.id,
          quantity: i.quantity,
        })),
        payment: {
          method: paymentMethod,
          amount_paid: paymentMethod === "cash" ? cashTendered : subtotal,
        },
        notes: `Transaksi Kasir - ${currentBranch.name}`,
        customer_id: selectedCustomerId || undefined,
        promo_code: promoCode.trim() || undefined,
        loyalty_points_to_redeem: loyaltyPointsToRedeem,
        additional_payment:
          isSplitPayment && splitPaymentAmount > 0
            ? { method: splitPaymentMethod, amount: splitPaymentAmount }
            : undefined,
      };
      const fingerprint = JSON.stringify(checkoutData);
      const idempotencyKey =
        checkoutKeyRef.current?.fingerprint === fingerprint
          ? checkoutKeyRef.current.key
          : crypto.randomUUID();
      checkoutKeyRef.current = { fingerprint, key: idempotencyKey };
      const payload = {
        ...checkoutData,
        idempotency_key: idempotencyKey,
      };
      const res = await apiRequest<any>("/checkout", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      clearCart();
      checkoutKeyRef.current = null;
      setSelectedCustomerId("");
      setLoyaltyPointsToRedeem(0);
      setPromoCode("");
      setIsCheckoutOpen(false);
      stopQrisPoll();

      try {
        const detail = await apiRequest<SaleDetail>(`/sales/${res.sale_id}`);
        setCompletedSale(detail);
      } catch {
        setCheckoutError(
          "Transaksi berhasil dicatat, tetapi struk belum dapat dimuat. Cari transaksi ini di Riwayat Transaksi.",
        );
      }
      loadProducts();
      loadShift();
      apiRequest<{ customers: typeof customers }>("/customers")
        .then((customerRes) => setCustomers(customerRes.customers || []))
        .catch(() => undefined);
    } catch (err: any) {
      if (!navigator.onLine || err?.status === 0 || err?.name === "TypeError") {
        setCheckoutError(
          "Koneksi terputus. Transaksi belum dapat dikonfirmasi. Keranjang tetap tersimpan; coba lagi saat koneksi pulih.",
        );
      } else setCheckoutError(err?.message || "Checkout gagal diproses.");
    } finally {
      setCheckoutLoading(false);
    }
  };

  const quickCashOptions = Array.from(
    new Set(
      [cashDue, 20000, 50000, 100000, 200000].filter((v) => v >= cashDue),
    ),
  ).slice(0, 4);

  const renderCartContent = () => (
    <>
      <div className="p-4 border-b border-[var(--line)] flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Pesanan Aktif
          </h2>
          <p className="text-xs font-mono text-[var(--text-muted)]">
            {totalCartItems} item dipilih
          </p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={clearCart}
            className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-[var(--danger-text)] hover:bg-[var(--danger-soft)] transition-colors"
          >
            Kosongkan
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {items.length === 0 ? (
          <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center p-4">
            <ShoppingBag
              className="w-8 h-8 text-[var(--text-muted)] mb-2"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Keranjang masih kosong
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Pilih produk di sebelah kiri untuk mulai mencatat pesanan.
            </p>
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.product.id}
              className="p-3 rounded-lg surface-inset space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
                    {item.product.name}
                  </p>
                  <p className="text-xs font-mono text-[var(--text-muted)]">
                    {formatIDR(item.product.selling_price)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(item.product.id)}
                  aria-label={`Hapus ${item.product.name} dari keranjang`}
                  className="w-9 h-9 flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-soft)] shrink-0"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center justify-between pt-1">
                <div className="inline-flex items-center border border-[var(--line)] rounded-lg bg-[var(--surface-1)]">
                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity(item.product.id, item.quantity - 1)
                    }
                    aria-label={`Kurangi jumlah ${item.product.name}`}
                    className="w-10 h-10 flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--surface-2)] rounded-l-lg"
                  >
                    <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={item.product.stock}
                    step={1}
                    inputMode="numeric"
                    aria-label={`Jumlah ${item.product.name}`}
                    value={quantityDrafts[item.product.id] ?? item.quantity}
                    onChange={(event) =>
                      setQuantityDrafts((drafts) => ({
                        ...drafts,
                        [item.product.id]: event.target.value,
                      }))
                    }
                    onBlur={() => {
                      const draft = quantityDrafts[item.product.id];
                      if (draft !== undefined) {
                        if (draft.trim() !== "") {
                          updateQuantity(item.product.id, Number(draft));
                        }
                        setQuantityDrafts((drafts) => {
                          const next = { ...drafts };
                          delete next[item.product.id];
                          return next;
                        });
                      }
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.currentTarget.blur();
                    }}
                    className="w-14 h-10 text-center text-sm font-mono font-bold text-[var(--text-primary)] bg-transparent outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity(item.product.id, item.quantity + 1)
                    }
                    disabled={item.quantity >= item.product.stock}
                    aria-label={`Tambah jumlah ${item.product.name}`}
                    className="w-10 h-10 flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--surface-2)] disabled:opacity-40 rounded-r-lg"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <span className="text-sm font-mono font-bold text-[var(--text-primary)]">
                  {formatIDR(item.product.selling_price * item.quantity)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="p-4 border-t border-[var(--line)] bg-[var(--surface-2)] space-y-3">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium text-[var(--text-secondary)]">
            Total Tagihan
          </span>
          <span className="text-xl font-bold font-mono text-[var(--text-primary)]">
            {formatIDR(subtotal)}
          </span>
        </div>

        <button
          type="button"
          disabled={items.length === 0 || !shift}
          onClick={handleOpenCheckout}
          className="btn-primary w-full text-sm flex items-center justify-center gap-2"
        >
          <CreditCard className="w-4 h-4" aria-hidden="true" />
          <span>Bayar ({formatIDR(subtotal)})</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 pb-28 lg:pb-8">
      {/* Header */}
      <header className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[var(--line)] pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            Kasir Penjualan
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Pilih produk atau tekan <kbd>/</kbd> untuk mencari nama, SKU, atau
            barcode.
          </p>
        </div>

        {currentBranch && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--line)] bg-[var(--surface-1)] text-[var(--text-primary)] self-start sm:self-auto">
            <Building2
              className="w-3.5 h-3.5 text-[var(--accent-text)]"
              aria-hidden="true"
            />
            <span>{currentBranch.name}</span>
          </div>
        )}
      </header>

      <section className="surface-card rounded-xl p-3 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <div className="text-sm">
          <span className="font-semibold text-[var(--text-primary)]">
            Shift Kasir:{" "}
          </span>
          <span
            className={
              shift ? "text-[var(--accent-text)]" : "text-[var(--text-muted)]"
            }
          >
            {shiftLoading ? "Memuat..." : shift ? "Aktif" : "Belum dibuka"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {shift ? (
            <button
              type="button"
              onClick={closeShift}
              disabled={shiftBusy || shiftLoading}
              className="btn-secondary text-xs"
            >
              Tutup Shift
            </button>
          ) : (
            <button
              type="button"
              onClick={openShift}
              disabled={shiftBusy || shiftLoading}
              className="btn-primary text-xs"
            >
              Buka Shift
            </button>
          )}
        </div>
        {shift && (
          <div className="w-full sm:w-auto sm:min-w-64 rounded-lg bg-[var(--surface-2)] px-3 py-2 text-xs">
            <div className="flex justify-between gap-4">
              <span className="text-[var(--text-secondary)]">
                Kas diharapkan
              </span>
              <strong className="font-mono text-[var(--text-primary)]">
                {formatIDR(shift.expected_cash || 0)}
              </strong>
            </div>
            <div className="flex justify-between gap-4 mt-1">
              <span className="text-[var(--text-secondary)]">
                Kas awal otomatis
              </span>
              <strong className="font-mono text-[var(--text-primary)]">
                {formatIDR(shift.opening_cash || 0)}
              </strong>
            </div>
          </div>
        )}
        {shiftError && (
          <p className="text-xs text-[var(--danger-text)]" role="alert">
            {shiftError}
          </p>
        )}
        {shiftSummary && (
          <p
            className="w-full text-xs text-[var(--text-secondary)]"
            role="status"
          >
            Shift ditutup otomatis. Saldo kas sistem{" "}
            {formatIDR(shiftSummary.expected)}.
          </p>
        )}
        {legacyOfflineCount > 0 && (
          <p className="text-xs text-[var(--warning-text)]" role="status">
            Ada {legacyOfflineCount} transaksi offline lama yang belum
            dikonfirmasi. Periksa Riwayat Transaksi sebelum mengulangnya.
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Catalog Column */}
        <div className="lg:col-span-8 space-y-4">
          <div className="surface-card rounded-xl p-3 space-y-3">
            <div className="relative">
              <label htmlFor="pos-search-input" className="sr-only">
                Cari nama produk, SKU, atau barcode
              </label>
              <Search
                className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                id="pos-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || !searchQuery.trim()) return;
                  e.preventDefault();
                  const scannedCode = searchQuery.trim().toLocaleLowerCase();
                  const addScannedProduct = (product?: Product) => {
                    if (!product) return false;
                    if (product.stock <= 0) {
                      setLoadError(`${product.name} sedang kehabisan stok.`);
                      return true;
                    }
                    addItem(product);
                    setSearchQuery("");
                    return true;
                  };
                  const exactProduct = products.find(
                    (product) =>
                      product.barcode?.toLocaleLowerCase() === scannedCode ||
                      product.sku.toLocaleLowerCase() === scannedCode,
                  );
                  if (addScannedProduct(exactProduct)) return;
                  apiRequest<{ products: Product[] }>(
                    `/products?limit=150&q=${encodeURIComponent(searchQuery.trim())}`,
                  )
                    .then((res) => {
                      const match = res.products?.find(
                        (product) =>
                          product.barcode?.toLocaleLowerCase() ===
                            scannedCode ||
                          product.sku.toLocaleLowerCase() === scannedCode,
                      );
                      if (!addScannedProduct(match)) {
                        setLoadError("Barcode atau SKU tidak ditemukan.");
                      }
                    })
                    .catch((err: any) =>
                      setLoadError(err?.message || "Gagal mencari produk."),
                    );
                }}
                placeholder="Cari nama produk, SKU, atau barcode..."
                className="input-field w-full pl-10 pr-12 text-sm"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Hapus kata kunci pencarian"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : (
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-[var(--line)] bg-[var(--surface-2)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]" aria-hidden="true">
                  / untuk cari
                </span>
              )}
            </div>

            <div
              className="flex items-center gap-2 overflow-x-auto pb-1"
              role="tablist"
              aria-label="Kategori produk"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedCategory === ""}
                onClick={() => setSelectedCategory("")}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors ${
                  selectedCategory === ""
                    ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                    : "bg-[var(--surface-2)] text-[var(--text-secondary)] border-[var(--line)] hover:text-[var(--text-primary)]"
                }`}
              >
                Semua ({products.length})
              </button>
              {categories.map((c) => {
                const selected = selectedCategory === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setSelectedCategory(c.id)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors ${
                      selected
                        ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                        : "bg-[var(--surface-2)] text-[var(--text-secondary)] border-[var(--line)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>

          {loadError ? (
            <div
              role="alert"
              className="surface-card rounded-xl p-6 text-center space-y-3 border-[var(--danger-border)]"
            >
              <AlertCircle
                className="w-7 h-7 text-[var(--danger-text)] mx-auto"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Gagal memuat katalog produk
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                {loadError}
              </p>
              <button
                type="button"
                onClick={loadProducts}
                className="btn-secondary px-4 text-xs inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Muat Ulang</span>
              </button>
            </div>
          ) : loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {[...Array(8)].map((_, idx) => (
                <div
                  key={idx}
                  className="h-36 surface-card rounded-xl p-3 animate-pulse"
                />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="surface-card rounded-xl p-10 text-center">
              <ShoppingBag
                className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-2"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Produk tidak ditemukan
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Ubah kata kunci pencarian atau pilih kategori Semua.
              </p>
              {(searchQuery || selectedCategory) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedCategory("");
                  }}
                  className="btn-secondary px-4 text-xs mt-4 inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset Filter</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {products.map((p) => {
                const isOutOfStock = p.stock <= 0;
                const isLowStock = p.stock > 0 && p.stock <= 5;
                const cartItem = items.find((i) => i.product.id === p.id);
                const cartQty = cartItem?.quantity || 0;

                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={isOutOfStock}
                    onClick={() => addItem(p)}
                    aria-label={`${p.name}, harga ${formatIDR(p.selling_price)}, stok ${p.stock}`}
                    className={`min-w-0 text-left surface-card rounded-xl p-3 sm:p-3.5 flex flex-col justify-between min-h-[136px] transition-colors ${
                      isOutOfStock
                        ? "opacity-50"
                        : cartQty > 0
                          ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                          : "hover:border-[var(--line-strong)] hover:bg-[var(--surface-2)]"
                    }`}
                  >
                    <div className="w-full">
                      <div className="flex items-center justify-between gap-1.5 mb-2">
                        <span className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                          {p.sku}
                        </span>
                        <span
                          className={`text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded border ${
                            isOutOfStock
                              ? "bg-[var(--danger-soft)] text-[var(--danger-text)] border-[var(--danger-border)]"
                              : isLowStock
                                ? "bg-[var(--warning-soft)] text-[var(--warning-text)] border-[var(--warning-border)]"
                                : "bg-[var(--surface-2)] text-[var(--text-secondary)] border-[var(--line)]"
                          }`}
                        >
                          {p.stock > 0
                            ? `${p.stock} ${p.unit_symbol || "pcs"}`
                            : "Habis"}
                        </span>
                      </div>

                      <h3 className="text-sm font-semibold text-[var(--text-primary)] line-clamp-2 leading-snug">
                        {p.name}
                      </h3>
                      {p.category_name && (
                        <p className="text-xs text-[var(--text-muted)] mt-1 truncate">
                          {p.category_name}
                        </p>
                      )}
                    </div>

                    <div className="w-full mt-3 pt-2.5 border-t border-[var(--line-subtle)] flex items-center justify-between">
                      <span className="text-sm font-bold font-mono text-[var(--accent-text)]">
                        {formatIDR(p.selling_price)}
                      </span>
                      {cartQty > 0 ? (
                        <span className="px-2 py-0.5 rounded bg-[var(--accent)] text-[var(--accent-fg)] font-mono font-bold text-xs">
                          {cartQty}x
                        </span>
                      ) : (
                        <Plus
                          className="w-4 h-4 text-[var(--text-muted)]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Desktop Cart Panel */}
        <aside
          aria-label="Keranjang belanja"
          className="hidden lg:block lg:col-span-4"
        >
          <div className="surface-card rounded-xl flex flex-col h-[calc(100vh-8.5rem)] sticky top-5 overflow-hidden">
            {renderCartContent()}
          </div>
        </aside>
      </div>

      {/* Mobile Fixed Cart Bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[var(--surface-1)] border-t border-[var(--line)] px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex items-center justify-between gap-2.5 shadow-lg">
        <div className="min-w-0">
          <p className="text-xs text-[var(--text-muted)]">
            {totalCartItems} item di keranjang
          </p>
          <p className="text-base font-bold font-mono text-[var(--text-primary)] truncate">
            {formatIDR(subtotal)}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsMobileCartOpen(true)}
            className="btn-secondary px-3.5 text-xs"
          >
            Keranjang
          </button>
          <button
            type="button"
            disabled={items.length === 0 || !shift}
            onClick={handleOpenCheckout}
            className="btn-primary px-4 text-xs"
          >
            Bayar
          </button>
        </div>
      </div>

      {/* Mobile Cart Sheet */}
      {isMobileCartOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/55"
          role="dialog"
          aria-modal="true"
          aria-label="Keranjang belanja"
          onClick={() => setIsMobileCartOpen(false)}
        >
          <div
            className="w-full max-h-[88dvh] bg-[var(--surface-1)] rounded-t-2xl flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-end p-2 border-b border-[var(--line-subtle)]">
              <button
                type="button"
                onClick={() => setIsMobileCartOpen(false)}
                aria-label="Tutup keranjang"
                className="w-11 h-11 flex items-center justify-center text-[var(--text-secondary)]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            {renderCartContent()}
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      {isCheckoutOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="checkout-modal-title"
          onClick={() => setIsCheckoutOpen(false)}
        >
          <div
            className="surface-card rounded-xl w-full max-w-md max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-[var(--line)] flex items-center justify-between">
              <h2
                id="checkout-modal-title"
                className="text-base font-bold text-[var(--text-primary)]"
              >
                Pembayaran Kasir
              </h2>
              <button
                type="button"
                onClick={() => setIsCheckoutOpen(false)}
                aria-label="Tutup dialog pembayaran"
                className="w-10 h-10 flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-2)]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-5 min-h-0 overflow-y-auto overscroll-contain">
              <div className="p-4 surface-inset rounded-lg flex items-center justify-between">
                <span className="text-sm font-medium text-[var(--text-secondary)]">
                  Perkiraan Tagihan
                </span>
                <span className="text-2xl font-bold font-mono text-[var(--accent-text)]">
                  {formatIDR(estimatedTotal)}
                </span>
              </div>

              <div>
                <label
                  htmlFor="checkout-customer"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                >
                  Pelanggan / Member (opsional)
                </label>
                <select
                  id="checkout-customer"
                  value={selectedCustomerId}
                  onChange={(e) => {
                    setSelectedCustomerId(e.target.value);
                    setLoyaltyPointsToRedeem(0);
                  }}
                  className="input-field w-full text-sm"
                >
                  <option value="">Transaksi umum</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name} · {customer.phone || "tanpa nomor"} ·{" "}
                      {customer.points_balance} poin
                    </option>
                  ))}
                </select>
              </div>
              {selectedCustomer && (
                <div className="rounded-lg surface-inset p-3 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        Poin tersedia: {selectedCustomer.points_balance}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        100 poin = Rp10.000 potongan
                      </p>
                    </div>
                    <label htmlFor="loyalty-points" className="sr-only">
                      Poin yang digunakan
                    </label>
                    <input
                      id="loyalty-points"
                      type="number"
                      min={0}
                      max={Math.min(
                        selectedCustomer.points_balance,
                        Math.floor(subtotal / 100),
                      )}
                      step={1}
                      disabled={paymentMethod === "qris"}
                      value={loyaltyPointsToRedeem || ""}
                      onChange={(e) =>
                        setLoyaltyPointsToRedeem(
                          Math.max(
                            0,
                            Math.min(
                              Number(e.target.value) || 0,
                              selectedCustomer.points_balance,
                              Math.floor(subtotal / 100),
                            ),
                          ),
                        )
                      }
                      className="input-field w-28 text-right font-mono text-sm"
                      placeholder="0 poin"
                    />
                  </div>
                  {loyaltyPointsToRedeem > 0 && (
                    <p className="text-xs text-[var(--accent-text)]">
                      Potongan poin {formatIDR(loyaltyDiscount)} · perkiraan
                      tagihan {formatIDR(estimatedTotal)} sebelum promo
                    </p>
                  )}
                  {paymentMethod === "qris" && (
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Penukaran poin tunai/kartu/transfer saja.
                    </p>
                  )}
                </div>
              )}
              <div>
                <label
                  htmlFor="checkout-promo"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                >
                  Kode promo (opsional)
                </label>
                <input
                  id="checkout-promo"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  disabled={paymentMethod === "qris" || isSplitPayment}
                  className="input-field w-full text-sm"
                  placeholder="Contoh: HEMAT10"
                />
                {paymentMethod === "qris" && (
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                    Ganti metode pembayaran untuk memakai kode promo.
                  </p>
                )}
                {isSplitPayment && (
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                    Matikan pembayaran campuran untuk memakai kode promo.
                  </p>
                )}
              </div>

              {checkoutError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-[var(--danger-soft)] border border-[var(--danger-border)] text-[var(--danger-text)] text-xs flex items-start gap-2"
                >
                  <AlertCircle
                    className="w-4 h-4 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{checkoutError}</span>
                </div>
              )}

              <div>
                {paymentMethod === "cash" && (
                  <label className="mb-3 flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={isSplitPayment}
                      disabled={Boolean(promoCode.trim())}
                      onChange={(e) => {
                        setIsSplitPayment(e.target.checked);
                        if (!e.target.checked) {
                          setSplitPaymentAmount(0);
                          setCashTendered(estimatedTotal);
                        }
                      }}
                    />
                    <span>Bagi pembayaran (tunai + transfer/debit)</span>
                  </label>
                )}
                {isSplitPayment && paymentMethod === "cash" && (
                  <div className="mb-4 grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor="split-payment-method"
                        className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
                      >
                        Metode kedua
                      </label>
                      <select
                        id="split-payment-method"
                        value={splitPaymentMethod}
                        onChange={(e) =>
                          setSplitPaymentMethod(
                            e.target.value as "transfer" | "debit",
                          )
                        }
                        className="input-field w-full text-sm"
                      >
                        <option value="transfer">Transfer</option>
                        <option value="debit">Kartu debit</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="split-payment-amount"
                        className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
                      >
                        Nominal kedua
                      </label>
                      <input
                        id="split-payment-amount"
                        type="number"
                        min={0}
                        max={Math.max(0, estimatedTotal - 1)}
                        value={splitPaymentAmount || ""}
                        onChange={(e) => {
                          const amount = Math.max(
                            0,
                            Math.min(
                              Number(e.target.value) || 0,
                              Math.max(0, estimatedTotal - 1),
                            ),
                          );
                          setSplitPaymentAmount(amount);
                          setCashTendered(Math.max(0, estimatedTotal - amount));
                        }}
                        className="input-field w-full text-sm font-mono"
                        placeholder="Rp"
                      />
                    </div>
                  </div>
                )}
                <p className="text-xs font-semibold text-[var(--text-primary)] mb-2">
                  Metode Pembayaran
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: "cash", label: "Tunai", icon: Banknote },
                    { id: "qris", label: "QRIS (simulasi)", icon: QrCode },
                    { id: "transfer", label: "Transfer", icon: Building2 },
                    { id: "debit", label: "Kartu Debit", icon: CreditCard },
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        disabled={m.id === "qris" && Boolean(promoCode.trim())}
                        aria-pressed={active}
                        onClick={() => handleSelectPaymentMethod(m.id as any)}
                        className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                          active
                            ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent-text)]"
                            : "bg-[var(--surface-1)] border-[var(--line)] text-[var(--text-secondary)] hover:bg-[var(--surface-2)]"
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {paymentMethod === "cash" && (
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="cash-tendered-input"
                      className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5"
                    >
                      Uang Diterima (IDR)
                    </label>
                    <input
                      id="cash-tendered-input"
                      type="number"
                      min={0}
                      value={cashTendered || ""}
                      onChange={(e) => setCashTendered(Number(e.target.value))}
                      className="input-field w-full px-3 text-base font-mono font-bold"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {quickCashOptions.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setCashTendered(amt)}
                        className="min-h-[38px] px-3 rounded-md border border-[var(--line)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-xs font-mono font-semibold text-[var(--text-primary)]"
                      >
                        {amt === cashDue ? "Uang Pas" : formatIDR(amt)}
                      </button>
                    ))}
                  </div>

                  <div className="p-3 rounded-lg surface-inset flex items-center justify-between text-sm">
                    <span className="text-[var(--text-secondary)]">
                      {cashTendered < cashDue ? "Masih kurang" : "Kembalian"}
                    </span>
                    <span className="font-mono font-bold text-[var(--text-primary)]">
                      {formatIDR(Math.abs(cashTendered - cashDue))}
                    </span>
                  </div>
                </div>
              )}

              {paymentMethod === "qris" && (
                <div className="p-4 surface-inset rounded-lg flex flex-col items-center text-center space-y-3">
                  {qrisStatus === "paid" ? (
                    <div className="py-4 space-y-2">
                      <CheckCircle2
                        className="w-10 h-10 text-[var(--accent-text)] mx-auto"
                        aria-hidden="true"
                      />
                      <p className="text-sm font-bold text-[var(--text-primary)]">
                        Simulasi QRIS selesai
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Keranjang tetap tersedia untuk pembayaran sebenarnya.
                      </p>
                    </div>
                  ) : qrisPayUrl ? (
                    <>
                      <div className="p-3 bg-white rounded-lg border border-[var(--line)]">
                        <QRCodeSVG value={qrisPayUrl} size={160} />
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Menunggu konfirmasi simulasi sebesar{" "}
                        <strong className="font-mono">
                          {formatIDR(subtotal)}
                        </strong>
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-[var(--text-muted)]">
                      Menyiapkan kode QRIS...
                    </p>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={
                  checkoutLoading ||
                  (paymentMethod === "cash" && cashTendered < cashDue) ||
                  (paymentMethod === "qris" && qrisStatus !== "paid")
                }
                onClick={executeCheckout}
                className="btn-primary sticky bottom-0 w-full text-sm shadow-md"
              >
                {checkoutLoading
                  ? "Memproses Transaksi..."
                  : paymentMethod === "qris"
                    ? "Tutup simulasi"
                    : "Selesaikan Transaksi"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Modal */}
      {completedSale && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="receipt-modal-title"
          onClick={() => setCompletedSale(null)}
        >
          <div
            className="surface-card rounded-xl w-full max-w-sm overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-[var(--line)] flex items-center justify-between">
              <div className="flex items-center gap-2 text-[var(--accent-text)]">
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                <h2
                  id="receipt-modal-title"
                  className="text-sm font-bold text-[var(--text-primary)]"
                >
                  Transaksi Berhasil
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCompletedSale(null)}
                aria-label="Tutup struk"
                className="w-10 h-10 flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-2)]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div
              id="printable-receipt"
              className="p-5 bg-white text-zinc-900 font-mono text-xs space-y-3 max-h-[65vh] overflow-y-auto"
            >
              <div className="text-center border-b border-dashed border-zinc-300 pb-3">
                <p className="font-bold text-sm">
                  {user?.business_name || "Sentosa POS"}
                </p>
                <p>{completedSale.branch_name}</p>
                <p className="text-[11px] text-zinc-600 mt-1">
                  {completedSale.receipt_number}
                </p>
                <p className="text-[11px] text-zinc-600">
                  {new Date(completedSale.created_at).toLocaleString("id-ID")}
                </p>
              </div>

              <div className="space-y-1.5 border-b border-dashed border-zinc-300 pb-3">
                {completedSale.lines.map((line, idx) => (
                  <div key={idx} className="flex justify-between gap-2">
                    <div>
                      <p className="font-semibold">{line.product_name}</p>
                      <p className="text-[11px] text-zinc-600">
                        {line.quantity} x {formatIDR(line.unit_price)}
                      </p>
                    </div>
                    <span className="font-semibold shrink-0">
                      {formatIDR(line.subtotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                <div className="flex justify-between font-bold text-sm">
                  <span>TOTAL</span>
                  <span>{formatIDR(completedSale.total_amount)}</span>
                </div>
                <div className="flex justify-between text-zinc-700">
                  <span>
                    Bayar ({completedSale.payment_method.toUpperCase()})
                  </span>
                  <span>{formatIDR(completedSale.amount_paid)}</span>
                </div>
                <div className="flex justify-between text-zinc-700">
                  <span>Kembalian</span>
                  <span>{formatIDR(completedSale.change_due)}</span>
                </div>
              </div>

              <p className="text-center text-[11px] text-zinc-600 pt-2 border-t border-dashed border-zinc-300">
                Kasir: {completedSale.cashier_name}
              </p>
            </div>

            <div className="p-4 border-t border-[var(--line)] flex gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-secondary flex-1 text-xs flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>Cetak Struk</span>
              </button>
              <button
                type="button"
                onClick={() => setCompletedSale(null)}
                className="btn-primary flex-1 text-xs"
              >
                Transaksi Baru
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
