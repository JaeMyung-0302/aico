/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_KAKAO_CHANNEL_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
