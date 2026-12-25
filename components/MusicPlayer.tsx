'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

const AUDIO_URL = '/audio/pra-narai.ogg'
const XFADE_SECONDS = 2.5
const DEFAULT_VOLUME = 0.35
const VOLUME_STEP = 5
const STORAGE_VOLUME_KEY = 'ayutthaya.music.volume'
const STORAGE_MUTED_KEY = 'ayutthaya.music.muted'
const CREDIT_TEXT = 'Pra Narai (Siam, 17th c.), arr. Michael Fusco — public domain'

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_VOLUME
  return Math.min(1, Math.max(0, value))
}

function snapVolume(value: number): number {
  const percent = Math.round((clampVolume(value) * 100) / VOLUME_STEP) * VOLUME_STEP
  return Math.min(100, Math.max(0, percent)) / 100
}

function readStoredVolume(): number {
  let raw: string | null = null
  try {
    raw = window.localStorage.getItem(STORAGE_VOLUME_KEY)
  } catch {
    return DEFAULT_VOLUME
  }
  if (raw === null) return DEFAULT_VOLUME
  return snapVolume(Number(raw))
}

function readStoredMuted(): boolean {
  let raw: string | null = null
  try {
    raw = window.localStorage.getItem(STORAGE_MUTED_KEY)
  } catch {
    return false
  }
  return raw === '1'
}

function storeValue(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    return
  }
}

function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg className="music-player-icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
      <path d="M4 9.5h3.4L12 5.6v12.8L7.4 14.5H4z" fill="currentColor" />
      {muted ? (
        <path d="M15.4 9.2l4.6 5.6M20 9.2l-4.6 5.6" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      ) : (
        <>
          <path d="M15.1 9.1a4.4 4.4 0 0 1 0 5.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M17.7 6.8a8 8 0 0 1 0 10.4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </svg>
  )
}

