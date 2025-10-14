// src/pages/Dashboard.jsx
import React from 'react';
// at top of Dashboard.jsx (below other imports)
import {
  getCustomerCount, getSupplierCount, getProductCount,
  getSalesPaidMetrics, getSalesPaidSeries,
  getGrnReceivedMetrics, getGrnReceivedSeries,
  getToplineInsights, getWarehouseStats,
} from '../api';

import {
  Users, Truck, Package, DollarSign, Boxes, AlertTriangle,
  TrendingUp, CheckCircle, CalendarDays, CalendarClock, ShoppingCart
} from 'lucide-react';

// charts (same style as your InventoryInsights page)
import 'chart.js/auto';
import { Line as LineChartJS, Bar as BarChartJS, Doughnut as DoughnutChartJS } from 'react-chartjs-2';
/* ------------------ inline styles (same pattern as your S object) ------------------ */
const S = {
  page: { padding: 16, fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto', color: '#111827', display: 'grid', gap: 12 },
  kpiGrid: {
  display: 'flex',
  gap: 12,
  flexWrap: 'nowrap',      // keep all tiles on one line
  overflowX: 'auto',       // if the screen is too narrow, allow horizontal scroll
  paddingBottom: 2,        // tiny pad so the scroll bar (if any) doesn’t hug the cards
},
kpi: { borderRadius: 14, padding: 24, minHeight: 140, color: '#fff', display: 'flex',
       alignItems: 'center', justifyContent: 'space-between',
       boxShadow: '0 6px 16px rgba(2,6,23,.12)',
       flex: '1 1 0',      // ← each tile grows/shrinks evenly
       minWidth: 180       // ← keeps content from crushing too hard
},

  kpiValue: { fontSize: 33, fontWeight: 900 },
  kpiIconWrap: { width: 72, height: 72, borderRadius: 999, background: 'rgba(255,255,255,.15)', display: 'grid', placeItems: 'center' },
pillRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
pillIconWrap: { width: 56, height: 56, borderRadius: 999, background: 'rgba(255,255,255,.18)', display: 'grid', placeItems: 'center' },
  row2: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 12 },
  pill: { borderRadius: 12, padding: 16, color: '#fff', boxShadow: '0 6px 16px rgba(2,6,23,.10)' },

  grid3: { display: 'grid', gridTemplateColumns: '1fr', gap: 12 },
  card: { border: '1px solid #E6E9EE', borderRadius: 12, background: '#fff', boxShadow: '0 4px 12px rgba(2,6,23,.06)' },
  cardHead: { padding: 12, borderBottom: '1px solid #F3F4F6', display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 800 },
  cardBody: { padding: 12 },

  table: { width: '100%', fontSize: 13, borderCollapse: 'collapse' },
th: {
  textAlign: 'left',
  color: '#6B7280',
  padding: '10px 8px',
  borderBottom: '1px solid #F3F4F6',
 fontWeight: 800,
},
  td: { padding: '10px 8px', borderBottom: '1px solid #F3F4F6' },


// inventory layout (left = chips, right = chart)
invGrid: {
  display: 'grid',
  // widen the chips area to eat the empty space
  gridTemplateColumns: '2fr 1fr',   // try '1.8fr 1fr' if you want a tad less
  gap: 12,
  alignItems: 'stretch',
},

// 2×2 chips; each chip has a wider minimum so they stretch nicely
chipCol: {
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(220px, 1fr))', // bump 220→240/260 for even wider
  gap: 12,
},

// bigger chips
chip: {
  borderRadius: 12,
  padding: 20,
  minHeight: 110,
  background: '#fff',            // ← no color
  color: '#111827',
  border: '1px solid #E6E9EE',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
},
chipLabel: { fontSize: 12, opacity: .9 },
chipValue: { fontSize: 28, fontWeight: 900 },
chipIcon: {
  width: 56,
  height: 56,
  borderRadius: 999,
  background: '#F3F4F6',         // ← subtle gray
  display: 'grid',
  placeItems: 'center',
},
kpiLeft: { display: 'grid', gap: 6 },
kpiLabel: { fontSize: 13, opacity: .9 },
  // responsive
  '@lg': {
  kpiGrid: {
    display: 'flex',
    gap: 12,
    flexWrap: 'nowrap'
  },
  row2: { gridTemplateColumns: '1fr 1fr' },
  grid3: { gridTemplateColumns: 'repeat(3, 1fr)' },
  tablesRow: { gridTemplateColumns: '1fr 1fr' },
},

