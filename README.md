# Tayyar Delivery Platform (طيّار)

Unified multi-vendor and single-vendor delivery ecosystem tailored for Egypt (`EGP`, Mansoura default region), supporting English (`en`) and Arabic (`ar`) with full RTL and Dark Mode across web, admin dashboards, and mobile apps.

## Monorepo Modules

| Module | Stack | Purpose | Bundle / Package ID |
| :--- | :--- | :--- | :--- |
| `tayyar-web` | Next.js / React | Customer web ordering storefront | — |
| `tayyar-admin` | Next.js / React | Multi-vendor admin dashboard | — |
| `tayyar-singlevendor-admin` | Next.js / React | Single-vendor admin dashboard | — |
| `tayyar-app` | Expo / React Native | Customer mobile app | `com.tayyar.eg.customer` |
| `tayyar-rider` | Expo / React Native | Rider delivery mobile app | `com.tayyar.eg.rider` |
| `tayyar-store` | Expo / React Native | Merchant / Store mobile app | `com.tayyar.eg.store` |

## Shared Configuration

- **Firebase Project:** `tayyar-eg-app`
- **Default Region:** Mansoura, Dakahlia Governorate, Egypt (`31.0409, 31.3785`)
- **Currency:** `EGP` (`ج.م`)
- **Supported Languages:** English (`en`, default) and Arabic (`ar`)

## Getting Started

1. Copy `.env.example` to `.env` (or `.env.local` for Next.js apps) inside the module you want to run and fill in your environment variables.
2. Install dependencies inside the module folder:

   ```bash
   npm install
   ```

3. Run type-check and lint verification:

   ```bash
   npx tsc --noEmit
   npm run lint
   ```

4. Start development:
   - **Web / Admin (`tayyar-web`, `tayyar-admin`, `tayyar-singlevendor-admin`):** `npm run dev`
   - **Mobile (`tayyar-app`, `tayyar-rider`, `tayyar-store`):** `npx expo start -c`

## Contact

- **Maintainer:** Mahmoud Safwat
- **Email:** mahmoudsafwat118@gmail.com
- **Phone:** +201067278154