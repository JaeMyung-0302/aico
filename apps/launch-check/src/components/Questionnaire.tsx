import classNames from 'classnames/bind'
import { useState } from 'react'
import { QUESTIONS, type Answers, type QuestionId } from '../questionnaire'
import styles from './Questionnaire.module.scss'

const cx = classNames.bind(styles)

type Props = {
  onSubmit: (answers: Answers) => void
  onBackClick: () => void
}

const isComplete = (answers: Partial<Answers>): answers is Answers =>
  QUESTIONS.every((question) => answers[question.id] !== undefined)

export const Questionnaire = ({ onSubmit, onBackClick }: Props) => {
  const [answers, setAnswers] = useState<Partial<Answers>>({})

  const handleOptionClick = (id: QuestionId, option: string) => {
    setAnswers((previous) => ({ ...previous, [id]: option }))
  }

  const handleSubmitClick = () => {
    if (isComplete(answers)) onSubmit(answers)
  }

  return (
    <section>
      <button type="button" className={cx('back')} onClick={onBackClick}>
        ← 주소가 있어요
      </button>
      <h1 className={cx('title')}>질문 5개면 돼요</h1>
      <p className={cx('lead')}>아직 주소가 없어도 괜찮아요. 어디까지 왔는지 알려 주세요.</p>
      {QUESTIONS.map((question, index) => (
        <fieldset key={question.id} className={cx('question')}>
          <legend className={cx('ask')}>
            {index + 1}. {question.ask}
          </legend>
          <div className={cx('options')}>
            {question.options.map((option) => (
              <button
                key={option}
                type="button"
                className={cx('option', { selected: answers[question.id] === option })}
                aria-pressed={answers[question.id] === option}
                onClick={() => handleOptionClick(question.id, option)}
              >
                {option}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <button
        type="button"
        className={cx('submit')}
        disabled={!isComplete(answers)}
        onClick={handleSubmitClick}
      >
        결과 보기
      </button>
    </section>
  )
}
