import { useEffect, useState } from 'react'
import { ArrowLeft, Check, Eye, EyeOff, LoaderCircle, MailCheck, ShieldCheck } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import useAuth from '../../hooks/useAuth.js'
import { getApiError } from '../../services/api.js'
import { AuthAvailability, AuthFrame, AuthNotice } from '../../components/auth/AuthFrame.jsx'
import OtpInput from '../../components/auth/OtpInput.jsx'

const countries = [
  { code: '+1', name: 'United States / Canada' },
  { code: '+44', name: 'United Kingdom' },
  { code: '+61', name: 'Australia' },
  { code: '+49', name: 'Germany' },
  { code: '+81', name: 'Japan' },
  { code: '+91', name: 'India' },
]

function PasswordField({ id, label, value, onChange, autoComplete, required = true, minLength = 8 }) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <span className="auth-password-wrap">
        <input id={id} autoComplete={autoComplete} minLength={minLength} onChange={(event) => onChange(event.target.value)} required={required} type={visible ? 'text' : 'password'} value={value} />
        <button className="auth-password-toggle" type="button" aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} onClick={() => setVisible((current) => !current)}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button>
      </span>
    </div>
  )
}

function GoogleButton({ onClick, label }) {
  return <button className="auth-google" type="button" onClick={onClick}><span className="auth-google-mark" aria-hidden="true">G</span>{label}</button>
}

function Divider() {
  return <div className="auth-divider" aria-hidden="true">OR CONTINUE WITH EMAIL</div>
}

function providerRejected(response) {
  return response?.success === false || response?.verified === false || response?.accepted === false
}

function providerMessage(response, fallback) {
  return response?.detail || response?.message || fallback
}

function verificationConfirmed(response, channel) {
  const flag = `${channel}_verified`
  return response?.verified === true
    || response?.[flag] === true
    || response?.user?.[flag] === true
    || response?.status === 'verified'
}

function ProviderNotReady({ setMessage }) {
  setMessage('Google authentication is not configured. Connect a Google OAuth client and provider callback before enabling sign-in.')
}

function PasswordStrength({ password }) {
  const score = [password.length >= 8, /[A-Z]/.test(password) && /[a-z]/.test(password), /\d/.test(password), /[^A-Za-z0-9]/.test(password)].filter(Boolean).length
  const label = ['Use at least 8 characters', 'Weak', 'Fair', 'Good', 'Strong'][score]
  return <span aria-live="polite"><span className="auth-password-meter" aria-label={`Password strength: ${label}`}>{[1, 2, 3, 4].map((level) => <i className={score >= level ? 'active' : ''} key={level} />)}</span><span className="auth-password-hint">{label}</span></span>
}

export function Login() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const response = await signIn({ email, password, rememberMe })
      if (response.requires_email_verification) {
        navigate('/verify-email', { state: { email } })
        return
      }
      navigate(location.state?.from?.pathname || '/', { replace: true })
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthFrame eyebrow="WELCOME BACK" title="Sign in" description="Pick up where your documents left off." footer={<>New to DOCUSAGE AI? <Link className="auth-link" to="/signup">Create an account</Link></>}>
      <AuthAvailability />
      <GoogleButton label="Continue with Google" onClick={() => ProviderNotReady({ setMessage: setError })} />
      <Divider />
      <AuthNotice>{error}</AuthNotice>
      <form className="auth-form" onSubmit={submit}>
        <label className="auth-field" htmlFor="login-email">Email address<input id="login-email" autoComplete="email" onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" required type="email" value={email} /></label>
        <PasswordField id="login-password" label="Password" value={password} onChange={setPassword} autoComplete="current-password" minLength={1} />
        <div className="auth-form-row">
          <label className="auth-check"><input checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} type="checkbox" />Remember me</label>
          <Link className="auth-link" to="/forgot-password">Forgot password?</Link>
        </div>
        <button className="auth-submit" disabled={busy} type="submit">{busy ? <span className="auth-loading-line"><LoaderCircle className="auth-spinner" size={15} />Signing in…</span> : 'Sign in'}</button>
      </form>
    </AuthFrame>
  )
}

