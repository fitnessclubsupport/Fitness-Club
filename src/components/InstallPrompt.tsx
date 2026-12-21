import { useEffect, useState } from 'react'

type InstallEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const KEY = 'fc-install-dismissed'

function readDismissed() {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export default function InstallPrompt() {
  const [evt, setEvt] = useState<InstallEvent | null>(null)
  const [hidden, setHidden] = useState(readDismissed())
  const [online, setOnline] = useState(navigator.onLine)

  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setEvt(e as InstallEvent)
    }
    const onInstalled = () => setEvt(null)
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  function dismiss() {
    setHidden(true)
    try {
      localStorage.setItem(KEY, '1')
    } catch {
      /* ignore */
    }
  }

  async function install() {
    if (!evt) return
    await evt.prompt()
    await evt.userChoice
    setEvt(null)
  }

  return (
    <>
      {!online && (
        <p className="bg-orange-500/20 px-4 py-2 text-center text-sm text-orange-300">
          You are offline. Some pages will not load until you reconnect.
        </p>
      )}
      {!standalone && !hidden && (evt || ios) && (
        <div className="flex items-center justify-between gap-3 bg-neutral-900 px-4 py-3 text-sm">
          {evt ? (
            <>
              <span>Install the gym app on your phone for quick access.</span>
              <span className="flex shrink-0 items-center gap-3">
                <button onClick={install} className="rounded-full bg-lime-400 px-4 py-1.5 font-bold text-black">Install</button>
                <button onClick={dismiss} aria-label="Dismiss" className="text-neutral-400">✕</button>
              </span>
            </>
          ) : (
            <>
              <span>To install: tap the Share button, then “Add to Home Screen”.</span>
              <button onClick={dismiss} aria-label="Dismiss" className="shrink-0 text-neutral-400">✕</button>
            </>
          )}
        </div>
      )}
    </>
  )
}
