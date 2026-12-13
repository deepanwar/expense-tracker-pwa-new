import { Link, Outlet } from '@tanstack/react-router'
import { BarChart3Icon, HomeIcon, ListIcon, PlusCircleIcon, SettingsIcon } from 'lucide-react'

const tabs = [
  { to: '/', label: 'Home', icon: HomeIcon, exact: true },
  { to: '/transactions', label: 'Activity', icon: ListIcon, exact: false },
  { to: '/add', label: 'Add', icon: PlusCircleIcon, exact: false },
  { to: '/reports', label: 'Reports', icon: BarChart3Icon, exact: false },
  { to: '/settings', label: 'Settings', icon: SettingsIcon, exact: false },
] as const

/** Layout for signed-in screens: page content plus a bottom tab bar. */
export function AppShell() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <main className="flex-1 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-24">
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 border-t bg-background pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto flex max-w-md">
          {tabs.map(({ to, label, icon: Icon, exact }) => (
            <li key={to} className="flex-1">
              {/* TanStack Router sets data-status="active" on the active link. */}
              <Link
                to={to}
                activeOptions={{ exact }}
                className="flex h-16 flex-col items-center justify-center gap-1 text-xs text-muted-foreground data-[status=active]:font-semibold data-[status=active]:text-primary"
              >
                <Icon className="size-5" aria-hidden="true" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
