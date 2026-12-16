'use client'

import Link from 'next/link'
import AccountLink from './AccountLink'
import { useState, useRef, useEffect } from 'react'

const names = ['Studio View', 'Creality K1', 'Ender-5 Pro', 'Slicer', 'Bambu Lab A1']
function Icon({ name }) {
  const paths = {
    pause: 'M8 5v14M16 5v14',
    play: 'M7 4l12 8-12 8Z',
    left: 'M15 5l-7 7 7 7',
    right: 'M9 5l7 7-7 7',
    out: 'M5 5l14 14M5 19L19 5',
    sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
    moon: 'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
  }
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'pause' ? 3 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  )
}

export default function Home() {
  const [view, setView] = useState(0),
    [playing, setPlaying] = useState(true),
    [status, setStatus] = useState('loading')
  const [day, setDay] = useState(false)
  const canvas = useRef(null),
    studio = useRef(null)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(false)
    Promise.all([
      import('./studio/scene'),
      fetch('/brand/onlyprints.svg', { signal }).then((r) => r.text()),
      document.fonts.load('500 16px "Inter Variable"'),
    ])
      .then(async ([{ createStudio }, svg]) => {
        if (signal.aborted) return
        const instance = await createStudio(canvas.current, setView, svg, signal)
        if (signal.aborted) return instance.dispose()
        studio.current = instance
        setStatus('ready')
      })
      .catch((err) => {
        if (!signal.aborted) {
          console.warn('Static studio view', err)
          setStatus('fallback')
        }
      })
    function key(e) {
      if (e.altKey || e.ctrlKey || e.metaKey) return
      if (e.key === 'Escape') setView(0)
      if (!studio.current) return
      if (e.key === 'ArrowLeft') step(-1)
      if (e.key === 'ArrowRight') step(1)
    }
    window.addEventListener('keydown', key)
    return () => {
      controller.abort()
      studio.current?.dispose()
      studio.current = null
      window.removeEventListener('keydown', key)
    }
  }, [])
  useEffect(() => {
    studio.current?.update(view, playing, day)
  }, [view, playing, status, day])
  function step(i) {
    setView((v) => (v + i + names.length) % names.length)
  }
  const ready = status === 'ready'
  return (
    <main className="studio" data-status={status}>
      <h1>OnlyPrints — 3D Printing on Demand</h1>
      <canvas
        ref={canvas}
        aria-label="3D print studio with a Creality K1, Ender-5 Pro, slicer workstation and Bambu Lab A1. Use the arrow keys to explore."
      />
      <header className="bar">
        <button className="home" aria-label="OnlyPrints Home" onClick={() => setView(0)}>
          <img src="/brand/onlyprints-light.svg" width="140" height="29" alt="" />
        </button>
        <nav aria-label="Main">
          <Link className="about-link" href="/about">
            About Us
          </Link>
          <AccountLink className="about-link" />
          <Link className="order-link" href="/order">
            Order{' '}
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <path d="M3 13 13 3M3 3h10v10" />
            </svg>
          </Link>
        </nav>
      </header>
      {ready && (
        <div className="controls" role="group" aria-label="Studio Controls">
          <button aria-label="Previous View" onClick={() => step(-1)}>
            <Icon name="left" />
          </button>
          <span aria-live="polite">{names[view]}</span>
          <button aria-label="Next View" onClick={() => step(1)}>
            <Icon name="right" />
          </button>
          <i />
          <button
            aria-label={playing ? 'Pause Printing' : 'Resume Printing'}
            onClick={() => setPlaying(!playing)}
          >
            <Icon name={playing ? 'pause' : 'play'} />
          </button>
          <button
            onClick={() => setDay(!day)}
            aria-label={day ? 'Switch to Night' : 'Switch to Daylight'}
            title={day ? 'Switch to Night' : 'Switch to Daylight'}
          >
            <Icon name={day ? 'moon' : 'sun'} />
          </button>
          {view !== 0 && (
            <button aria-label="Back to Studio" onClick={() => setView(0)}>
              <Icon name="out" />
            </button>
          )}
        </div>
      )}
    </main>
  )
}
