import{C as e}from"./index-CMGzMe5L.js";var t={name:`file-down`,size:24,node:[[`path`,{d:`M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z`,key:`1oefj6`}],[`path`,{d:`M14 2v5a1 1 0 0 0 1 1h5`,key:`wfsgrz`}],[`path`,{d:`M12 18v-6`,key:`17g6i2`}],[`path`,{d:`m9 15 3 3 3-3`,key:`1npd3o`}]]};t.node;var n=e(t),r=e=>new Intl.NumberFormat(`id-ID`,{style:`currency`,currency:`IDR`,maximumFractionDigits:0}).format(e||0),i=e=>(e?new Date(e):new Date).toLocaleDateString(`id-ID`,{weekday:`long`,year:`numeric`,month:`long`,day:`numeric`}),a=e=>(e?new Date(e):new Date).toLocaleDateString(`id-ID`,{day:`2-digit`,month:`short`,year:`numeric`,hour:`2-digit`,minute:`2-digit`}),o=()=>`
  @page {
    size: A4 portrait;
    margin: 12mm 14mm 14mm 14mm;
  }
  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    color: #0f172a;
    background-color: #ffffff;
    font-size: 11px;
    line-height: 1.45;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  .no-print {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #0f172a;
    color: #f8fafc;
    padding: 12px 20px;
    position: sticky;
    top: 0;
    z-index: 1000;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  }
  .no-print button {
    cursor: pointer;
    border: none;
    padding: 8px 16px;
    border-radius: 8px;
    font-weight: 600;
    font-size: 12px;
    transition: all 0.2s;
  }
  .btn-print {
    background: #059669;
    color: #ffffff;
  }
  .btn-print:hover {
    background: #10b981;
  }
  .btn-close {
    background: #334155;
    color: #cbd5e1;
    margin-right: 8px;
  }
  .btn-close:hover {
    background: #475569;
    color: #ffffff;
  }
  .container {
    max-width: 100%;
    margin: 0 auto;
    padding: 16px 20px;
  }
  @media print {
    .no-print {
      display: none !important;
    }
    .container {
      padding: 0 !important;
    }
  }
  .header {
    border-bottom: 2px solid #059669;
    padding-bottom: 12px;
    margin-bottom: 16px;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
  }
  .brand-title {
    font-size: 18px;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: -0.5px;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .brand-badge {
    background: #ecfdf5;
    color: #059669;
    border: 1px solid #a7f3d0;
    font-size: 10px;
    font-weight: 700;
    padding: 2px 6px;
    border-radius: 4px;
    text-transform: uppercase;
  }
  .brand-subtitle {
    font-size: 11px;
    color: #475569;
    margin-top: 3px;
  }
  .meta-box {
    text-align: right;
    font-size: 10px;
    color: #475569;
    line-height: 1.5;
  }
  .meta-box strong {
    color: #0f172a;
  }
  .doc-title-block {
    text-align: center;
    margin-bottom: 16px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 10px 14px;
  }
  .doc-title {
    font-size: 14px;
    font-weight: 800;
    text-transform: uppercase;
    color: #0f172a;
    letter-spacing: 0.5px;
  }
  .doc-subtitle {
    font-size: 11px;
    color: #64748b;
    margin-top: 2px;
  }
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    margin-bottom: 16px;
  }
  .kpi-card {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 10px 12px;
  }
  .kpi-label {
    font-size: 9.5px;
    font-weight: 600;
    color: #64748b;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 4px;
  }
  .kpi-value {
    font-size: 14px;
    font-weight: 800;
    color: #0f172a;
    font-family: monospace, sans-serif;
  }
  .kpi-sub {
    font-size: 9px;
    color: #94a3b8;
    margin-top: 2px;
  }
  .section-title {
    font-size: 12px;
    font-weight: 700;
    color: #0f172a;
    margin-bottom: 8px;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .section-title::before {
    content: "";
    display: inline-block;
    width: 4px;
    height: 12px;
    background: #059669;
    border-radius: 2px;
  }
  .styled-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 16px;
    font-size: 10.5px;
  }
  .styled-table th {
    background: #f1f5f9;
    color: #334155;
    font-weight: 700;
    text-align: left;
    padding: 7px 10px;
    border-top: 1px solid #cbd5e1;
    border-bottom: 2px solid #cbd5e1;
    text-transform: uppercase;
    font-size: 9.5px;
    letter-spacing: 0.3px;
  }
  .styled-table td {
    padding: 7px 10px;
    border-bottom: 1px solid #e2e8f0;
    color: #1e293b;
    vertical-align: middle;
  }
  .styled-table tbody tr:nth-child(even) {
    background-color: #f8fafc;
  }
  .styled-table tfoot td {
    background: #f1f5f9;
    font-weight: 700;
    border-top: 2px solid #cbd5e1;
    border-bottom: 2px solid #cbd5e1;
    color: #0f172a;
  }
  .text-right {
    text-align: right !important;
  }
  .text-center {
    text-align: center !important;
  }
  .font-mono {
    font-family: monospace, sans-serif;
  }
  .payment-box {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin-bottom: 16px;
  }
  .payment-item {
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 10px 14px;
    background: #ffffff;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .tag {
    display: inline-block;
    padding: 2px 7px;
    border-radius: 9999px;
    font-size: 9.5px;
    font-weight: 600;
  }
  .tag-success {
    background: #ecfdf5;
    color: #065f46;
    border: 1px solid #a7f3d0;
  }
  .tag-blue {
    background: #eff6ff;
    color: #1e40af;
    border: 1px solid #bfdbfe;
  }
  .tag-danger {
    background: #fef2f2;
    color: #991b1b;
    border: 1px solid #fecaca;
  }
  .tag-warning {
    background: #fffbeb;
    color: #92400e;
    border: 1px solid #fde68a;
  }
  .signatures {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 20px;
    margin-top: 32px;
    page-break-inside: avoid;
  }
  .signature-box {
    text-align: center;
    border: 1px dashed #cbd5e1;
    border-radius: 8px;
    padding: 12px 10px 10px;
    background: #ffffff;
  }
  .signature-role {
    font-size: 10px;
    font-weight: 700;
    color: #475569;
    text-transform: uppercase;
    margin-bottom: 48px;
  }
  .signature-line {
    border-top: 1px solid #64748b;
    width: 80%;
    margin: 0 auto 4px;
  }
  .signature-name {
    font-size: 10px;
    font-weight: 600;
    color: #0f172a;
  }
  .footer {
    border-top: 1px solid #e2e8f0;
    margin-top: 24px;
    padding-top: 8px;
    font-size: 9px;
    color: #64748b;
    display: flex;
    justify-content: space-between;
    align-items: center;
    page-break-inside: avoid;
  }
`;function s(e,t){let n=`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${e}</title>
  <style>${o()}</style>
</head>
<body>
  <div class="no-print">
    <div>
      <strong style="font-size: 13px;">Pratinjau PDF: ${e}</strong>
      <span style="font-size: 11px; opacity: 0.8; margin-left: 10px;">
        Pilih tujuan "Save as PDF" / "Simpan sebagai PDF" pada dialog cetak browser
      </span>
    </div>
    <div>
      <button class="btn-close" onclick="window.close()">Tutup Pratinjau</button>
      <button class="btn-print" onclick="window.print()">🖨️ Cetak / Simpan PDF</button>
    </div>
  </div>
  <div class="container">
    ${t}
  </div>
  <script>
    window.addEventListener('load', () => {
      setTimeout(() => {
        window.print();
      }, 500);
    });
  <\/script>
</body>
</html>`,r=window.open(``,`_blank`,`width=950,height=800`);if(r)r.document.open(),r.document.write(n),r.document.close(),r.focus();else{let e=document.createElement(`iframe`);e.style.position=`fixed`,e.style.right=`0`,e.style.bottom=`0`,e.style.width=`0`,e.style.height=`0`,e.style.border=`0`,document.body.appendChild(e);let t=e.contentWindow?.document;t&&(t.open(),t.write(n),t.close(),e.contentWindow?.focus(),setTimeout(()=>{e.contentWindow?.print(),setTimeout(()=>document.body.removeChild(e),3e3)},500))}}function c(e){let{data:t,profitLoss:n,branchName:o=`Cabang Sentosa`,businessName:c=`Sentosa Retail Group`,dateRange:l,userName:u=`Kasir / Petugas`}=e,d=t.summary||{total_sales:0,total_orders:0,cash_sales:0,non_cash_sales:0,items_sold:0,average_order_value:0},f={today:`Hari Ini (`+i()+`)`,"7days":`7 Hari Terakhir (Hingga `+i()+`)`,"30days":`30 Hari Terakhir (Hingga `+i()+`)`}[l],p=d.total_sales>0?Math.round(d.cash_sales/d.total_sales*100):0,m=d.total_sales>0?100-p:0,h=(t.top_products||[]).map((e,t)=>{let n=d.total_sales>0?Math.round(e.total_sales/d.total_sales*100):0;return`
      <tr>
        <td class="text-center font-mono"><strong>#${t+1}</strong></td>
        <td><strong>${e.product_name}</strong></td>
        <td class="text-center font-mono">${e.total_qty.toLocaleString(`id-ID`)} unit</td>
        <td class="text-right font-mono">${r(e.total_sales)}</td>
        <td class="text-center font-mono">${n}%</td>
      </tr>
    `}).join(``),g=(t.cashier_performance||[]).map((e,t)=>`
      <tr>
        <td class="text-center font-mono">${t+1}</td>
        <td><strong>${e.cashier_name}</strong></td>
        <td class="text-center font-mono">${e.total_orders.toLocaleString(`id-ID`)} struk</td>
        <td class="text-right font-mono">${r(e.total_sales)}</td>
      </tr>
    `).join(``),_=`
    <div class="header">
      <div>
        <div class="brand-title">
          <span>${c}</span>
          <span class="brand-badge">Sistem POS Resmi</span>
        </div>
        <div class="brand-subtitle">Cabang: <strong>${o}</strong></div>
      </div>
      <div class="meta-box">
        <div>Waktu Cetak: <strong>${a()}</strong></div>
        <div>Dicetak Oleh: <strong>${u}</strong></div>
        <div>Status Dokumen: <strong style="color: #059669;">Terverifikasi</strong></div>
      </div>
    </div>

    <div class="doc-title-block">
      <div class="doc-title">Laporan Kinerja & Ringkasan Penjualan</div>
      <div class="doc-subtitle">Periode Pelaporan: <strong>${f}</strong></div>
    </div>

    <!-- KPI Summary Grid -->
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Total Omset Penjualan</div>
        <div class="kpi-value" style="color: #059669;">${r(d.total_sales)}</div>
        <div class="kpi-sub">Pendapatan bersih transaksi</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Total Transaksi Selesai</div>
        <div class="kpi-value">${d.total_orders} <span style="font-size: 11px; font-weight: normal; color: #64748b;">Struk</span></div>
        <div class="kpi-sub">Transaksi berhasil</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Total Item Terjual</div>
        <div class="kpi-value">${d.items_sold} <span style="font-size: 11px; font-weight: normal; color: #64748b;">Pcs</span></div>
        <div class="kpi-sub">Kuantitas produk fisik</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Rata-Rata Nilai Struk (AOV)</div>
        <div class="kpi-value">${r(d.average_order_value)}</div>
        <div class="kpi-sub">Nilai rata-rata per transaksi</div>
      </div>
    </div>

    <div class="section-title">Laba Kotor & Margin</div>
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">HPP</div>
        <div class="kpi-value">${r(n?.cogs||0)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Diskon</div>
        <div class="kpi-value">${r(n?.discount||0)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Laba Kotor</div>
        <div class="kpi-value" style="color: #059669;">${r(n?.gross_profit||0)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Margin Kotor</div>
        <div class="kpi-value">${(n?.gross_margin_percent||0).toFixed(1)}%</div>
      </div>
    </div>

    <!-- Payment Breakdown -->
    <div class="section-title">Distribusi Metode Pembayaran</div>
    <div class="payment-box">
      <div class="payment-item">
        <div>
          <div style="font-size: 10px; color: #64748b; font-weight: 600;">PEMBAYARAN TUNAI (CASH)</div>
          <div style="font-size: 13px; font-weight: 800; font-family: monospace; color: #059669;">${r(d.cash_sales)}</div>
        </div>
        <span class="tag tag-success">${p}% dari Total</span>
      </div>
      <div class="payment-item">
        <div>
          <div style="font-size: 10px; color: #64748b; font-weight: 600;">PEMBAYARAN NON-TUNAI (QRIS / TRANSFER / DEBIT)</div>
          <div style="font-size: 13px; font-weight: 800; font-family: monospace; color: #2563eb;">${r(d.non_cash_sales)}</div>
        </div>
        <span class="tag tag-blue">${m}% dari Total</span>
      </div>
    </div>

    <!-- Top Products Table -->
    <div class="section-title">Produk Paling Laris (Top Products)</div>
    <table class="styled-table">
      <thead>
        <tr>
          <th style="width: 50px;" class="text-center">Peringkat</th>
          <th>Nama Produk</th>
          <th style="width: 120px;" class="text-center">Kuantitas Terjual</th>
          <th style="width: 150px;" class="text-right">Total Penjualan</th>
          <th style="width: 100px;" class="text-center">Kontribusi</th>
        </tr>
      </thead>
      <tbody>
        ${h||`<tr><td colspan="5" class="text-center" style="padding: 16px; color: #94a3b8;">Belum ada penjualan tercatat pada periode ini.</td></tr>`}
      </tbody>
    </table>

    <!-- Cashier Performance Table -->
    <div class="section-title">Performa Petugas Kasir</div>
    <table class="styled-table">
      <thead>
        <tr>
          <th style="width: 50px;" class="text-center">No</th>
          <th>Nama Kasir</th>
          <th style="width: 150px;" class="text-center">Jumlah Transaksi</th>
          <th style="width: 180px;" class="text-right">Total Nilai Penjualan</th>
        </tr>
      </thead>
      <tbody>
        ${g||`<tr><td colspan="4" class="text-center" style="padding: 16px; color: #94a3b8;">Belum ada aktivitas kasir tercatat pada periode ini.</td></tr>`}
      </tbody>
    </table>

    <!-- Signatures -->
    <div class="signatures">
      <div class="signature-box">
        <div class="signature-role">Dibuat Oleh</div>
        <div class="signature-line"></div>
        <div class="signature-name">${u}</div>
      </div>
      <div class="signature-box">
        <div class="signature-role">Diperiksa Oleh</div>
        <div class="signature-line"></div>
        <div class="signature-name">Branch Manager / Supervisor</div>
      </div>
      <div class="signature-box">
        <div class="signature-role">Disetujui Oleh</div>
        <div class="signature-line"></div>
        <div class="signature-name">Owner / Store Management</div>
      </div>
    </div>

    <!-- Document Footer -->
    <div class="footer">
      <div>Dokumen ini dihasilkan secara otomatis oleh sistem <strong>Sentosa POS</strong>.</div>
      <div>Halaman 1 dari 1 · Ref ID: ${Math.random().toString(36).substring(2,9).toUpperCase()}</div>
    </div>
  `;s(`Laporan_Penjualan_${o.replace(/\s+/g,`_`)}_${l}`,_)}function l(e){let{sales:t,branchName:n=`Cabang Sentosa`,businessName:i=`Sentosa Retail Group`,userName:o=`Kasir / Petugas`}=e,c=0,l=0,u=0;t.forEach(e=>{e.status===`completed`?(c+=e.total_amount,l++):e.status===`voided`&&u++});let d=t.map((e,t)=>{let n=e.status===`voided`,i=n?`<span class="tag tag-danger">Dibatalkan (Void)</span>`:`<span class="tag tag-success">Selesai</span>`;return`
      <tr>
        <td class="text-center font-mono">${t+1}</td>
        <td class="font-mono"><strong>${e.receipt_number}</strong></td>
        <td>${a(e.created_at)}</td>
        <td>${e.cashier_name||`-`}</td>
        <td class="text-center"><span class="tag tag-blue">${e.payment_method.toUpperCase()}</span></td>
        <td class="text-center">${i}</td>
        <td class="text-right font-mono" style="${n?`text-decoration: line-through; color: #94a3b8;`:`font-weight: 700; color: #059669;`}">
          ${r(e.total_amount)}
        </td>
      </tr>
    `}).join(``),f=`
    <div class="header">
      <div>
        <div class="brand-title">
          <span>${i}</span>
          <span class="brand-badge">Rekap Transaksi</span>
        </div>
        <div class="brand-subtitle">Cabang: <strong>${n}</strong></div>
      </div>
      <div class="meta-box">
        <div>Tanggal Cetak: <strong>${a()}</strong></div>
        <div>Dicetak Oleh: <strong>${o}</strong></div>
        <div>Total Data: <strong>${t.length} Transaksi</strong></div>
      </div>
    </div>

    <div class="doc-title-block">
      <div class="doc-title">Laporan Rekapitulasi Riwayat Transaksi Penjualan</div>
      <div class="doc-subtitle">Daftar transaksi kasir terdata di cabang ${n}</div>
    </div>

    <!-- Mini KPI -->
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Total Omset Berhasil</div>
        <div class="kpi-value" style="color: #059669;">${r(c)}</div>
        <div class="kpi-sub">Total bersih dari transaksi sukses</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Transaksi Berhasil</div>
        <div class="kpi-value">${l} <span style="font-size: 11px; font-weight: normal; color: #64748b;">Struk</span></div>
        <div class="kpi-sub">Status: Selesai</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Transaksi Dibatalkan</div>
        <div class="kpi-value" style="color: #e11d48;">${u} <span style="font-size: 11px; font-weight: normal; color: #64748b;">Struk</span></div>
        <div class="kpi-sub">Status: Void</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Total Keseluruhan</div>
        <div class="kpi-value">${t.length} <span style="font-size: 11px; font-weight: normal; color: #64748b;">Record</span></div>
        <div class="kpi-sub">Semua status struk</div>
      </div>
    </div>

    <!-- Transactions Table -->
    <div class="section-title">Rincian Riwayat Transaksi</div>
    <table class="styled-table">
      <thead>
        <tr>
          <th style="width: 40px;" class="text-center">No</th>
          <th style="width: 140px;">No. Struk</th>
          <th style="width: 130px;">Waktu Transaksi</th>
          <th>Kasir</th>
          <th style="width: 90px;" class="text-center">Metode</th>
          <th style="width: 110px;" class="text-center">Status</th>
          <th style="width: 130px;" class="text-right">Total Transaksi</th>
        </tr>
      </thead>
      <tbody>
        ${d||`<tr><td colspan="7" class="text-center" style="padding: 16px; color: #94a3b8;">Tidak ada riwayat transaksi.</td></tr>`}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="6" class="text-right">TOTAL OMSET TRANSAKSI SUKSES:</td>
          <td class="text-right font-mono" style="color: #059669; font-size: 12px;">${r(c)}</td>
        </tr>
      </tfoot>
    </table>

    <!-- Signatures -->
    <div class="signatures">
      <div class="signature-box">
        <div class="signature-role">Dibuat Oleh</div>
        <div class="signature-line"></div>
        <div class="signature-name">${o}</div>
      </div>
      <div class="signature-box">
        <div class="signature-role">Diperiksa Oleh</div>
        <div class="signature-line"></div>
        <div class="signature-name">Head Cashier / Supervisor</div>
      </div>
      <div class="signature-box">
        <div class="signature-role">Disetujui Oleh</div>
        <div class="signature-line"></div>
        <div class="signature-name">Store Manager</div>
      </div>
    </div>

    <!-- Document Footer -->
    <div class="footer">
      <div>Dokumen ini dihasilkan secara otomatis oleh sistem <strong>Sentosa POS</strong>.</div>
      <div>Waktu Cetak: ${a()}</div>
    </div>
  `;s(`Laporan_Transaksi_${n.replace(/\s+/g,`_`)}`,f)}function u(e){let{inventory:t,branchName:n=`Cabang Sentosa`,businessName:r=`Sentosa Retail Group`,userName:i=`Petugas Inventaris`}=e,o=t.length,c=0,l=0,u=0;t.forEach(e=>{c+=e.stock_quantity,e.stock_quantity<=0?u++:e.stock_quantity<=e.min_stock_alert&&l++});let d=t.map((e,t)=>{let n=`<span class="tag tag-success">Aman</span>`;return e.stock_quantity<=0?n=`<span class="tag tag-danger">Habis</span>`:e.stock_quantity<=e.min_stock_alert&&(n=`<span class="tag tag-warning">Menipis</span>`),`
      <tr>
        <td class="text-center font-mono">${t+1}</td>
        <td><strong>${e.product_name}</strong></td>
        <td class="font-mono" style="color: #64748b;">${e.sku||`-`}</td>
        <td>${e.category_name||`-`}</td>
        <td class="text-center font-mono" style="font-weight: 700; font-size: 11px;">
          ${e.stock_quantity.toLocaleString(`id-ID`)}
        </td>
        <td class="text-center">${e.unit_symbol||`Pcs`}</td>
        <td class="text-center font-mono" style="color: #64748b;">${e.min_stock_alert}</td>
        <td class="text-center">${n}</td>
      </tr>
    `}).join(``),f=`
    <div class="header">
      <div>
        <div class="brand-title">
          <span>${r}</span>
          <span class="brand-badge">Laporan Stok</span>
        </div>
        <div class="brand-subtitle">Cabang: <strong>${n}</strong></div>
      </div>
      <div class="meta-box">
        <div>Tanggal Cetak: <strong>${a()}</strong></div>
        <div>Dicetak Oleh: <strong>${i}</strong></div>
        <div>Total Produk Terdaftar: <strong>${o} SKU</strong></div>
      </div>
    </div>

    <div class="doc-title-block">
      <div class="doc-title">Laporan Posisi Stok & Status Inventaris</div>
      <div class="doc-subtitle">Monitoring ketersediaan barang dan peringatan stok minimum</div>
    </div>

    <!-- Mini KPI -->
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Total Varian Produk</div>
        <div class="kpi-value">${o} <span style="font-size: 11px; font-weight: normal; color: #64748b;">Item</span></div>
        <div class="kpi-sub">Total master produk aktif</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Total Fisik Barang</div>
        <div class="kpi-value" style="color: #059669;">${c.toLocaleString(`id-ID`)} <span style="font-size: 11px; font-weight: normal; color: #64748b;">Unit</span></div>
        <div class="kpi-sub">Akumulasi kuantitas stok</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Stok Menipis (Warning)</div>
        <div class="kpi-value" style="color: #d97706;">${l} <span style="font-size: 11px; font-weight: normal; color: #64748b;">Item</span></div>
        <div class="kpi-sub">Di bawah batas aman</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Stok Habis (Kosong)</div>
        <div class="kpi-value" style="color: #dc2626;">${u} <span style="font-size: 11px; font-weight: normal; color: #64748b;">Item</span></div>
        <div class="kpi-sub">Segera lakukan restock</div>
      </div>
    </div>

    <!-- Inventory Table -->
    <div class="section-title">Daftar Stok Produk</div>
    <table class="styled-table">
      <thead>
        <tr>
          <th style="width: 40px;" class="text-center">No</th>
          <th>Nama Produk</th>
          <th style="width: 100px;">SKU</th>
          <th style="width: 120px;">Kategori</th>
          <th style="width: 90px;" class="text-center">Stok Fisik</th>
          <th style="width: 70px;" class="text-center">Satuan</th>
          <th style="width: 80px;" class="text-center">Batas Min</th>
          <th style="width: 90px;" class="text-center">Status</th>
        </tr>
      </thead>
      <tbody>
        ${d||`<tr><td colspan="8" class="text-center" style="padding: 16px; color: #94a3b8;">Belum ada data inventaris di cabang ini.</td></tr>`}
      </tbody>
    </table>

    <!-- Signatures -->
    <div class="signatures">
      <div class="signature-box">
        <div class="signature-role">Dibuat Oleh</div>
        <div class="signature-line"></div>
        <div class="signature-name">${i}</div>
      </div>
      <div class="signature-box">
        <div class="signature-role">Diperiksa Oleh</div>
        <div class="signature-line"></div>
        <div class="signature-name">Kepala Gudang / Logistik</div>
      </div>
      <div class="signature-box">
        <div class="signature-role">Disetujui Oleh</div>
        <div class="signature-line"></div>
        <div class="signature-name">Branch Manager</div>
      </div>
    </div>

    <!-- Document Footer -->
    <div class="footer">
      <div>Dokumen ini dihasilkan secara otomatis oleh sistem <strong>Sentosa POS</strong>.</div>
      <div>Waktu Cetak: ${a()}</div>
    </div>
  `;s(`Laporan_Stok_${n.replace(/\s+/g,`_`)}`,f)}function d(e){let{logs:t,businessName:n=`Sentosa Retail Group`,userName:r=`Administrator`}=e,i=t.map((e,t)=>`
      <tr>
        <td class="text-center font-mono">${t+1}</td>
        <td class="font-mono">${a(e.created_at)}</td>
        <td><strong>${e.actor_name||`Sistem`}</strong></td>
        <td><span class="tag tag-blue">${e.actor_role||`-`}</span></td>
        <td class="font-mono" style="color: #059669;"><strong>${e.action}</strong></td>
        <td>${e.entity_type}</td>
        <td class="font-mono" style="color: #64748b;">${e.ip_address||`-`}</td>
      </tr>
    `).join(``);s(`Laporan_Audit_Logs`,`
    <div class="header">
      <div>
        <div class="brand-title">
          <span>${n}</span>
          <span class="brand-badge">Audit Trail</span>
        </div>
        <div class="brand-subtitle">Log Keamanan, Otorisasi, & Aktivitas Sistem</div>
      </div>
      <div class="meta-box">
        <div>Tanggal Cetak: <strong>${a()}</strong></div>
        <div>Dicetak Oleh: <strong>${r}</strong></div>
        <div>Total Log: <strong>${t.length} Baris</strong></div>
      </div>
    </div>

    <div class="doc-title-block">
      <div class="doc-title">Laporan Log Audit & Integritas Sistem</div>
      <div class="doc-subtitle">Rekaman jejak aktivitas pengguna, transaksi, dan perubahan sistem</div>
    </div>

    <!-- Audit Table -->
    <table class="styled-table">
      <thead>
        <tr>
          <th style="width: 40px;" class="text-center">No</th>
          <th style="width: 120px;">Waktu Kejadian</th>
          <th style="width: 130px;">Petugas / Akun</th>
          <th style="width: 100px;">Peran</th>
          <th>Aksi / Peristiwa</th>
          <th style="width: 100px;">Entitas</th>
          <th style="width: 110px;">IP Address</th>
        </tr>
      </thead>
      <tbody>
        ${i||`<tr><td colspan="7" class="text-center" style="padding: 16px; color: #94a3b8;">Belum ada log audit yang tercatat.</td></tr>`}
      </tbody>
    </table>

    <!-- Signatures -->
    <div class="signatures">
      <div class="signature-box">
        <div class="signature-role">Dibuat Oleh</div>
        <div class="signature-line"></div>
        <div class="signature-name">${r}</div>
      </div>
      <div class="signature-box">
        <div class="signature-role">Diperiksa Oleh</div>
        <div class="signature-line"></div>
        <div class="signature-name">IT & Security Compliance</div>
      </div>
      <div class="signature-box">
        <div class="signature-role">Disetujui Oleh</div>
        <div class="signature-line"></div>
        <div class="signature-name">Direksi / Owner</div>
      </div>
    </div>

    <!-- Document Footer -->
    <div class="footer">
      <div>Dokumen ini bersifat RAHASIA & TERPERCAYA (Confidential). Digenerate oleh <strong>Sentosa POS</strong>.</div>
      <div>Waktu Cetak: ${a()}</div>
    </div>
  `)}export{n as a,l as i,u as n,c as r,d as t};