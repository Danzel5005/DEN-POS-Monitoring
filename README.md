# DENPOS Monitoring Frontend

React-based web application for monitoring point-of-sale transactions, viewed at https://den-pos-monitoring.danzeltampilang.workers.dev/ (i can't afford costum domains yet). Built with Supabase as the data source and deployed to Cloudflare Workers.

## Features

- Transaction History (Riwayat) - View all synced POS transactions with filters by date range and search
- Reports (Laporan) - Dashboard with revenue summary, sales charts, and payment method breakdowns
- Device Management (Devices) - Pair and manage POS devices, revoke access, and monitor device status
- Store Overview (Account) - View store information and membership details
- Data Synchronization (Sync Data) - Manually trigger data sync from POS systems
- Excel Export - Download transaction history and reports in .xlsx format with optional filtering
- Employee Attendance - Location-based check-in/out, approved browser devices, and attendance history

## Tech Stack

- React 18
- Vite (build tool)
- Tailwind CSS (styling framework)
- Supabase (database and authentication)
- React Router (navigation)
- Plus Jakarta Sans (self-hosted)
- SheetJS / xlsx (Excel export)
- react-icons (icon library)
- date-fns (date formatting)

## Installation

### Prerequisites

- Node.js 16+ and npm installed
- Git installed

### Steps

1. Clone the repository

```bash
git clone <repository-url>
cd monitoring-frontend
```

2. Install dependencies

```bash
npm install
```

3. Create environment configuration files

Copy `.env.example` to `.env.local` (if available), then configure:

```
VITE_SUPABASE_URL=https://your-supabase-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

Use only the Supabase project URL and public anon/publishable key in browser builds. Never configure a service-role key in Cloudflare or browser-visible variables. To override the built-in defaults, add both variables to the Cloudflare build settings. Location access requires HTTPS.

4. Start development server

```bash
npm run dev
```

The app will open at http://localhost:5173 by default.

## Build for Production

Build optimized production assets:

```bash
npm run build
```

Output is placed in the `dist/` directory.

Preview production build locally:

```bash
npm run preview
```

## Usage Guide

### Transaction History (Riwayat)

1. Navigate to Riwayat tab
2. Use Filter & Cari card to:
   - Set start date ("Dari Tanggal")
   - Set end date ("Sampai Tanggal")
   - Search by transaction ID, payment method, or customer name
3. Click "Download Excel" to export filtered transactions to .xlsx
4. Click individual transactions to view detailed items and payment info

### Reports (Laporan)

1. Navigate to Laporan tab
2. Set desired date range in Filter & Cari card
3. Click "Terapkan Filter" to apply and load report data
4. View charts showing top-selling products and payment method distribution
5. Scroll down to see top products table with quantities and revenue
6. Click "Download Excel" to generate comprehensive report including:
   - Summary metrics
   - All transactions in period
   - Detailed item breakdown
   - Top products ranking
   - Payment method recap

### Device Management

1. Navigate to Devices tab
2. Click "Pasang Perangkat Baru" and enter pairing code from your POS device
3. View connected devices with last-seen timestamps
4. Revoke inactive devices using the Revoke button
5. Reactivate revoked devices when needed

## Employee Attendance

1. Employees sign in with their Supabase Auth account and open **Presensi**.
2. The browser registers this installation and waits for approval in the desktop app's **Pengaturan → Presensi** tab.
3. Admins set active locations, radius, and maximum GPS accuracy in the desktop app. Admins use their Supabase Auth email/password inside that tab; no separate admin website is needed.
4. The browser requests location only when the attendance page opens, the employee submits check-in/out, or an admin requests a location refresh. Heartbeats update online status without collecting GPS.
5. Check-in/out is validated and timestamped by Supabase. GPS spoofing cannot be reliably detected by a browser.

The existing POS-shift attendance page remains available at `/presensi-shift`. Fingerprint attendance is not enabled by this feature: offline biometric events need the exact machine model/protocol and a separate signed, idempotent sync flow.

## Project Structure

```
monitoring-frontend/
├── src/
│   ├── components/          # React UI components
│   │   ├── AccountView.jsx
│   │   ├── AuthScreen.jsx
│   │   ├── Dashboard.jsx
│   │   ├── DevicesView.jsx
│   │   ├── LaporanView.jsx
│   │   ├── RiwayatView.jsx
│   │   └── SyncDataView.jsx
│   ├── services/            # API and data layer
│   │   ├── authService.js
│   │   ├── supabaseClient.js
│   │   └── syncService.js
│   ├── utils/               # Utility functions
│   │   ├── excelExport.js   # Excel generation helpers
│   │   └── formatters.js    # Date and currency formatters
│   ├── App.jsx              # Main app component
│   ├── index.css            # Global styles
│   └── main.jsx             # Entry point
├── dist/                    # Production build output
├── package.json
├── vite.config.js           # Vite configuration
├── tailwind.config.js       # Tailwind settings
├── postcss.config.js        # PostCSS setup
├── worker/                  # Cloudflare Worker (/api/*)
├── wrangler.jsonc           # Cloudflare deployment config
├── EXCEL-DOWNLOAD-FEATURE.md
└── README.md                # This file
```

## Environment Variables

Create a `.env.local` file in the project root with:

```
VITE_SUPABASE_URL=<your-supabase-project-url>
VITE_SUPABASE_ANON_KEY=<your-anon-key>
```

Replace values with actual credentials from your Supabase dashboard.

## Deployment

The project runs as a Cloudflare Worker serving `dist/`. `wrangler.jsonc` contains routing and public variables.

To deploy:

```bash
npm run build
npx wrangler deploy
```

Or connect the repository in the Cloudflare dashboard for automatic deployments on push.

## Development Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Create production build
- `npm run preview` - Preview production build locally

## Browser Compatibility

Supported browsers include modern versions of:
- Chrome
- Firefox
- Safari
- Edge

Requires ES modules support and localStorage for session management.

## License

Proprietary software for DENPOS internal use only.

## CSV Ekspor Format Desktop

Di samping ekspor `.xlsx`, Riwayat dan Laporan menyediakan tombol **Download CSV (Desktop)** / **CSV … (Desktop)** yang menghasilkan file dengan **kolom, urutan, pemisah ribuan, dan baris ringkasan yang persis sama** dengan tombol "Unduh CSV" di aplikasi DEN POS desktop.

Caranya: file `src/utils/report/csvbuild.js` adalah salinan langsung generator desktop (`src/utilities/csvbuild.js` beserta 5 modul murni yang diimpornya), dijalankan di browser dan diunduh lewat `src/utils/report/downloadCsv.js`. Tidak ada rumus yang ditulis ulang, sehingga kedua ekspor tidak bisa menyimpang.

Tes yang menjaga kesetaraan:

| Berkas | Isi |
| --- | --- |
| `src/utils/report/csvbuild.test.js` | 57 tes milik desktop, disalin apa adanya, dijalankan di web. |
| `src/utils/report/parity.test.js` | Header, urutan kolom, penanda per hari, dan ringkasan identik. |
| `src/services/desktopExport.test.js` | Format "Waktu Unduh" sama dengan `getNow()` desktop. |

Batasan yang jujur: aplikasi desktop mengekspor **seluruh katalog menu** (termasuk yang belum terjual), sedangkan browser hanya menerima transaksi tersinkron. Untuk "CSV Per Item" web, katalog diturunkan dari item yang muncul di periode tersebut, jadi menu yang belum pernah terjual tidak muncul di file web.
