import { ThemeProvider as NextThemesProvider, useTheme } from 'next-themes'
import { useEffect, type ReactNode } from 'react'

// Browser/PWA status bar color per theme. Light uses the brand teal (manifest
// theme_color); dark matches the dark --background.
const STATUS_BAR = { light: '#0f766e', dark: '#0a0a0a' } as const

/**
 * Light / dark / system theme via next-themes (also what the shadcn Toaster reads).
 * Toggles the `dark` class on <html>, which switches the shadcn CSS variables.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      // index.html reads the same localStorage key to set the class before first paint.
      storageKey="theme"
    >
      <StatusBarColor />
      {children}
    </NextThemesProvider>
  )
}

function StatusBarColor() {
  const { resolvedTheme } = useTheme()
  useEffect(() => {
    const color = resolvedTheme === 'dark' ? STATUS_BAR.dark : STATUS_BAR.light
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color)
  }, [resolvedTheme])
  return null
}
