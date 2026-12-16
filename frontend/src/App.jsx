import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { AppProvider } from './context/AppContext.jsx'
import MainLayout from './components/layout/MainLayout.jsx'
import LoadingSkeleton from './components/common/LoadingSkeleton.jsx'

const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const Documents = lazy(() => import('./pages/Documents.jsx'))
const Assistant = lazy(() => import('./pages/Assistant.jsx'))
const Search = lazy(() => import('./pages/Search.jsx'))
const Summaries = lazy(() => import('./pages/Summaries.jsx'))
const Compare = lazy(() => import('./pages/Compare.jsx'))
const Analytics = lazy(() => import('./pages/Analytics.jsx'))
const Settings = lazy(() => import('./pages/Settings.jsx'))

function RouteLoading() {
  return <LoadingSkeleton />
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AppProvider>
          <Suspense fallback={<RouteLoading />}>
            <Routes>
              <Route element={<MainLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="documents" element={<Documents />} />
                <Route path="assistant" element={<Assistant />} />
                <Route path="search" element={<Search />} />
                <Route path="summaries" element={<Summaries />} />
                <Route path="compare" element={<Compare />} />
                <Route path="analytics" element={<Analytics />} />
                <Route path="settings" element={<Settings />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </AppProvider>
      </BrowserRouter>
    </MotionConfig>
  )
}