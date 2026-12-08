import { useEffect, useState } from 'react'

export type Loaded<T> =
  | { kind: 'loading' }
  | { kind: 'ready'; value: T }
  | { kind: 'error'; message: string }

/** 화면이 열릴 때 한 번 불러오고, 화면이 닫힌 뒤에 온 답은 버린다. */
export const useAsync = <T>(load: () => Promise<T>, key: string): Loaded<T> => {
  const [state, setState] = useState<Loaded<T>>({ kind: 'loading' })

  useEffect(() => {
    let isActive = true
    setState({ kind: 'loading' })
    load()
      .then((value) => {
        if (isActive) setState({ kind: 'ready', value })
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : '불러오지 못했어요.'
        if (isActive) setState({ kind: 'error', message })
      })
    return () => {
      isActive = false
    }
    // load 는 화면마다 새로 만들어지므로 key 가 바뀔 때만 다시 불러온다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return state
}