invRow: { display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 12 },

// pyramid bits
pyrWrap: { display: 'grid', alignContent: 'center', justifyItems: 'center', height: 260, padding: 12, gap: 10 },
pyrBar: { height: 44, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800 },

tablesRow: { display: 'grid', gridTemplateColumns: '1fr', gap: 12 },

tableWrap: { border: '1px solid #E5E7EB', borderRadius: 8, overflow: 'hidden' },

// cells with a right divider
thR: {
  textAlign: 'left',
  color: '#6B7280',
  padding: '10px 8px',
  borderBottom: '1px solid #F3F4F6',
  borderRight: '1px solid #E5E7EB',
  whiteSpace: 'nowrap',
 fontWeight: 800,
},
tdR: {
  padding: '10px 8px',
  borderBottom: '1px solid #F3F4F6',
  borderRight: '1px solid #E5E7EB',
  whiteSpace: 'nowrap',
},

// handy no-wrap helper for headers like "Current qty"
nowrap: { whiteSpace: 'nowrap' },
// header background (subtle gray)
thHead: { background: '#F9FAFB' },   // tweak to '#F3F4F6' if you want stronger

// even row background (very light gray)
trEven: { background: '#FAFAFA' },

};



// quick responsive helper (no CSS file needed)
const useResponsive = () => {
  const [lg, setLg] = React.useState(false);
  React.useEffect(() => {
    const m = window.matchMedia('(min-width: 1024px)');
    const on = () => setLg(m.matches);
    on(); m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return { lg };
};



/* ------------------ dummy data (wire to API later) ------------------ */
const topKPIs = [
  { label: 'Total customer', value: 1, color: '#B91C1C', Icon: Users },
  { label: 'Total Suppliers', value: 1, color: '#16A34A', Icon: Truck },
   { label: 'Total products', value: 0, color: '#7C3AED', Icon: Boxes },
{ label: 'Total sells', value: 0, color: '#0284C7', Icon: DollarSign },
  { label: 'Total purchase', value: '191,845.00', color: '#374151', Icon: ShoppingCart },
];




const deadStockRows = [
  { id: 'P1689942673', name: 'Intel Core i5-10400 Processor', qty: 0, days: 27 },
  { id: 'P1689943120', name: 'Adata XPG Gammix D30 8GB 3200MHz DDR4 CL16 RAM Memory Module', qty: 0, days: 12 },
];

const minStockRows = [
  { sku: 'SKU-040', name: 'Screw Pack', on: 8, min: 20 },
  { sku: 'SKU-055', name: 'Sensor Y', on: 3, min: 10 },
  { sku: 'SKU-081', name: 'Battery CR2032', on: 14, min: 30 },
];

const recent = [
  { sku: 'SKU-500', name: 'Enclosure M', cat: 'Mechanical' },
  { sku: 'SKU-501', name: 'Adapter Z', cat: 'Accessories' },
  { sku: 'SKU-502', name: 'Board Q', cat: 'Electronics' },
];

// derive non-sellable from your existing split
const sellableQty = 920;
const nonSellableQty = 60 + 20 + 40; // damaged + dead + other



/* --------------------------------- page --------------------------------- */
export default function Dashboard() {

const { lg } = useResponsive();          // ← add this

const [customerCount, setCustomerCount] = React.useState(null);
const [supplierCount, setSupplierCount] = React.useState(null);
const [productCount, setProductCount] = React.useState(null);
  const [salesPaid, setSalesPaid]     = React.useState(0);  // all-time paid
  const [salesToday, setSalesToday]   = React.useState(0);
  const [salesMonth, setSalesMonth]   = React.useState(0);
const [seriesToday, setSeriesToday] = React.useState({ labels: [], values: [] });
const [seriesMonth, setSeriesMonth] = React.useState({ labels: [], values: [] });
const [topline, setTopline] = React.useState({ sellable: 0, damaged: 0, netSold: 0, scrapped: 0 });

const [warehouseStats, setWarehouseStats] = React.useState({ FLOOR: 0, ZONE: 0, RACK: 0, SHELF: 0 });

const warehousePyramid = React.useMemo(() => {
  const total = Math.max(warehouseStats.SHELF || 1, 1);
  return [
    { label: 'Floors',  value: warehouseStats.FLOOR,  color: '#14b8a6', width: '32%' },
    { label: 'Zones',   value: warehouseStats.ZONE,   color: '#f59e0b', width: '55%' },
    { label: 'Racks',   value: warehouseStats.RACK,   color: '#f97316', width: '78%' },
    { label: 'Shelves', value: warehouseStats.SHELF,  color: '#6b7280', width: '100%' },
  ];
}, [warehouseStats]);


React.useEffect(() => {
  getToplineInsights().then(d => {
    setTopline({
      sellable: d.sellable_qty_total ?? 0,
      damaged: d.damaged_qty_total ?? 0,
      netSold: d.net_sold_lifetime ?? 0,
      scrapped: d.scrapped_lifetime ?? 0,
    });
  }).catch(() => {
    setTopline({ sellable: 0, damaged: 0, netSold: 0, scrapped: 0 });
    setWarehouseStats({ FLOOR: 0, ZONE: 0, RACK: 0, SHELF: 0 });
  });
}, []);

// KPIs that depend on topline
const inventorySideKPIs = React.useMemo(() => ([
  { label: 'Sold (LT)',     value: topline.netSold,  color: '#0EA5E9', Icon: TrendingUp },
  { label: 'Scrapped (LT)', value: topline.scrapped, color: '#F59E0B', Icon: AlertTriangle },
  { label: 'Sellable qty',  value: topline.sellable, color: '#10B981', Icon: Boxes },
  { label: 'Damaged qty',   value: topline.damaged,  color: '#EF4444', Icon: Package },
]), [topline]);

// Donut that depends on topline
const inventoryDoughnutTwo = React.useMemo(() => ({
  labels: ['Sellable qty', 'Damaged qty'],
  datasets: [{
    data: [topline.sellable, topline.damaged],
    backgroundColor: ['#16a34a', '#ef4444'],
    borderWidth: 1,
  }],
}), [topline]);

// GRN (received) metrics/series
const [grnRecvToday, setGrnRecvToday]     = React.useState(0);
const [grnRecvMonth, setGrnRecvMonth]     = React.useState(0);
const [grnRecvUpcoming7, setGrnRecvUpcoming7] = React.useState(0);
const [grnSeriesMonth, setGrnSeriesMonth] = React.useState({ labels: [], values: [] });



const grnBars = React.useMemo(() => ({
  labels: grnSeriesMonth?.labels || [],
  datasets: [{
    label: 'GRNs received (this month)',
    data: (grnSeriesMonth?.values || []).map(Number),
    backgroundColor: '#f5e20bff',
    borderRadius: 8,
    barThickness: 66,
    maxBarThickness: 56,
    barPercentage: 0.95,
    categoryPercentage: 1.5,
  }],
}), [grnSeriesMonth]);

  const fmtMoney = (n) =>
    (typeof n === 'number' ? n : Number(n || 0))
      .toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

React.useEffect(() => {
  const ac = new AbortController();
  Promise.all([
    getCustomerCount({}, { signal: ac.signal }),
    getSupplierCount({}, { signal: ac.signal }),
    getProductCount({}, { signal: ac.signal }),
    getSalesPaidMetrics({}, { signal: ac.signal }),
    getSalesPaidSeries({}, { signal: ac.signal }),
    getGrnReceivedMetrics({}, { signal: ac.signal }),
    getGrnReceivedSeries({}, { signal: ac.signal }),
    getWarehouseStats({}, { signal: ac.signal }),
  ])
 .then(([cust, supp, prods, sales, sers, grnMets, grnSers, whStats]) => {
    // existing sales / counts
    setCustomerCount(cust?.total ?? 0);
    setSupplierCount(supp?.total ?? 0);
    setProductCount(prods?.total ?? 0);
    setWarehouseStats(whStats || { FLOOR: 0, ZONE: 0, RACK: 0, SHELF: 0 });

    const asNum = (x) => Number((x && typeof x === 'object' ? x.value : x) ?? 0);

    const d = sales || {};
    setSalesPaid(  asNum(d.total_paid ?? d.total) );
    setSalesToday( asNum(d.today_paid ?? d.today) );
    setSalesMonth( asNum(d.month_paid ?? d.month) );

    const t = sers?.today || { labels: [], values: [] };
    const m = sers?.month || { labels: [], values: [] };
    setSeriesToday({ labels: t.labels || [], values: (t.values || []).map(Number) });
    setSeriesMonth({ labels: m.labels || [], values: (m.values || []).map(Number) });

    // GRN received metrics (expecting keys: receivedToday/received_today, upcoming_7d, month?)
    const gm = grnMets?.data || grnMets || {};
    setGrnRecvToday(Number(gm.received_today ?? gm.receivedToday ?? 0));
    setGrnRecvUpcoming7(Number(gm.upcoming_7d ?? gm.upcoming7 ?? 0));
    // if backend returns monthly received count, map it; else 0
    setGrnRecvMonth(Number(gm.received_month ?? gm.month_received ?? 0));

    // GRN series (month)
    const gmnth = grnSers?.month || { labels: [], values: [] };
    setGrnSeriesMonth({ labels: gmnth.labels || [], values: (gmnth.values || []).map(Number) });
  
  })
  .catch(() => {
    // existing fallbacks
    setCustomerCount(0);
    setSupplierCount(0);
    setProductCount(0);
    setSalesPaid(0);
    setSalesToday(0);
    setSalesMonth(0);


  
     setGrnRecvToday(0);
     setGrnRecvMonth(0);
     setGrnRecvUpcoming7(0);
     setGrnSeriesMonth({ labels: [], values: [] });
  });

  return () => ac.abort();
}, []);


  const gridKPI = lg ? S['@lg'].kpiGrid : S.kpiGrid;
  const gridRow2 = lg ? S['@lg'].row2 : S.row2;
  const grid3 = lg ? S['@lg'].grid3 : S.grid3;

// Build chart data from state, safely
const salesLineData = React.useMemo(() => ({
  labels: seriesMonth?.labels || [],
  datasets: [{
    label: 'This month (paid)',
    data: (seriesMonth?.values || []).map(Number),
    borderColor: '#1e3a8a',
    backgroundColor: 'rgba(30,58,138,.12)',
    tension: .35,
    fill: true,
  }],
}), [seriesMonth]);


  return (
    <div style={S.page}>
      <h1 style={{ fontSize: 22, fontWeight: 800 }}>Welcome to Inventory !</h1>

   <div style={gridKPI}>
  {topKPIs.map(({ label, value, color, Icon }) => {
 const displayValue =
  label === 'Total customer' ? (customerCount ?? '—')
  : label === 'Total Suppliers' ? (supplierCount ?? '—')
  : label === 'Total products' ? (productCount ?? '—')
  : label === 'Total sells' ? ` ${fmtMoney(salesPaid)}`
  : value;
    return (
      <div key={label} style={{ ...S.kpi, background: color }}>
        <div style={S.kpiLeft}>
          <div style={S.kpiLabel}>{label}</div>
          <div style={S.kpiValue}>{displayValue}</div>
        </div>
        <div style={S.kpiIconWrap}><Icon size={40} color="#fff" /></div>
      </div>
    );
  })}
</div>

             
{/* GRN Received quick tiles */}
<div style={{ gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 12 }}>
  <div style={{ ...S.pill, background: '#10B981' }}>
    <div style={S.pillRow}>
      <div>
        <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>GRNs received today</div>
        <div style={{ fontSize: 13 }}>Count: {grnRecvToday}</div>
      </div>
      <div style={S.pillIconWrap}><CheckCircle size={34} color="#fff" /></div>
    </div>
  </div>
  <div style={{ ...S.pill, background: '#059669' }}>
    <div style={S.pillRow}>
      <div>
        <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>GRNs received (month)</div>
       <div style={{ fontSize: 13 }}>Count: {grnRecvMonth}</div>
      </div>
      <div style={S.pillIconWrap}><CalendarDays size={34} color="#fff" /></div>
    </div>
  </div>
  <div style={{ ...S.pill, background: '#34D399' }}>
    <div style={S.pillRow}>
      <div>
        <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>Upcoming receipts</div>
        <div style={{ fontSize: 13 }}>Next 7 days: {grnRecvUpcoming7}</div>
      </div>
      <div style={S.pillIconWrap}><CalendarClock size={34} color="#fff" /></div>
    </div>
  </div>
</div>








      {/* Charts */}
      <div style={grid3}>
        <div style={S.card}>
          <div style={S.cardHead}><DollarSign size={16} /> Sales · today & month</div>
          <div style={S.cardBody}>
            <div style={{ width: '100%', height: 220 }}>
              <LineChartJS
                data={salesLineData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { display: false } },
                  scales: { x: { grid: { display: false } }, y: { ticks: { stepSize: 400 } } },
                }}
              />
            </div>
          </div>
        </div>


{/* GRNs received · this month */}
<div style={S.card}>
  <div style={S.cardHead}><Package size={16} /> GRNs received · this month</div>
  <div style={S.cardBody}>
    <div style={{ width: '100%', height: 300 }}>
      <BarChartJS
        data={grnBars}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          layout: { padding: 8 },
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { display: false }, ticks: { font: { size: 14 }, padding: 8 } },
            y: { beginAtZero: true, ticks: { stepSize: 1, font: { size: 14 }, padding: 8 } },
          },
        }}
      />
    </div>
  </div>
