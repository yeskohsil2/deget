import { useState } from "react"
import { feedback } from "./bridge"

function draw<T>(values: T[], count: number) {
  const pool = [...values]
  return Array.from({ length: count }, () => {
    const index = crypto.getRandomValues(new Uint32Array(1))[0] % pool.length
    return pool.splice(index, 1)[0]
  })
}
export function VerifyWords({
  phrase,
  done,
  back,
}: {
  phrase: string
  done: () => void
  back: () => void
}) {
  const [questions] = useState(() => {
    const list = phrase.split(" ")
    return draw(
      list.map((_, i) => i),
      3,
    )
      .sort((a, b) => a - b)
      .map((index) => {
        const answer = list[index]
        const others = Array.from(new Set(list)).filter(
          (word) => word !== answer,
        )
        const options = [answer, ...draw(others, Math.min(3, others.length))]
        return { index, answer, options: draw(options, options.length) }
      })
  })
  const [current, advance] = useState(0)
  const [error, fail] = useState(false)
  const question = questions[current]
  return (
    <section className="setup">
      <div className="progress" aria-label={`Вопрос ${current + 1} из 3`}>
        {questions.map((q, i) => (
          <span key={q.index} data-selected={i <= current} />
        ))}
      </div>
      <h1>Проверьте запись</h1>
      <p>Выберите слово под номером</p>
      <div className="wordNumber" key={"word-" + question.index}>
        {question.index + 1}
      </div>
      <div className="options" key={"options-" + current}>
        {question.options.map((word) => (
          <button
            key={word}
            onClick={() => {
              if (word !== question.answer) {
                feedback("error")
                fail(true)
                advance(0)
                return
              }
              fail(false)
              if (current === 2) {
                feedback("success")
                done()
              } else {
                feedback("selection")
                advance(current + 1)
              }
            }}
          >
            {word}
          </button>
        ))}
      </div>
      {error && <p role="alert">Слово не совпало. Начните проверку заново.</p>}
      <button className="quiet" onClick={back}>
        Посмотреть слова
      </button>
    </section>
  )
}
