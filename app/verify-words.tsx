import { useState } from "react"
import { feedback } from "./bridge"
import { Icon } from "./icons"

function draw<T>(values: T[], count: number) {
  const pool = [...values]
  return Array.from({ length: count }, () => {
    const index = crypto.getRandomValues(new Uint32Array(1))[0] % pool.length
    return pool.splice(index, 1)[0]
  })
}
function questionsFor(phrase: string, previous: number[] = []) {
  const words = phrase.split(" ")
  const positions = words.map((_, i) => i)
  const first = draw(
    positions.filter((i) => !previous.includes(i)),
    1,
  )[0]
  return [
    first,
    ...draw(
      positions.filter((i) => i !== first),
      3,
    ),
  ].map((index) => {
    const answer = words[index]
    const others = Array.from(new Set(words)).filter((word) => word !== answer)
    const options = [answer, ...draw(others, Math.min(3, others.length))]
    return { index, answer, options: draw(options, options.length) }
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
  const [questions, replace] = useState(() => questionsFor(phrase))
  const [current, advance] = useState(0)
  const [errors, count] = useState(0)
  const [reset, notify] = useState(false)
  const question = questions[current]
  function choose(word: string) {
    notify(false)
    if (word !== question.answer) {
      feedback("error")
      if (errors === 2) {
        replace(
          questionsFor(
            phrase,
            questions.map((q) => q.index),
          ),
        )
        advance(0)
        count(0)
        notify(true)
      } else count(errors + 1)
      return
    }
    count(0)
    if (current === 3) {
      feedback("success")
      done()
    } else {
      feedback("selection")
      advance(current + 1)
    }
  }
  return (
    <section className="setup challenge">
      <h1>Проверьте запись</h1>
      <div className="steps" aria-label={`Вопрос ${current + 1} из 4`}>
        {questions.map((item, i) => (
          <span
            key={item.index}
            aria-current={i === current ? "step" : undefined}
            data-complete={i < current}
          >
            {i < current ? <Icon name="check" /> : i + 1}
          </span>
        ))}
      </div>
      <div className="prompt" key={"question" + question.index}>
        <p>Выберите слово №</p>
        <div className="wordNumber">{question.index + 1}</div>
      </div>
      <div className="options" key={"options" + question.index}>
        {question.options.map((word) => (
          <button key={word} onClick={() => choose(word)}>
            {word}
          </button>
        ))}
      </div>
      <div className="hint" key={errors} role="status">
        {reset
          ? "Новые номера слов. Начните с первого шага."
          : errors === 2
            ? "Ещё одна ошибка изменит номера слов."
            : errors === 1
              ? "Не то слово. Сверьтесь с записью."
              : ""}
      </div>
      <button className="quiet" onClick={back}>
        Посмотреть слова
      </button>
    </section>
  )
}
