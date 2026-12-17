import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { AppProvider } from './context/AppContext.jsx'
import MainLayout from './components/layout/MainLayout.jsx'
import LoadingSkeleton from './components/common/LoadingSkeleton.jsx'
import RequireAuth from './components/auth/RequireAuth.jsx'
import { AuthProvider } from './context/AuthProvider.jsx'

const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const Documents = lazy(() => import('./pages/Documents.jsx'))
const Assistant = lazy(() => import('./pages/Assistant.jsx'))
const Search = lazy(() => import('./pages/Search.jsx'))
const Summaries = lazy(() => import('./pages/Summaries.jsx'))
const Compare = lazy(() => import('./pages/Compare.jsx'))
const Analytics = lazy(() => import('./pages/Analytics.jsx'))
const Settings = lazy(() => import('./pages/Settings.jsx'))
const Login = lazy(() => import('./pages/auth/Login.jsx'))
const Signup = lazy(() => import('./pages/auth/Signup.jsx'))
const VerifyEmail = lazy(() => import('./pages/auth/VerifyEmail.jsx'))
const VerifyPhone = lazy(() => import('./pages/auth/VerifyPhone.jsx'))
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword.jsx'))
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword.jsx'))
const Profile = lazy(() => import('./pages/Profile.jsx'))
const SecuritySettings = lazy(() => import('./pages/SecuritySettings.jsx'))

function RouteLoading() {
  return <LoadingSkeleton />
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthProvider>
        <AppProvider>
          <Suspense fallback={<RouteLoading />}>
            <Routes>
              <Route path="login" element={<Login />} />
              <Route path="signup" element={<Signup />} />
              <Route path="verify-email" element={<VerifyEmail />} />
              <Route path="verify-phone" element={<VerifyPhone />} />
              <Route path="forgot-password" element={<ForgotPassword />} />
              <Route path="reset-password" element={<ResetPassword />} />
              <Route element={<RequireAuth />}>
                <Route element={<MainLayout />}>
                  <Route index element={<Dashboard />} />
                  <Route path="documents" element={<Documents />} />
                  <Route path="assistant" element={<Assistant />} />
                  <Route path="search" element={<Search />} />
                  <Route path="summaries" element={<Summaries />} />
                  <Route path="compare" element={<Compare />} />
                  <Route path="analytics" element={<Analytics />} />
                  <Route path="settings" element={<Settings />} />
                  <Route path="profile" element={<Profile />} />
                  <Route path="settings/security" element={<SecuritySettings />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Route>
            </Routes>
          </Suspense>
        </AppProvider>
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  )
}