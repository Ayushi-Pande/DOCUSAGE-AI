import { useCallback, useEffect, useMemo, useState } from 'react'
import AuthContext from './AuthContext.js'
import { getApiError } from '../services/api.js'
import {
  acceptAuthResponse,
  clearSessionToken,
  endSession,
  getCurrentUser,
  loginAccount,
  loginWithGoogle,
  registerAccount,
  requestPasswordReset,
  resetPassword,
  resendOtp,
  sendPhoneCode,
  updateCurrentUser,
  verifyEmailCode,
  verifyPhoneCode,
} from '../services/authService.js'

function isPendingEmailVerification(response) {
  return response?.requires_email_verification === true
    || response?.email_verification_required === true
    || response?.status === 'pending_email_verification'
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('checking')
  const [sessionError, setSessionError] = useState('')

  const establishSession = useCallback(async (response = {}) => {
    acceptAuthResponse(response)
    const nextUser = response.user || await getCurrentUser()
    if (!nextUser || typeof nextUser !== 'object' || !(nextUser.id || nextUser.user_id || nextUser.sub)) {
      clearSessionToken()
      throw new Error('The authentication response did not include a valid user profile.')
    }
    setUser(nextUser)
    setStatus('authenticated')
    setSessionError('')
    return nextUser
  }, [])

  useEffect(() => {
    let active = true
    const handleExpiredSession = () => {
      clearSessionToken()
      setUser(null)
      setStatus('unauthenticated')
      setSessionError('Your session expired. Sign in again to continue.')
    }
    window.addEventListener('docusage:auth-expired', handleExpiredSession)

    getCurrentUser().then((currentUser) => {
      if (!active) return
      if (!currentUser || typeof currentUser !== 'object' || !(currentUser.id || currentUser.user_id || currentUser.sub)) {
        throw new Error('The session endpoint did not return a valid user profile.')
      }
      setUser(currentUser)
      setStatus('authenticated')
    }).catch((error) => {
      if (!active) return
      setUser(null)
      setStatus('unauthenticated')
      if (error.response?.status !== 401) setSessionError(getApiError(error))
    })

    return () => {
      active = false
      window.removeEventListener('docusage:auth-expired', handleExpiredSession)
    }
  }, [])

  const signIn = useCallback(async (credentials) => {
    const response = await loginAccount(credentials)
    if (isPendingEmailVerification(response)) return { ...response, requires_email_verification: true }
    await establishSession(response)
    return response
  }, [establishSession])

  const signUp = useCallback(async (registration) => {
    const response = await registerAccount(registration)
    if (isPendingEmailVerification(response)) return { ...response, requires_email_verification: true }
    if (response.user || response.access_token) await establishSession(response)
    return response
  }, [establishSession])

  const signInWithGoogle = useCallback(async (credential) => {
    const response = await loginWithGoogle(credential)
    await establishSession(response)
    return response
  }, [establishSession])

  const confirmEmail = useCallback(async (verification) => {
    const response = await verifyEmailCode(verification)
    if (response.user || response.access_token) await establishSession(response)
    else if (response.email_verified === true || response.verified === true || response.status === 'verified') {
      setUser((current) => current ? { ...current, email_verified: true } : current)
    }
    return response
  }, [establishSession])

  const confirmPhone = useCallback(async (verification) => {
    const response = await verifyPhoneCode(verification)
    if (response.user) setUser(response.user)
    else if (response.phone_verified === true || response.verified === true || response.status === 'verified') {
      setUser((current) => current ? { ...current, phone_verified: true } : current)
    } else if (response.phone_number) setUser((current) => current ? { ...current, ...response } : current)
    return response
  }, [])

  const requestPhoneOtp = useCallback((phone) => sendPhoneCode(phone), [])
  const resendVerification = useCallback((request) => resendOtp(request), [])
  const requestPasswordResetLink = useCallback((email) => requestPasswordReset(email), [])
  const completePasswordReset = useCallback((request) => resetPassword(request), [])

  const updateProfile = useCallback(async (profile) => {
    const updatedUser = await updateCurrentUser(profile)
    if (!updatedUser || typeof updatedUser !== 'object') throw new Error('The profile endpoint returned an invalid response.')
    setUser(updatedUser)
    return updatedUser
  }, [])

  const signOut = useCallback(async () => {
    try {
      await endSession()
    } finally {
      setUser(null)
      setStatus('unauthenticated')
      setSessionError('')
    }
  }, [])

  const value = useMemo(() => ({
    user,
    status,
    sessionError,
    signIn,
    signUp,
    signInWithGoogle,
    confirmEmail,
    confirmPhone,
    requestPhoneOtp,
    resendVerification,
    requestPasswordReset: requestPasswordResetLink,
    resetPassword: completePasswordReset,
    updateProfile,
    signOut,
    clearSessionError: () => setSessionError(''),
  }), [user, status, sessionError, signIn, signUp, signInWithGoogle, confirmEmail, confirmPhone, requestPhoneOtp, resendVerification, requestPasswordResetLink, completePasswordReset, updateProfile, signOut])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}