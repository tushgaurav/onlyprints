'use client'

import Link from 'next/link'
import AccountLink from './AccountLink'
import NavLink from './NavLink'
import { useState, useRef, useEffect } from 'react'
import { fetchStudioAssets } from './studio/assets'
import landscape from './studio/studio.avif'
import portrait from './studio/portrait.avif'
import landscapeStart from './studio/studio-start.avif'
import portraitStart from './studio/portrait-start.avif'

const names = ['Studio View', 'Creality K1', 'Ender-5 Pro', 'Slicer', 'Bambu Lab A1']
const studioDescription =
  'Holiday print studio with a Creality K1, Ender-5 Pro and Bambu Lab A1. A lit tree stands beside the printers and the slicer previews a 2027 model.'

function Icon({ name }) {
  const paths = {
    sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
    moon: 'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z',
    muted: 'M11 4 5.5 9H2v6h3.5l5.5 5V4ZM16 9l6 6m0-6-6 6',
    sound: 'M11 4 5.5 9H2v6h3.5l5.5 5V4ZM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
    pause: 'M8 5v14M16 5v14',
    play: 'M7 4l12 8-12 8Z',
    left: 'M15 5l-7 7 7 7',
    right: 'M9 5l7 7-7 7',
    out: 'M5 5l14 14M5 19L19 5',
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
    [night, setNight] = useState(false),
    [sound, setSound] = useState(null),
    [status, setStatus] = useState('loading')
  const canvas = useRef(null),
    studio = useRef(null)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    if (motion.matches) setPlaying(false)
    const context = canvas.current.getContext('webgl2', {
      antialias: false,
      alpha: false,
    })
    if (!context) {
      setStatus('fallback')
      return
    }
    function motionChanged() {
      if (motion.matches) setPlaying(false)
    }
    motion.addEventListener('change', motionChanged)
    Promise.all([
      import('./studio/scene'),
      fetchStudioAssets(signal),
      fetch('/brand/onlyprints.svg', { signal }).then((r) => r.text()),
      document.fonts.load('500 16px "Inter Variable"'),
    ])
      .then(async ([{ createStudio }, assets, svg]) => {
        if (signal.aborted) return
        const instance = await createStudio(context, setView, toggleNight, svg, assets, signal)
        if (signal.aborted) return instance.dispose()
        studio.current = instance
        if (window.AudioContext) setSound(false)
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
      motion.removeEventListener('change', motionChanged)
    }
  }, [])
  useEffect(() => {
    studio.current?.update(view, playing, night)
  }, [view, playing, night, status])
  function toggleNight() {
    setNight((value) => !value)
  }
  function step(i) {
    setView((v) => (v + i + names.length) % names.length)
  }
  const ready = status === 'ready'
  return (
    <main className="studio" data-status={status}>
      <h1>OnlyPrints: 3D Printing, Design &amp; CAD, Prototyping and Engineering Samples</h1>
      {!ready && (
        <picture>
          {status === 'loading' && (
            <>
              <source
                media="(max-aspect-ratio: 94/100) and (prefers-reduced-motion: no-preference)"
                srcSet={portraitStart}
              />
              <source media="(prefers-reduced-motion: no-preference)" srcSet={landscapeStart} />
            </>
          )}
          <source media="(max-aspect-ratio: 94/100)" srcSet={portrait} />
          <img
            className="studio-poster"
            src={landscape}
            alt={studioDescription}
            fetchPriority="high"
          />
        </picture>
      )}
      <canvas ref={canvas} aria-label={`${studioDescription} Use the arrow keys to explore.`} />
      <header className="bar">
        <Link className="home" href="/" aria-label="OnlyPrints Home" onClick={() => setView(0)}>
          <img src="/brand/onlyprints-light.svg" width="158" height="24" alt="" />
        </Link>
        <nav aria-label="Main">
          <Link className="about-link" href="/products">
            Products
          </Link>
          <Link className="about-link" href="/services">
            Services
          </Link>
          <Link className="about-link" href="/articles">
            Articles
          </Link>
          <Link className="about-link" href="/about">
            About Us
          </Link>
          <AccountLink className="about-link" />
          <NavLink className="order-link" href="/order" prefetch>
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
          </NavLink>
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
            aria-label="Night lighting"
            aria-pressed={night}
            title={night ? 'Switch to afternoon light' : 'Switch to night lighting'}
            onClick={toggleNight}
          >
            <Icon name={night ? 'sun' : 'moon'} />
          </button>
          {sound !== null && (
            <button
              aria-label="Studio sound"
              aria-pressed={sound}
              title={sound ? 'Mute studio' : 'Enable studio sound'}
              onClick={() => setSound(studio.current?.setSound(!sound) ?? null)}
            >
              <Icon name={sound ? 'sound' : 'muted'} />
            </button>
          )}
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
