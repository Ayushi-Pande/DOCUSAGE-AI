# React + Vite

## Authentication integration

Authentication screens are frontend interfaces only. Set `VITE_API_URL` to the FastAPI origin before connecting them. With no API URL configured, auth requests do not leave the browser and the screens show that authentication is unavailable. Access tokens are held in memory; the refresh session is expected to use a secure, HTTP-only cookie. Never persist passwords or tokens in browser storage.

The frontend currently defines an **expected integration contract**, not a statement that these routes exist on the backend. Coordinate and confirm the paths, payloads, response shapes, cookie policy, CORS settings, and error formats with the API team before deployment:

| Operation | Expected method and path | Expected request fields |
| --- | --- | --- |
| Register | `POST /api/auth/register` | `full_name`, `email`, `password`, `country_code`, `phone_number` |
| Email/password login | `POST /api/auth/login` | `email`, `password`, `remember_me` |
| Google login/signup | `POST /api/auth/google` | `credential` from a real Google OAuth client |
| Verify/resend email | `POST /api/auth/verify-email`, `POST /api/auth/resend-otp` | `email`, `otp`, optional `challenge_id`; resend uses `channel: "email"` |
| Request/verify phone OTP | `POST /api/auth/send-phone-otp`, `POST /api/auth/verify-phone` | `country_code`, `phone_number`, then `otp`, optional `challenge_id` |
| Forgot/reset password | `POST /api/auth/forgot-password`, `POST /api/auth/reset-password` | `email`; then `token`, `new_password` |
| Current profile/logout | `GET /api/auth/me`, `PATCH /api/users/me`, `POST /api/auth/logout` | Profile fields for PATCH; logout has no required fields |
| Refresh session | `POST /api/auth/refresh` | Secure HTTP-only refresh cookie; JSON response containing `access_token` |

Expected auth responses should return either a user profile and access token, or an explicit pending-verification state/challenge. The profile should include a stable `id` and verification flags. Google OAuth credential acquisition, email delivery, SMS delivery, and actual identity verification require real providers; no OTPs or successful verification are simulated in the frontend.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