</div>




{/* Inventory row: [chips] [donut] [pyramid] */}
<div style={S.invRow}>
  {/* Left: 4 KPI chips */}
  <div style={S.card}>
    <div style={S.cardHead}><Boxes size={16} /> Inventory KPIs</div>
    <div style={S.cardBody}>
      <div style={S.chipCol}>
      {inventorySideKPIs.map(({ label, value, Icon }) => (
  <div key={label} style={S.chip}>
    <div>
      <div style={{ fontSize: 12, opacity: .9 }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 900 }}>{value}</div>
    </div>
    <div style={S.chipIcon}><Icon size={26} color="#111827" /></div>
  </div>
))}
      </div>
    </div>
  </div>

  {/* Middle: donut only (its own box) */}
  <div style={S.card}>
    <div style={S.cardHead}><Boxes size={16} /> Inventory split</div>
    <div style={S.cardBody}>
      <div style={{ width: '100%', height: 260 }}>
        <DoughnutChartJS
          data={inventoryDoughnutTwo}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'bottom' } },
            cutout: '55%',
          }}
        />
      </div>
    </div>
  </div>

  {/* Right: pyramid card */}
  <div style={S.card}>
    <div style={S.cardHead}><Boxes size={16} /> Warehouse levels</div>
    <div style={S.cardBody}>
      <div style={S.pyrWrap}>
        {warehousePyramid.map((r) => (
          <div key={r.label} style={{ ...S.pyrBar, width: r.width, background: r.color }}>
            <span style={{ fontSize: 12, opacity: .95, marginRight: 6 }}>{r.label}</span>
            <span style={{ fontSize: 18, fontWeight: 900 }}>{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  </div>
</div>
    
      </div>

      {/* Tables */}
   
{/* Tables: Min stock + Dead stock (side by side) */}
<div style={{ ...S.tablesRow, gridTemplateColumns: '1fr 1fr' }}>
  {/* Min stock alert */}
  <div style={S.card}>
    <div style={S.cardHead}><AlertTriangle size={16} /> Min stock alert</div>
    <div style={S.cardBody}>
      <div style={S.tableWrap}>
        <table style={S.table}>
          <thead>
            <tr style={{ background: '#F9FAFB' }}>
              <th style={S.thR}>SNo</th>
              <th style={{ ...S.thR, width: '100%' }}>Product name</th>
              <th style={{ ...S.th, ...S.nowrap, textAlign: 'right' }}>Current qty</th>
            </tr>
          </thead>
          <tbody>
            {minStockRows.map((r, i) => (
              <tr key={r.sku} style={i % 2 === 1 ? { background: '#FAFAFA' } : undefined}>
                <td style={S.tdR}>{i + 1}</td>
                <td style={S.tdR}>{r.name}</td>
                <td style={{ ...S.td, textAlign: 'right' }}>{r.on}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  </div>

  {/* Dead stock */}
  <div style={S.card}>
    <div style={S.cardHead}><AlertTriangle size={16} /> Dead stock</div>
    <div style={S.cardBody}>
      <div style={S.tableWrap}>
        <table style={S.table}>
          <thead>
            <tr style={{ background: '#F9FAFB' }}>
              <th style={S.thR}>SNo</th>
              <th style={{ ...S.thR, width: '100%' }}>Product name</th>
              <th style={{ ...S.thR, textAlign: 'right' }}>Current qty</th>
              <th style={{ ...S.th, textAlign: 'right' }}>Days</th>
            </tr>
          </thead>
          <tbody>
            {deadStockRows.map((r, i) => (
              <tr key={r.id} style={i % 2 === 1 ? { background: '#FAFAFA' } : undefined}>
                <td style={S.tdR}>{i + 1}</td>
                <td style={S.tdR}>{r.name}</td>
                <td style={{ ...S.tdR, textAlign: 'right' }}>{r.qty}</td>
                <td style={{ ...S.td, textAlign: 'right' }}>{r.days}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  </div>
</div>
    </div>
  );
}