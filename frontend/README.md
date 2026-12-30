# BankSafe AI — Frontend (Phase 1)

React 18 + Vite 6 + JavaScript (no TypeScript) + Tailwind CSS 3 + React Router 6 + Axios + Recharts + Lucide React.

## Run it

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

## Build

```bash
npm run build      # produces frontend/dist
npm run preview    # serves the production build locally
```

## Architecture

- `src/main.jsx` — entry point
- `src/App.jsx` — routes + `AuthProvider`
- `src/context/AuthContext.jsx` — session state (`useAuth`)
- `src/api.js` — centralized API layer (all HTTP/mock calls live here)
- `src/mockData.js` — synthetic data (kept separate from UI components)
- `src/components/` — `ui.jsx` (reusable primitives), `Layouts.jsx`, `ProtectedRoutes.jsx`
- `src/pages/customer/` — Login, Register, Dashboard, Transactions, Cards, AI Assistant, Profile
- `src/pages/admin/` — Admin Login, Security Overview, Policy Management, Security Monitoring, AI Safety Evaluation, User Management

## Security notes

- **Frontend role checks are NOT real authorization controls.** They only gate
  navigation; the Express backend (Phase 2) must verify every request.
- All banking data is synthetic. Cards show only the last 4 digits.
- Never render model-generated HTML; assistant text is plain text only.
