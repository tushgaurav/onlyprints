'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'

// "On This Page", beside the text: the section being read is marked, and the
// mark slides along the rule as the reader moves on.
export default function Contents({ items }) {
  const [current, setCurrent] = useState(null)
  const [mark, setMark] = useState(null)
  const list = useRef(null)

  useEffect(() => {
    const headings = items.map((item) => document.getElementById(item.id)).filter(Boolean)
    let frame = 0
    function read() {
      frame = 0
      // A section counts as current once its heading is in the top quarter.
      const line = innerHeight / 4
      setCurrent(headings.findLast((heading) => heading.getBoundingClientRect().top <= line)?.id ?? null)
    }
    const queue = () => (frame ||= requestAnimationFrame(read))
    read()
    addEventListener('scroll', queue, { passive: true })
    addEventListener('resize', queue)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('scroll', queue)
      removeEventListener('resize', queue)
    }
  }, [items])

  useLayoutEffect(() => {
    const link = list.current.querySelector('[aria-current]')
    setMark(link && { top: link.offsetTop, height: link.offsetHeight })
  }, [current])

  return (
    <nav className="article-contents" aria-labelledby="contents-title">
      <h2 id="contents-title">On This Page</h2>
      <div className="contents-rail" ref={list}>
        <ol>
          {items.map((item) => (
            <li key={item.id}>
              <a href={`#${item.id}`} aria-current={current === item.id ? 'true' : undefined}>
                {item.title}
              </a>
            </li>
          ))}
        </ol>
        <span
          className="contents-mark"
          aria-hidden="true"
          style={mark ? { transform: `translateY(${mark.top}px) scaleY(${mark.height})`, opacity: 1 } : undefined}
        />
      </div>
    </nav>
  )
}
