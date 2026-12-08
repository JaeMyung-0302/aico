import { createContext, useContext } from 'react'
import type { Me } from './api'

export type AuthState = {
  /** 로그인한 사람. 로그인하지 않았으면 null. */
  me: Me | null
  isLoading: boolean
  reload: () => Promise<void>
}

export const AuthContext = createContext<AuthState>({
  me: null,
  isLoading: true,
  reload: async () => undefined,
})

export const useAuth = (): AuthState => useContext(AuthContext)

/** 카카오 로그인을 시작하는 주소. 끝나면 next 로 돌아온다. */
export const loginUrl = (next: string): string => `/api/auth?start=1&next=${encodeURIComponent(next)}`
