import classNames from 'classnames/bind'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { requestDiagnosis, track } from '../api'
import styles from '../App.module.scss'
import { Questionnaire } from '../components/Questionnaire'
import { ResultScreen } from '../components/ResultScreen'
import { StartScreen } from '../components/StartScreen'
import type { CheckResult } from '../diagnose/types'
import { answersMemo, APP_KINDS, checksFromAnswers, type Answers } from '../questionnaire'

const cx = classNames.bind(styles)

type Result = { url: string; checks: CheckResult[]; wantsApp: boolean; memo: string }

type View =
  | { kind: 'start'; error?: string }
  | { kind: 'questions' }
  | { kind: 'loading'; url: string }
  | { kind: 'result'; result: Result }

export const DiagnosePage = () => {
  const [params, setParams] = useSearchParams()
  const target = params.get('u') ?? ''
  const [view, setView] = useState<View>({ kind: 'start' })

  // 주소(?u=)가 바뀔 때마다 그 주소를 진단한다. 결과 주소를 그대로 남에게 보낼 수 있다.
  useEffect(() => {
    if (target === '') {
      setView({ kind: 'start' })
      return
    }
    let isActive = true
    setView({ kind: 'loading', url: target })
    requestDiagnosis(target)
      .then((report) => {
        if (!isActive) return
        track('diagnose')
        const result = { url: report.url, checks: report.checks, wantsApp: false, memo: '' }
        setView({ kind: 'result', result })
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : undefined
        if (isActive) setView({ kind: 'start', error: message })
      })
    return () => {
      isActive = false
    }
  }, [target])

  const handleAnswersSubmit = (answers: Answers) => {
    track('questions')
    setView({
      kind: 'result',
      result: {
        url: '',
        checks: checksFromAnswers(answers),
        wantsApp: APP_KINDS.includes(answers.kind),
        memo: answersMemo(answers),
      },
    })
  }

  const handleRestart = () => {
    setParams({})
    setView({ kind: 'start' })
  }

  if (view.kind === 'questions')
    return <Questionnaire onSubmit={handleAnswersSubmit} onBackClick={handleRestart} />

  if (view.kind === 'loading')
    return (
      <div className={cx('loading')} role="status">
        <div className={cx('spinner')} aria-hidden="true" />
        <p className={cx('loadingTitle')}>손님의 눈으로 둘러보는 중이에요</p>
        <p className={cx('loadingUrl')}>{view.url}</p>
        <p className={cx('loadingHint')}>보통 10초쯤 걸려요.</p>
      </div>
    )

  if (view.kind === 'result')
    return <ResultScreen {...view.result} onRestartClick={handleRestart} />

  return (
    <StartScreen
      error={view.error}
      onUrlSubmit={(url) => setParams({ u: url })}
      onNoUrlClick={() => setView({ kind: 'questions' })}
    />
  )
}
