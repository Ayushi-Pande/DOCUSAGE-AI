# React + Vite

## Workspace onboarding

Enter a full name and mobile number to create a fresh workspace. The backend generates a random workspace ID and a separate high-entropy workspace key; the key is held in the current browser session and is required for every workspace data request. Name and mobile are profile details only and are never used to find or unlock an existing workspace. This is demo onboarding, not verified identity authentication. Logging out clears the key; there is no name/phone-based account recovery.

Set `VITE_API_URL` to the FastAPI origin. Vercel should use Root Directory `frontend`, Build Command `npm run build`, and Output Directory `dist`.

| Operation | Method and path |
| --- | --- |
| Create a new workspace | `POST /api/workspaces` |
| Read the current workspace | `GET /api/workspaces/me` |
| List/upload/process documents | `/api/documents/*` |
| Search, summarize, compare, and chat | `/api/search`, `/api/documents/{id}/summary`, `/api/compare`, `/api/chat/ask` |

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
