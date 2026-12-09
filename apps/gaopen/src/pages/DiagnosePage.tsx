import classNames from 'classnames/bind'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { requestDiagnosis, track } from '../api'
import styles from '../App.module.scss'
import { Questionnaire } from '../components/Questionnaire'
import { ResultScreen } from '../components/ResultScreen'
import { StartScreen } from '../components/StartScreen'
import type { CheckResult } from '../diagnose/types'
import { answersMemo, APP_KINDS, checksFromAnswers, FREE, type Answers } from '../questionnaire'
import type { Goal } from '../summary'

const cx = classNames.bind(styles)

type Result = { url: string; checks: CheckResult[]; wantsApp: boolean; memo: string; goal: Goal }

type View =
  | { kind: 'start'; error?: string }
  | { kind: 'questions' }
  | { kind: 'loading'; url: string }
  | { kind: 'result'; result: Result }

export const DiagnosePage = () => {
  const [params, setParams] = useSearchParams()
  const target = params.get('u') ?? ''
  // 무료 공개(&free=1)인지도 주소에 남겨, 결과 주소를 그대로 보내도 같은 화면이 나온다.
  const urlGoal: Goal = params.get('free') === '1' ? 'free' : 'sell'
  const [view, setView] = useState<View>({ kind: 'start' })
  // 같은 주소를 다시 넣으면 주소창은 그대로라, 몇 번째 시도인지로 다시 진단하게 한다.
  const [attempt, setAttempt] = useState(0)

  // 주소(?u=)가 바뀔 때마다 그 주소를 진단한다. 결과 주소를 그대로 남에게 보낼 수 있다.
  useEffect(() => {
    if (target === '') {
      setView((previous) => (previous.kind === 'questions' ? previous : { kind: 'start' }))
      return
    }
    let isActive = true
    setView({ kind: 'loading', url: target })
    requestDiagnosis(target)
      .then((report) => {
        if (!isActive) return
        track('diagnose')
        const result = { url: report.url, checks: report.checks, wantsApp: false, memo: '', goal: 'sell' as const }
        setView({ kind: 'result', result })
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : undefined
        if (isActive) setView({ kind: 'start', error: message })
      })
    return () => {
      isActive = false
    }
  }, [target, attempt])

  const handleAnswersSubmit = (answers: Answers) => {
    track('questions')
    setView({
      kind: 'result',
      result: {
        url: '',
        checks: checksFromAnswers(answers),
        wantsApp: APP_KINDS.includes(answers.kind),
        memo: answersMemo(answers),
        goal: answers.selling === FREE ? 'free' : 'sell',
      },
    })
  }

  const urlParams = (url: string, goal: Goal): Record<string, string> =>
    goal === 'free' ? { u: url, free: '1' } : { u: url }

  const handleGoalChange = (goal: Goal) => {
    if (view.kind !== 'result') return
    // 주소 진단은 다시 진단하지 않고 주소만 바꾼다. 질문 진단은 화면 안에서만 바꾼다.
    if (target !== '') setParams(urlParams(target, goal), { replace: true })
    else setView({ kind: 'result', result: { ...view.result, goal } })
  }

  const handleNoUrlClick = () => {
    setParams({})
    setView({ kind: 'questions' })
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
    return (
      <ResultScreen
        {...view.result}
        goal={target !== '' ? urlGoal : view.result.goal}
        onGoalChange={handleGoalChange}
        onRestartClick={handleRestart}
      />
    )

  const handleUrlSubmit = (url: string, goal: Goal) => {
    setParams(urlParams(url, goal))
    setAttempt((count) => count + 1)
  }

  return (
    <StartScreen
      error={view.error}
      // 진단이 실패했을 때만 넣었던 값을 남긴다. "다른 주소 진단하기"는 빈 칸에서 시작한다.
      initialUrl={view.error ? target : ''}
      initialGoal={view.error ? urlGoal : null}
      onUrlSubmit={handleUrlSubmit}
      onNoUrlClick={handleNoUrlClick}
    />
  )
}
