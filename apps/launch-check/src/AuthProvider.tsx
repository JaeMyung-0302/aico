import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { fetchMe, type Me } from './api'
import { AuthContext } from './auth-context'

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [me, setMe] = useState<Me | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const reload = useCallback(async () => {
    // 확인에 실패하면 로그인하지 않은 것으로 본다. 구경은 그대로 할 수 있다.
    setMe(await fetchMe().catch(() => null))
    setIsLoading(false)
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const value = useMemo(() => ({ me, isLoading, reload }), [me, isLoading, reload])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
