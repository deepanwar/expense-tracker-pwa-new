import { createBrowserRouter, Navigate } from 'react-router-dom'
import { LoginPage } from './auth/LoginPage'
import { RequireAuth } from './auth/RequireAuth'
import { AppShell } from './components/AppShell'
import { ComingSoon } from './components/ComingSoon'
import { AccountsPage } from './features/accounts/AccountsPage'
import { CategoriesPage } from './features/categories/CategoriesPage'
import { HomePage } from './features/home/HomePage'
import { SettingsPage } from './features/settings/SettingsPage'

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'transactions', element: <ComingSoon title="Activity" phase={3} /> },
          { path: 'add', element: <ComingSoon title="Add" phase={3} /> },
          { path: 'reports', element: <ComingSoon title="Reports" phase={7} /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: 'settings/accounts', element: <AccountsPage /> },
          { path: 'settings/categories', element: <CategoriesPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])
