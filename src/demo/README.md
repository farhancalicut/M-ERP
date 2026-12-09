# HikmaERP Standalone Browser Demo (`src/demo`)

This folder contains the entire **no-Firebase browser demo** implementation.
It only runs when `NEXT_PUBLIC_DEMO_MODE=true`. In normal production builds, none of these shims or UI components are active.

## Contents
- `config.ts` — Demo mode flag, storage keys, and 1-click demo personas.
- `timestamp.ts` — Serializable `Timestamp` implementation compatible with `firebase/firestore`.
- `seedData.ts` — Pre-seeded demo madrassa (`Darul Hikma Madrassa`), users, students, parents, teachers, attendance, exams, marks, results, fees, notices, calendar, timetable, routines, leave requests, alumni, and platform settings.
- `store.ts` — Browser `localStorage`-backed store with reset & reactive listeners.
- `firebaseAppShim.ts`, `firebaseAuthShim.ts`, `firebaseFirestoreShim.ts`, `firebaseStorageShim.ts` — Drop-in shims for Firebase SDK imports.
- `cloudinaryShim.ts` — Local `FileReader` data URL preview fallback for image/document uploads.
- `components/DemoRoleLoginPanel.tsx` — 1-click role cards rendered on `/login` in demo mode.
- `components/DemoBanner.tsx` — Floating role-switcher & reset widget rendered in demo mode.

## How to Remove Demo Mode Completely
If you ever want to remove demo support from this repository:
1. Delete the entire `src/demo/` directory.
2. Remove the `// [DEMO]` webpack alias block in `next.config.mjs`.
3. Remove the `// [DEMO]` dynamic component lines in `src/app/(public)/login/page.tsx` and `src/app/layout.tsx`.
