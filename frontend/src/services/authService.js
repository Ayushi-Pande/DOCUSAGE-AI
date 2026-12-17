import api from './api.js'
import { isApiConfigured } from './api.js'
import { clearAccessToken, setAccessToken } from './authToken.js'

export const authEndpoints = Object.freeze({
  register: '/api/auth/register',
  login: '/api/auth/login',
  google: '/api/auth/google',
  verifyEmail: '/api/auth/verify-email',
  sendPhoneOtp: '/api/auth/send-phone-otp',
  verifyPhone: '/api/auth/verify-phone',
  resendOtp: '/api/auth/resend-otp',
  forgotPassword: '/api/auth/forgot-password',
  resetPassword: '/api/auth/reset-password',
  refresh: '/api/auth/refresh',
  logout: '/api/auth/logout',
  me: '/api/auth/me',
  updateMe: '/api/users/me',
})

const credentialed = { withCredentials: true }

function requireApi() {
  if (!isApiConfigured()) throw new Error('Authentication is not configured. Set VITE_API_URL to connect the DOCUSAGE AI API.')
}

async function post(endpoint, payload) {
  requireApi()
  const { data } = await api.post(endpoint, payload, credentialed)
  return data
}

export function registerAccount({ fullName, email, password, countryCode, phoneNumber }) {
  return post(authEndpoints.register, {
    full_name: fullName.trim(),
    email: email.trim().toLowerCase(),
    password,
    ...(phoneNumber?.trim() ? { country_code: countryCode, phone_number: phoneNumber.trim() } : {}),
  })
}

export function loginAccount({ email, password, rememberMe = false }) {
  return post(authEndpoints.login, { email: email.trim().toLowerCase(), password, remember_me: rememberMe })
}

export function loginWithGoogle(credential) {
  return post(authEndpoints.google, { credential })
}

export function verifyEmailCode({ email, otp, challengeId }) {
  return post(authEndpoints.verifyEmail, { email: email.trim().toLowerCase(), otp, ...(challengeId ? { challenge_id: challengeId } : {}) })
}

export function sendPhoneCode({ countryCode, phoneNumber }) {
  return post(authEndpoints.sendPhoneOtp, { country_code: countryCode, phone_number: phoneNumber.trim() })
}

export function verifyPhoneCode({ countryCode, phoneNumber, otp, challengeId }) {
  return post(authEndpoints.verifyPhone, { country_code: countryCode, phone_number: phoneNumber.trim(), otp, ...(challengeId ? { challenge_id: challengeId } : {}) })
}

export function resendOtp({ channel, email, countryCode, phoneNumber, challengeId }) {
  return post(authEndpoints.resendOtp, {
    channel,
    ...(email ? { email: email.trim().toLowerCase() } : {}),
    ...(phoneNumber ? { country_code: countryCode, phone_number: phoneNumber.trim() } : {}),
    ...(challengeId ? { challenge_id: challengeId } : {}),
  })
}

export function requestPasswordReset(email) {
  return post(authEndpoints.forgotPassword, { email: email.trim().toLowerCase() })
}

export function resetPassword({ token, password }) {
  return post(authEndpoints.resetPassword, { token, new_password: password })
}

export async function getCurrentUser() {
  if (!isApiConfigured()) return null
  const { data } = await api.get(authEndpoints.me, credentialed)
  return data.user || data
}

export async function updateCurrentUser(profile) {
  requireApi()
  const { data } = await api.patch(authEndpoints.updateMe, profile, credentialed)
  return data.user || data
}

export async function endSession() {
  try {
    await post(authEndpoints.logout, {})
  } finally {
    clearAccessToken()
  }
}

export function acceptAuthResponse(data) {
  if (data?.access_token) setAccessToken(data.access_token)
  return data
}

export function clearSessionToken() {
  clearAccessToken()
}