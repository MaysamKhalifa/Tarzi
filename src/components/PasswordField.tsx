'use client'

import { useEffect, useMemo, useState } from 'react'
import { Eye, EyeOff, Check, X } from 'lucide-react'
import { ZxcvbnFactory } from '@zxcvbn-ts/core'
import * as zxcvbnCommonPackage from '@zxcvbn-ts/language-common'
import * as zxcvbnEnPackage from '@zxcvbn-ts/language-en'
import { useLanguage } from '@/lib/context/LanguageContext'

let zxcvbnInstance: ZxcvbnFactory | null = null
function getZxcvbn() {
  if (!zxcvbnInstance) {
    zxcvbnInstance = new ZxcvbnFactory({
      dictionary: { ...zxcvbnCommonPackage.dictionary, ...zxcvbnEnPackage.dictionary },
      graphs: zxcvbnCommonPackage.adjacencyGraphs,
      translations: zxcvbnEnPackage.translations,
    })
  }
  return zxcvbnInstance
}

export function checkPasswordRequirements(password: string) {
  return {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /\d/.test(password),
    symbol: /[^a-zA-Z0-9]/.test(password),
  }
}

// score: 0-4 (zxcvbn scale). 0-2 "weak" (blocked) -- zxcvbn's own docs treat
// score 2 ("somewhat guessable") as crackable by a throttled online attack
// within hours, not safe to accept -- 3 "fair", 4 "strong".
export function getPasswordStrength(password: string, userInputs: string[] = []) {
  if (!password) return { score: 0, label: 'weak' as const }
  const result = getZxcvbn().check(password, userInputs)
  const label = result.score <= 2 ? 'weak' : result.score === 3 ? 'fair' : 'strong'
  return { score: result.score, label: label as 'weak' | 'fair' | 'strong' }
}

export function isPasswordValid(password: string, confirmPassword: string, userInputs: string[] = []): boolean {
  const reqs = checkPasswordRequirements(password)
  if (!Object.values(reqs).every(Boolean)) return false
  if (password !== confirmPassword) return false
  return getPasswordStrength(password, userInputs).label !== 'weak'
}

interface PasswordFieldProps {
  password: string
  confirmPassword: string
  onPasswordChange: (v: string) => void
  onConfirmPasswordChange: (v: string) => void
  userInputs?: string[]
  onValidityChange?: (valid: boolean) => void
  passwordLabel?: string
  confirmLabel?: string
}

export default function PasswordField({
  password, confirmPassword, onPasswordChange, onConfirmPasswordChange,
  userInputs = [], onValidityChange, passwordLabel, confirmLabel,
}: PasswordFieldProps) {
  const { t, isRTL } = useLanguage()
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const reqs = useMemo(() => checkPasswordRequirements(password), [password])
  const strength = useMemo(() => getPasswordStrength(password, userInputs), [password, userInputs])
  const valid = useMemo(
    () => isPasswordValid(password, confirmPassword, userInputs),
    [password, confirmPassword, userInputs]
  )

  useEffect(() => { onValidityChange?.(valid) }, [valid, onValidityChange])

  const InputStyle = { border: '1.5px solid #e8e8e8', background: '#fafafa', fontSize: 15 }
  const eyeSide = isRTL ? 'left-4' : 'right-4'
  const paddingSide = isRTL ? 'pl-12' : 'pr-12'

  const strengthColor = strength.label === 'weak' ? '#d32f2f' : strength.label === 'fair' ? '#f9a825' : '#2e7d32'
  const strengthWidth = `${((strength.score + 1) / 5) * 100}%`
  const showMatch = confirmPassword.length > 0
  const matches = password === confirmPassword && password.length > 0

  const ChecklistItem = ({ met, label }: { met: boolean; label: string }) => (
    <div className="flex items-center gap-1.5" style={{ fontSize: 12 }}>
      {met ? <Check size={13} color="#2e7d32" /> : <X size={13} color="#bdbdbd" />}
      <span style={{ color: met ? '#2e7d32' : '#9e9e9e' }}>{label}</span>
    </div>
  )

  return (
    <>
      <div>
        <label style={{ fontSize: 13, fontWeight: 600, color: '#555', display: 'block', marginBottom: 6 }}>
          {passwordLabel ?? t('password_field', 'password')}
        </label>
        <div className="relative">
          <input
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={e => onPasswordChange(e.target.value)}
            placeholder={t('password_field', 'placeholder_password')}
            autoComplete="new-password"
            className={`w-full px-4 py-3.5 rounded-xl ${paddingSide} outline-none transition-all`}
            style={InputStyle}
            onFocus={e => e.target.style.borderColor = '#e91e8c'}
            onBlur={e => e.target.style.borderColor = '#e8e8e8'}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? t('password_field', 'hide_password') : t('password_field', 'show_password')}
            className={`absolute ${eyeSide} top-1/2 -translate-y-1/2`}
            style={{ color: '#9e9e9e' }}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        {password.length > 0 && (
          <div className="mt-2">
            <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: '#eeeeee' }}>
              <div className="h-full rounded-full transition-all" style={{ width: strengthWidth, background: strengthColor }} />
            </div>
            <p style={{ fontSize: 11, fontWeight: 700, color: strengthColor, marginTop: 3 }}>
              {t('password_field', `strength_${strength.label}`)}
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-x-3 gap-y-1 mt-2">
          <ChecklistItem met={reqs.length} label={t('password_field', 'req_length')} />
          <ChecklistItem met={reqs.upper} label={t('password_field', 'req_upper')} />
          <ChecklistItem met={reqs.lower} label={t('password_field', 'req_lower')} />
          <ChecklistItem met={reqs.number} label={t('password_field', 'req_number')} />
          <ChecklistItem met={reqs.symbol} label={t('password_field', 'req_symbol')} />
        </div>
      </div>

      <div>
        <label style={{ fontSize: 13, fontWeight: 600, color: '#555', display: 'block', marginBottom: 6 }}>
          {confirmLabel ?? t('password_field', 'confirm_password')}
        </label>
        <div className="relative">
          <input
            type={showConfirm ? 'text' : 'password'}
            value={confirmPassword}
            onChange={e => onConfirmPasswordChange(e.target.value)}
            placeholder={t('password_field', 'placeholder_confirm')}
            autoComplete="new-password"
            className={`w-full px-4 py-3.5 rounded-xl ${paddingSide} outline-none transition-all`}
            style={InputStyle}
            onFocus={e => e.target.style.borderColor = '#e91e8c'}
            onBlur={e => e.target.style.borderColor = '#e8e8e8'}
          />
          <button
            type="button"
            onClick={() => setShowConfirm(!showConfirm)}
            aria-label={showConfirm ? t('password_field', 'hide_password') : t('password_field', 'show_password')}
            className={`absolute ${eyeSide} top-1/2 -translate-y-1/2`}
            style={{ color: '#9e9e9e' }}
          >
            {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        {showMatch && (
          <div className="mt-1.5">
            <ChecklistItem met={matches} label={t('password_field', matches ? 'match' : 'no_match')} />
          </div>
        )}
      </div>
    </>
  )
}
