'use client'

import { useState } from 'react'
import { rsc } from 'vike-react-rsc/client'
import { Details, sayHello } from './actions'

const DetailsRsc = rsc(Details)

export function Counter() {
  const [count, setCount] = useState(0)
  const [greeting, setGreeting] = useState('')

  return (
    <>
      <button id="counter" onClick={() => setCount(count + 1)}>
        Counter {count}
      </button>
      <button id="action" onClick={async () => setGreeting(await sayHello())}>
        Say hello
      </button>
      {greeting && <p id="hello">{greeting}</p>}
      <DetailsRsc fallback={<p>Loading...</p>} />
    </>
  )
}
