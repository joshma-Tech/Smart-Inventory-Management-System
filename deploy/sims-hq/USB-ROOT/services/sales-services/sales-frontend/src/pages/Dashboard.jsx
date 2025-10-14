// src/pages/Dashboard.jsx
import React from 'react';
import {
  Users, Truck, Package, DollarSign, ShoppingCart, Boxes, AlertTriangle,
  TrendingUp, CheckCircle, CalendarDays, CalendarClock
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
  { label: 'Total sells', value: '19,000.00', color: '#0284C7', Icon: DollarSign },
  { label: 'Total purchase', value: '191,845.00', color: '#374151', Icon: ShoppingCart },
];

const salesLine = {
  labels: ['01', '02', '03', '04', '05', '06', '07'],
  datasets: [{
    label: 'Sales',
    data: [1200, 800, 1600, 900, 1400, 1100, 1700],
    borderColor: '#1e3a8a',
    backgroundColor: 'rgba(30,58,138,.12)',
    tension: .35,
    fill: true,
  }],
};

const purchaseBars = {
  labels: ['01', '02', '03', '04', '05', '06', '07'],
  datasets: [{
    label: 'POs',
    data: [1, 3, 2, 1, 4, 2, 3],
    backgroundColor: '#0ea5e9',
    borderRadius: 8,
    // thicker bars
    barThickness: 66,
    maxBarThickness: 56,
    // use more of the category slot
    barPercentage: 0.95,
    categoryPercentage: 1.5,
  }],
};

const inventoryDoughnut = {
  labels: ['Sellable', 'Damaged', 'Dead', 'Other'],
  datasets: [{
    data: [920, 60, 20, 40],
    backgroundColor: ['#16a34a', '#f59e0b', '#ef4444', '#64748b'],
    borderWidth: 1,
  }],
};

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

const inventoryBarsSimple = {
  labels: ['Sellable qty', 'Non-sellable qty'],
  datasets: [{
    label: 'Qty',
    data: [sellableQty, nonSellableQty],
    backgroundColor: ['#16a34a', '#ef4444'],
    borderRadius: 10,
    barThickness: 40,
    maxBarThickness: 40,
  }],
};

// side KPI chips shown next to the chart
const inventorySideKPIs = [
  { label: 'Sold (LT)',          value: '200',                 color: '#0EA5E9', Icon: TrendingUp }, // blue
  { label: 'Scrapped (LT)',      value: '15',                  color: '#F59E0B', Icon: AlertTriangle }, // amber
  { label: 'Sellable qty',       value: String(sellableQty),   color: '#10B981', Icon: Boxes }, // green
  { label: 'Non-sellable qty',   value: String(nonSellableQty),color: '#EF4444', Icon: Package }, // red
];

// keep this near your other inventory data
const inventoryDoughnutTwo = {
  labels: ['Sellable qty', 'Non-sellable qty'],
  datasets: [{
    data: [sellableQty, nonSellableQty],
    backgroundColor: ['#16a34a', '#ef4444'],
    borderWidth: 1,
  }],
  
};
// simple pyramid (top → bottom). widths just create the pyramid shape.
const warehousePyramid = [
  { label: 'Floors',  value: 3,   color: '#14b8a6', width: '32%' }, // teal
  { label: 'Zones',   value: 12,  color: '#f59e0b', width: '55%' }, // amber
  { label: 'Racks',   value: 48,  color: '#f97316', width: '78%' }, // orange
  { label: 'Shelves', value: 320, color: '#6b7280', width: '100%' }, // slate
];

/* --------------------------------- page --------------------------------- */
export default function Dashboard() {
const { lg } = useResponsive();          // ← add this
  const gridKPI = lg ? S['@lg'].kpiGrid : S.kpiGrid;
  const gridRow2 = lg ? S['@lg'].row2 : S.row2;
  const grid3 = lg ? S['@lg'].grid3 : S.grid3;

  return (
    <div style={S.page}>
      <h1 style={{ fontSize: 22, fontWeight: 800 }}>Welcome to Inventory !</h1>

      {/* KPI tiles */}
      <div style={gridKPI}>
        {topKPIs.map(({ label, value, color, Icon }) => (
          <div key={label} style={{ ...S.kpi, background: color }}>
            <div style={S.kpiLeft}>
              <div style={S.kpiLabel}>{label}</div>
              <div style={S.kpiValue}>{value}</div>
            </div>
            <div style={S.kpiIconWrap}><Icon size={40} color="#fff" /></div>
          </div>
        ))}
      </div>

              {/* PO quick tiles (3 in a row, above the PO chart) */}
<div style={{ gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 12 }}>
  <div style={{ ...S.pill, background: '#0EA5E9' }}>
    <div style={S.pillRow}>
      <div>
        <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>POs confirmed today</div>
        <div style={{ fontSize: 13 }}>Count: —</div>
      </div>
      <div style={S.pillIconWrap}><CheckCircle size={34} color="#fff" /></div>
    </div>
  </div>

  <div style={{ ...S.pill, background: '#1D4ED8' }}>
    <div style={S.pillRow}>
      <div>
        <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>POs confirmed (month)</div>
        <div style={{ fontSize: 13 }}>Count: —</div>
      </div>
      <div style={S.pillIconWrap}><CalendarDays size={34} color="#fff" /></div>
    </div>
  </div>

  <div style={{ ...S.pill, background: '#F59E0B' }}>
    <div style={S.pillRow}>
      <div>
        <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>Upcoming POs</div>
        <div style={{ fontSize: 13 }}>Next 7 days: —</div>
      </div>
      <div style={S.pillIconWrap}><CalendarClock size={34} color="#fff" /></div>
    </div>
  </div>
</div>
      {/* Today / Monthly bars */}
<div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 12 }}>
  <div style={{ ...S.pill, background: '#064E3B' }}>
    <div style={S.pillRow}>
      <div>
        <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>Today</div>
        <div style={{ fontSize: 13 }}>Sell: —</div>
      </div>
      <div style={S.pillIconWrap}><TrendingUp size={34} color="#fff" /></div>
    </div>
  </div>

  <div style={{ ...S.pill, background: '#22C55E' }}>
    <div style={S.pillRow}>
      <div>
        <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>Monthly</div>
        <div style={{ fontSize: 13 }}>Sell: 19,000.00</div>
      </div>
      <div style={S.pillIconWrap}><DollarSign size={34} color="#fff" /></div>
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
                data={salesLine}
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




      <div style={S.card}>
  <div style={S.cardHead}><ShoppingCart size={16} /> Purchase Orders · today & month</div>
  <div style={S.cardBody}>
    <div style={{ width: '100%', height: 300 }}>
      <BarChartJS
        data={purchaseBars}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          layout: { padding: 8 },
          plugins: {
            legend: { display: false },
            tooltip: { bodyFont: { size: 14 }, titleFont: { size: 14 } },
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { font: { size: 14 }, padding: 8 },
            },
            y: {
              beginAtZero: true,
              ticks: { stepSize: 1, font: { size: 14 }, padding: 8 },
            },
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