export function Signup() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [countryCode, setCountryCode] = useState('+1')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setMessage('')
    if (password !== confirmPassword) return setMessage('Passwords do not match.')
    if (!acceptedTerms) return setMessage('Please accept the Terms of Service and Privacy Policy to continue.')
    setBusy(true)
    try {
      const response = await signUp({ fullName, email, password, countryCode, phoneNumber })
      if (providerRejected(response)) {
        setMessage(providerMessage(response, 'The provider could not create this account.'))
        return
      }
      if (response.requires_email_verification) {
        navigate('/verify-email', { state: { email, countryCode, phoneNumber, challengeId: response.challenge_id } })
      } else if (response.user || response.access_token) {
        navigate(phoneNumber ? '/verify-phone' : '/', { state: { countryCode, phoneNumber } })
      } else {
        setMessage('The provider did not confirm registration or return a verification challenge. No account status was assumed.')
      }
    } catch (requestError) {
      setMessage(getApiError(requestError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthFrame eyebrow="START WITH CLARITY" title="Create your account" description="One workspace for the knowledge in your documents." footer={<>Already have an account? <Link className="auth-link" to="/login">Sign in</Link></>}>
      <AuthAvailability />
      <GoogleButton label="Sign up with Google" onClick={() => ProviderNotReady({ setMessage })} />
      <Divider />
      <AuthNotice>{message}</AuthNotice>
      <form className="auth-form" onSubmit={submit}>
        <label className="auth-field" htmlFor="signup-name">Full name<input id="signup-name" autoComplete="name" maxLength={100} onChange={(event) => setFullName(event.target.value)} placeholder="Your name" required value={fullName} /></label>
        <label className="auth-field" htmlFor="signup-email">Email address<input id="signup-email" autoComplete="email" onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" required type="email" value={email} /></label>
        <div className="auth-field"><span>Phone number (optional)</span><div className="auth-phone-row">
          <select aria-label="Country calling code" autoComplete="tel-country-code" onChange={(event) => setCountryCode(event.target.value)} value={countryCode}>{countries.map((country) => <option key={country.code} value={country.code}>{country.code} {country.name}</option>)}</select>
          <input aria-label="Phone number" autoComplete="tel-national" inputMode="tel" onChange={(event) => setPhoneNumber(event.target.value)} placeholder="Phone number" type="tel" value={phoneNumber} />
        </div></div>
        <div className="auth-password-field-group"><PasswordField id="signup-password" label="Password" value={password} onChange={setPassword} autoComplete="new-password" /><PasswordStrength password={password} /></div>
        <PasswordField id="signup-confirm-password" label="Confirm password" value={confirmPassword} onChange={setConfirmPassword} autoComplete="new-password" />
        <label className="auth-check"><input checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} type="checkbox" /><span>I agree to the Terms of Service and Privacy Policy.</span></label>
        <button className="auth-submit" disabled={busy} type="submit">{busy ? <span className="auth-loading-line"><LoaderCircle className="auth-spinner" size={15} />Creating account…</span> : 'Create account'}</button>
      </form>
    </AuthFrame>
  )
}

