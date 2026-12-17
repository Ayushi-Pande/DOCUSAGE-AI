import { useRef } from 'react'

export default function OtpInput({ value, onChange, disabled = false, label = 'Verification code' }) {
  const inputRefs = useRef([])
  const digits = Array.from({ length: 6 }, (_, index) => value[index] || '')

  function updateDigit(index, rawValue) {
    const entered = rawValue.replace(/\D/g, '')
    const next = [...digits]
    if (!entered) {
      next[index] = ''
      onChange(next)
      return
    }
    for (let offset = 0; offset < entered.length && index + offset < 6; offset += 1) next[index + offset] = entered[offset]
    onChange(next)
    inputRefs.current[Math.min(index + entered.length, 5)]?.focus()
  }

  function handleKeyDown(event, index) {
    if (event.key === 'Backspace') {
      event.preventDefault()
      const next = [...digits]
      if (digits[index]) next[index] = ''
      else if (index > 0) {
        next[index - 1] = ''
        inputRefs.current[index - 1]?.focus()
      }
      onChange(next)
    }
    if (event.key === 'Delete') {
      event.preventDefault()
      const next = [...digits]
      next[index] = ''
      onChange(next)
    }
    if (event.key === 'ArrowLeft' && index > 0) inputRefs.current[index - 1]?.focus()
    if (event.key === 'ArrowRight' && index < 5) inputRefs.current[index + 1]?.focus()
  }

  function handlePaste(event) {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (!pasted) return
    event.preventDefault()
    onChange(Array.from({ length: 6 }, (_, index) => pasted[index] || ''))
    inputRefs.current[Math.min(pasted.length, 5)]?.focus()
  }

  return (
    <div className="otp-inputs" role="group" aria-label={label}>
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(element) => { inputRefs.current[index] = element }}
          aria-label={`${label}, digit ${index + 1} of 6`}
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          disabled={disabled}
          inputMode="numeric"
          maxLength={6}
          onChange={(event) => updateDigit(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(event, index)}
          onPaste={handlePaste}
          value={digit}
        />
      ))}
    </div>
  )
}