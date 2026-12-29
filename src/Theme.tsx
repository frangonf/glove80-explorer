import { useLayoutEffect, useState } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'

const icons = { system: Monitor, light: Sun, dark: Moon }
type Theme = keyof typeof icons
const system = matchMedia('(prefers-color-scheme: dark)')

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    const initial = document.documentElement.dataset.preference
    return initial === 'dark' || initial === 'light' ? initial : 'system'
  })
  const [systemDark, setSystemDark] = useState(system.matches)
  const dark = theme === 'system' ? systemDark : theme === 'dark'
  useLayoutEffect(() => {
    const sync = () => setSystemDark(system.matches)
    sync()
    system.addEventListener('change', sync)
    return () => system.removeEventListener('change', sync)
  }, [])
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.preference = theme
    root.dataset.theme = dark ? 'dark' : 'light'
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim())
  }, [theme, dark])
  function choose(value: Theme) {
    setTheme(value)
    try {
      localStorage.setItem('glove.appearance', value)
    } catch {
      // The control still works when storage is disabled.
    }
  }
  const toggle = (
    <div role="group" aria-label="Page theme" className="theme-toggle">
      {(Object.keys(icons) as Theme[]).map((value) => {
        const Icon = icons[value]
        const label = 'Use ' + value + ' theme'
        return (
          <button
            key={value}
            title={label}
            aria-label={label}
            aria-pressed={theme === value}
            onClick={() => choose(value)}
          >
            <Icon size={16} />
          </button>
        )
      })}
    </div>
  )
  return { dark, toggle }
}
