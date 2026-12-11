/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  readonly VITE_RRHH_PORTAL_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