export function VerifyEmail() {
  const { confirmEmail, resendVerification } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const state = location.state || {}
  const [email, setEmail] = useState(state.email || '')
  const [challengeId] = useState(state.challengeId || '')
  const [phoneNumber] = useState(state.phoneNumber || '')
  const [countryCode] = useState(state.countryCode || '+1')
  const [code, setCode] = useState(Array(6).fill(''))
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(!state.email)
  const [verified, setVerified] = useState(false)

  useEffect(() => {
    if (!cooldown) return undefined
    const timer = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  async function resend() {
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const response = await resendVerification({ channel: 'email', email, challengeId })
      if (providerRejected(response)) {
        setError(providerMessage(response, 'The provider did not accept the verification request.'))
        return
      }
      setNotice('The verification request was accepted by the provider. Check your inbox if delivery is available.')
      setCooldown(30)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setBusy(false)
    }
  }

  async function verify(event) {
    event.preventDefault()
    if (code.some((digit) => !digit)) return setError('Enter all six digits to verify your email.')
    setError('')
    setBusy(true)
    try {
      const response = await confirmEmail({ email, otp: code.join(''), challengeId })
      if (providerRejected(response)) {
        setError(providerMessage(response, 'The provider did not verify this email. Check the code and try again.'))
        return
      }
      if (!verificationConfirmed(response, 'email')) {
        setError('The provider did not confirm email verification. No verified status was assumed.')
        return
      }
      setVerified(true)
      if (response.user || response.access_token) window.setTimeout(() => navigate(phoneNumber ? '/verify-phone' : '/', { replace: true, state: { phoneNumber, countryCode } }), 900)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthFrame eyebrow="EMAIL VERIFICATION" title={verified ? 'Email verified' : 'Check your email'} description={verified ? 'Your email address has been verified by the provider.' : 'Enter the six-digit verification code from your email. The provider must be connected to deliver and verify codes.'} footer={verified && !phoneNumber ? <Link className="auth-link" to="/login">Continue to sign in</Link> : null}>
      {verified ? <><div className="auth-success-icon"><MailCheck size={23} /></div><p className="auth-success-copy">{phoneNumber ? 'Taking you to phone verification…' : 'Your email is verified. Sign in to continue if no session was created.'}</p><Link className="auth-submit" to={phoneNumber ? '/verify-phone' : '/login'}>Continue</Link></> : <>
        <AuthAvailability />
        <AuthNotice>{error}</AuthNotice>
        <AuthNotice tone="success">{notice}</AuthNotice>
        <form className="auth-form" onSubmit={verify}>
          <label className="auth-field" htmlFor="verify-email-address">Email address{editing ? <input id="verify-email-address" autoComplete="email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} /> : <span className="auth-otp-email">{email}</span>}</label>
          {!editing && <button className="auth-text-button" onClick={() => { setEditing(true); setCode(Array(6).fill('')) }} type="button">Change email address</button>}
          <p className="auth-otp-copy">Enter the code associated with <span className="auth-otp-email">{email || 'your email address'}</span>.</p>
          <OtpInput label="Email verification code" onChange={setCode} value={code} disabled={busy} />
          <div className="auth-resend-row"><span>{cooldown ? `Resend available in ${cooldown}s` : 'Didn’t receive a code?'}</span><button className="auth-text-button" disabled={busy || cooldown > 0 || !email} onClick={resend} type="button">Resend verification</button></div>
          <button className="auth-submit" disabled={busy || code.some((digit) => !digit)} type="submit">{busy ? <span className="auth-loading-line"><LoaderCircle className="auth-spinner" size={15} />Verifying…</span> : 'Verify email'}</button>
        </form>
        <Link className="auth-back-link" to="/signup"><ArrowLeft size={14} />Back to account creation</Link>
      </>}
    </AuthFrame>
  )
}

export function VerifyPhone() {
  const { confirmPhone, requestPhoneOtp, resendVerification } = useAuth()
  const location = useLocation()
  const [countryCode, setCountryCode] = useState(location.state?.countryCode || '+1')
  const [phoneNumber, setPhoneNumber] = useState(location.state?.phoneNumber || '')
  const [code, setCode] = useState(Array(6).fill(''))
  const [challengeId, setChallengeId] = useState('')
  const [phase, setPhase] = useState('phone')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (!cooldown) return undefined
    const timer = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  async function requestCode(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const response = await requestPhoneOtp({ countryCode, phoneNumber })
      if (providerRejected(response)) {
        setError(providerMessage(response, 'The provider did not accept the phone verification request.'))
        return
      }
      setChallengeId(response.challenge_id || '')
      setPhase('code')
      setNotice('The verification request was accepted by the provider. Enter the code if it arrives.')
      setCooldown(30)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setBusy(false)
    }
  }

  async function resend() {
    setError('')
    setBusy(true)
    try {
      const response = await resendVerification({ channel: 'phone', countryCode, phoneNumber, challengeId })
      if (providerRejected(response)) {
        setError(providerMessage(response, 'The provider did not accept the resend request.'))
        return
      }
      setNotice('The resend request was accepted by the provider. Enter the code if it arrives.')
      setCooldown(30)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setBusy(false)
    }
  }

  async function verify(event) {
    event.preventDefault()
    if (code.some((digit) => !digit)) return setError('Enter all six digits to verify your phone number.')
    setError('')
    setBusy(true)
    try {
      const response = await confirmPhone({ countryCode, phoneNumber, otp: code.join(''), challengeId })
      if (providerRejected(response)) {
        setError(providerMessage(response, 'The provider did not verify this phone number. Check the code and try again.'))
        return
      }
      if (!verificationConfirmed(response, 'phone')) {
        setError('The provider did not confirm phone verification. No verified status was assumed.')
        return
      }
      setPhase('success')
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthFrame eyebrow="PHONE VERIFICATION" title={phase === 'success' ? 'Phone verified' : 'Verify your phone'} description={phase === 'success' ? 'Your phone number was verified by the provider.' : 'A connected authentication provider is required to request and verify a phone code.'} footer={phase === 'success' ? <Link className="auth-link" to="/profile">View your profile</Link> : null}>
      {phase === 'success' ? <><div className="auth-success-icon"><ShieldCheck size={23} /></div><p className="auth-success-copy">{countryCode} {phoneNumber} is now verified.</p><Link className="auth-submit" to="/profile">Continue</Link></> : <>
        <AuthAvailability />
        <AuthNotice>{error}</AuthNotice>
        <AuthNotice tone="success">{notice}</AuthNotice>
        {phase === 'phone' ? <form className="auth-form" onSubmit={requestCode}>
          <div className="auth-field"><span>Phone number</span><div className="auth-phone-row"><select aria-label="Country calling code" value={countryCode} onChange={(event) => setCountryCode(event.target.value)}>{countries.map((country) => <option key={country.code} value={country.code}>{country.code} {country.name}</option>)}</select><input aria-label="Phone number" autoComplete="tel-national" inputMode="tel" onChange={(event) => setPhoneNumber(event.target.value)} placeholder="Phone number" required type="tel" value={phoneNumber} /></div></div>
          <button className="auth-submit" disabled={busy} type="submit">{busy ? <span className="auth-loading-line"><LoaderCircle className="auth-spinner" size={15} />Requesting…</span> : 'Request verification code'}</button>
        </form> : <form className="auth-form" onSubmit={verify}>
          <p className="auth-otp-copy">Enter the six-digit code for <span className="auth-otp-email">{countryCode} {phoneNumber}</span>.</p>
          <OtpInput label="Phone verification code" onChange={setCode} value={code} disabled={busy} />
          <div className="auth-resend-row"><button className="auth-text-button" onClick={() => { setPhase('phone'); setCode(Array(6).fill('')); setNotice('') }} type="button">Change phone number</button><button className="auth-text-button" disabled={busy || cooldown > 0} onClick={resend} type="button">{cooldown ? `Resend in ${cooldown}s` : 'Resend code'}</button></div>
          <button className="auth-submit" disabled={busy || code.some((digit) => !digit)} type="submit">{busy ? <span className="auth-loading-line"><LoaderCircle className="auth-spinner" size={15} />Verifying…</span> : 'Verify phone'}</button>
        </form>}
        <Link className="auth-back-link" to="/signup"><ArrowLeft size={14} />Back to sign up</Link>
      </>}
    </AuthFrame>
  )
}

export function ForgotPassword() {
  const { requestPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const response = await requestPasswordReset(email)
      if (providerRejected(response)) {
        setError(providerMessage(response, 'The provider could not process the reset request.'))
        return
      }
      setSubmitted(true)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthFrame eyebrow="ACCOUNT RECOVERY" title={submitted ? 'Check your inbox' : 'Reset your password'} description={submitted ? 'If this address is associated with an account, the provider will send recovery instructions.' : 'Enter the email address on your account and we’ll request a reset link.'} footer={<Link className="auth-link" to="/login">Return to sign in</Link>}>
      {submitted ? <><div className="auth-success-icon"><MailCheck size={23} /></div><p className="auth-success-copy">The reset request was accepted. Check your email if delivery is enabled by your provider.</p><button className="auth-submit" onClick={() => setSubmitted(false)} type="button">Try another email</button></> : <>
        <AuthAvailability />
        <AuthNotice>{error}</AuthNotice>
        <form className="auth-form" onSubmit={submit}>
          <label className="auth-field" htmlFor="reset-email">Email address<input id="reset-email" autoComplete="email" onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" required type="email" value={email} /></label>
          <button className="auth-submit" disabled={busy} type="submit">{busy ? <span className="auth-loading-line"><LoaderCircle className="auth-spinner" size={15} />Requesting…</span> : 'Request reset link'}</button>
        </form>
      </>}
    </AuthFrame>
  )
}

export function ResetPassword() {
  const { resetPassword } = useAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token') || ''
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [completed, setCompleted] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (password !== confirmation) return setError('Passwords do not match.')
    setError('')
    setBusy(true)
    try {
      const response = await resetPassword({ token, password })
      if (providerRejected(response)) {
        setError(providerMessage(response, 'The provider did not accept this password reset.'))
        return
      }
      setCompleted(true)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthFrame eyebrow="ACCOUNT RECOVERY" title={completed ? 'Password updated' : 'Choose a new password'} description={completed ? 'The authentication provider confirmed your password update.' : 'Choose a new password for your DOCUSAGE AI account.'} footer={completed ? <button className="auth-text-button" onClick={() => navigate('/login')} type="button">Continue to sign in</button> : <Link className="auth-link" to="/login">Return to sign in</Link>}>
      {completed ? <div className="auth-success-icon"><Check size={23} /></div> : !token ? <><AuthNotice>A reset token is missing from this link. Request a new reset link to continue.</AuthNotice><Link className="auth-submit" to="/forgot-password">Request reset link</Link></> : <>
        <AuthAvailability />
        <AuthNotice>{error}</AuthNotice>
        <form className="auth-form" onSubmit={submit}>
          <PasswordField id="new-password" label="New password" value={password} onChange={setPassword} autoComplete="new-password" />
          <PasswordField id="confirm-new-password" label="Confirm new password" value={confirmation} onChange={setConfirmation} autoComplete="new-password" />
          <button className="auth-submit" disabled={busy} type="submit">{busy ? <span className="auth-loading-line"><LoaderCircle className="auth-spinner" size={15} />Updating…</span> : 'Update password'}</button>
        </form>
      </>}
    </AuthFrame>
  )
}