export function MusicPlayer() {
  const [volume, setVolume] = useState(DEFAULT_VOLUME)
  const [muted, setMuted] = useState(false)
  const [ready, setReady] = useState(false)

  const ctxRef = useRef<AudioContext | null>(null)
  const bufferRef = useRef<AudioBuffer | null>(null)
  const masterRef = useRef<GainNode | null>(null)
  const sourcesRef = useRef(new Set<AudioBufferSourceNode>())
  const timerRef = useRef<number | null>(null)
  const startedRef = useRef(false)
  const volumeRef = useRef(DEFAULT_VOLUME)
  const mutedRef = useRef(false)
  const mountedRef = useRef(true)

  const applyMasterGain = useCallback(() => {
    const ctx = ctxRef.current
    const master = masterRef.current
    if (!ctx || !master) return
    const target = mutedRef.current ? 0 : volumeRef.current
    master.gain.setTargetAtTime(target, ctx.currentTime, 0.03)
  }, [])

  const scheduleCycle = useCallback((startAt: number) => {
    const ctx = ctxRef.current
    const buffer = bufferRef.current
    const master = masterRef.current
    if (!ctx || !buffer || !master) return
    const duration = buffer.duration
    const xf = Math.min(XFADE_SECONDS, duration / 3)
    const cycle = duration - xf
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const fadeInGain = ctx.createGain()
    const fadeOutGain = ctx.createGain()
    const t = Math.max(startAt, ctx.currentTime)
    const halfPi = Math.PI / 2
    const fadeIn = new Float32Array(64)
    const fadeOut = new Float32Array(64)
    for (let i = 0; i < fadeIn.length; i++) {
      const phase = i / (fadeIn.length - 1)
      fadeIn[i] = Math.sin(phase * halfPi)
      fadeOut[i] = Math.cos(phase * halfPi)
    }
    fadeInGain.gain.value = 0
    fadeOutGain.gain.value = 1
    fadeInGain.gain.setValueCurveAtTime(fadeIn, t, xf)
    fadeOutGain.gain.setValueCurveAtTime(fadeOut, t + cycle - xf, xf)
    source.connect(fadeInGain)
    fadeInGain.connect(fadeOutGain)
    fadeOutGain.connect(master)
    source.onended = () => {
      sourcesRef.current.delete(source)
      try {
        source.disconnect()
      } catch {
        return
      }
      try {
        fadeInGain.disconnect()
        fadeOutGain.disconnect()
      } catch {
        return
      }
    }
    sourcesRef.current.add(source)
    source.start(t, 0)
    const nextAt = t + cycle
    const horizonMs = Math.max(0, (nextAt - ctx.currentTime - xf - 0.5) * 1000)
    timerRef.current = window.setTimeout(() => {
      if (mountedRef.current) scheduleCycle(nextAt)
    }, Math.max(50, horizonMs))
  }, [])

  const startPlayback = useCallback(async () => {
    if (startedRef.current) return
    startedRef.current = true
    const AudioCtor =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtor) return
    const ctx = new AudioCtor()
    ctxRef.current = ctx
    const master = ctx.createGain()
    master.gain.value = mutedRef.current ? 0 : volumeRef.current
    master.connect(ctx.destination)
    masterRef.current = master
    try {
      if (ctx.state === 'suspended') await ctx.resume()
      const response = await fetch(AUDIO_URL)
      if (!response.ok) throw new Error('audio fetch failed')
      const data = await response.arrayBuffer()
      const buffer = await ctx.decodeAudioData(data)
      if (!mountedRef.current) {
        try {
          await ctx.close()
        } catch {
          return
        }
        return
      }
      bufferRef.current = buffer
      setReady(true)
      scheduleCycle(ctx.currentTime + 0.05)
    } catch {
      startedRef.current = false
      ctxRef.current = null
      masterRef.current = null
      try {
        await ctx.close()
      } catch {
        return
      }
    }
  }, [scheduleCycle])

  useEffect(() => {
    mountedRef.current = true
    volumeRef.current = readStoredVolume()
    mutedRef.current = readStoredMuted()
    setVolume(volumeRef.current)
    setMuted(mutedRef.current)
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const onGesture = () => {
      void startPlayback()
    }
    window.addEventListener('pointerdown', onGesture, { passive: true })
    window.addEventListener('keydown', onGesture)
    return () => {
      window.removeEventListener('pointerdown', onGesture)
      window.removeEventListener('keydown', onGesture)
    }
  }, [startPlayback])

  useEffect(() => {
    if (ready) applyMasterGain()
  }, [volume, muted, ready, applyMasterGain])

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
      }
      for (const source of sourcesRef.current) {
        try {
          source.onended = null
          source.stop()
          source.disconnect()
        } catch {
          continue
        }
      }
      sourcesRef.current.clear()
      const master = masterRef.current
      masterRef.current = null
      if (master) {
        try {
          master.disconnect()
        } catch {
          return
        }
      }
      const ctx = ctxRef.current
      ctxRef.current = null
      if (ctx) void ctx.close()
    }
  }, [])

  const onVolumeChange = (value: number) => {
    const next = snapVolume(value / 100)
    volumeRef.current = next
    setVolume(next)
    storeValue(STORAGE_VOLUME_KEY, String(next))
    if (mutedRef.current) {
      mutedRef.current = false
      setMuted(false)
      storeValue(STORAGE_MUTED_KEY, '0')
    }
    applyMasterGain()
  }

  const toggleMuted = () => {
    const next = !mutedRef.current
    mutedRef.current = next
    setMuted(next)
    storeValue(STORAGE_MUTED_KEY, next ? '1' : '0')
    applyMasterGain()
  }

  const volumePercent = Math.round(volume * 100)

  return (
    <div
      className="music-player"
      role="group"
      aria-label="เสียงดนตรีพื้นหลัง"
      title={CREDIT_TEXT}
      aria-description={CREDIT_TEXT}
    >
      <button
        type="button"
        className="music-player-toggle"
        aria-label="ปิดเสียงดนตรีพื้นหลัง"
        aria-pressed={muted}
        aria-description={CREDIT_TEXT}
        onClick={toggleMuted}
      >
        <SpeakerIcon muted={muted} />
      </button>
      <input
        type="range"
        className="music-player-volume"
        min={0}
        max={100}
        step={VOLUME_STEP}
        value={Math.round(volumePercent / VOLUME_STEP) * VOLUME_STEP}
        aria-label="ระดับเสียงดนตรี"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={volumePercent}
        aria-valuetext={muted ? 'ปิดเสียง' : volumePercent + '%'}
        aria-description={CREDIT_TEXT}
        onChange={(event) => onVolumeChange(Number(event.target.value))}
      />
    </div>
  )
}
