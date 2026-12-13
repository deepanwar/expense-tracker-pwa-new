import { Link, Outlet } from '@tanstack/react-router'
import { BarChart3Icon, HomeIcon, ListIcon, PlusIcon, SettingsIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'

const tabs = [
  { to: '/', label: 'Home', icon: HomeIcon, exact: true },
  { to: '/transactions', label: 'Activity', icon: ListIcon, exact: false },
  { to: '/reports', label: 'Reports', icon: BarChart3Icon, exact: false },
  { to: '/settings', label: 'Settings', icon: SettingsIcon, exact: false },
] as const

/**
 * Layout for signed-in screens: a phone-width column, a bottom tab bar within
 * thumb reach, and a raised "Add" button in the middle of it.
 */
export function AppShell() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <main className="flex-1 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[calc(5rem+env(safe-area-inset-bottom))]">
        <Outlet />
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur select-none"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {tabs.slice(0, 2).map((tab) => (
            <TabLink key={tab.to} {...tab} />
          ))}
          <li className="flex items-start justify-center">
            <Button asChild size="icon-lg" className="-mt-5 size-14 rounded-full shadow-lg ring-4 ring-background">
              <Link to="/add" aria-label="Add transaction">
                {/* Explicit size: the Button default (16px) is too small for the 56px FAB. */}
                <PlusIcon className="size-7" strokeWidth={2.5} />
              </Link>
            </Button>
          </li>
          {tabs.slice(2).map((tab) => (
            <TabLink key={tab.to} {...tab} />
          ))}
        </ul>
      </nav>
    </div>
  )
}

function TabLink({ to, label, icon: Icon, exact }: (typeof tabs)[number]) {
  return (
    <li>
      {/* TanStack Router sets data-status="active" on the active link. */}
      <Link
        to={to}
        activeOptions={{ exact }}
        className="flex h-16 flex-col items-center justify-center gap-1 text-xs text-muted-foreground active:bg-muted/60 data-[status=active]:font-semibold data-[status=active]:text-primary"
      >
        <Icon className="size-6" aria-hidden="true" />
        {label}
      </Link>
    </li>
  )
}
