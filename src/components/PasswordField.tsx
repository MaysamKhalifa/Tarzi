'use client'

import { useEffect, useMemo, useState } from 'react'
import { Eye, EyeOff, Check, X } from 'lucide-react'
import type { ZxcvbnFactory as ZxcvbnFactoryType } from '@zxcvbn-ts/core'
import { useLanguage } from '@/lib/context/LanguageContext'

export function checkPasswordRequirements(password: string) {
  return {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /\d/.test(password),
    symbol: /[^a-zA-Z0-9]/.test(password),
  }
}

// The zxcvbn-ts engine + English dictionaries are ~800KB and only needed on
// password pages, so they're dynamically imported instead of bundled with
// the page itself -- this starts loading right after mount (see the
// useEffect below) rather than blocking the page's initial JS.
// Of language-en's dictionary we only pull commonWords/firstnames/lastnames
// (skipping the deep-import paths below is what gets us that saving --
// importing the package's public barrel re-bundles everything it combines,
// including wikipedia-en and wordSequences, which the dictionary-compression
// of @zxcvbn-ts/language-en's own index.mjs doesn't let us tree-shake). The
// wikipedia/wordSequences dictionaries add real weight for low marginal
// value here (identity-based passwords are already caught by passing the
// user's own name/email as userInputs below, at zero bundle cost), and
// result.feedback (which needs `translations`) is never read, so that's
// skipped too. These are undocumented subpaths of the package rather than
// its public API, so a future @zxcvbn-ts/language-en upgrade could move or
// rename them -- if a build ever fails to resolve one of these imports,
// check the package's dist/ layout and update the paths here.
let zxcvbnPromise: Promise<InstanceType<typeof ZxcvbnFactoryType>> | null = null
function loadZxcvbn() {
  if (!zxcvbnPromise) {
    zxcvbnPromise = (async () => {
      const [
        { ZxcvbnFactory },
        common,
        { default: commonWordsEn },
        { default: firstnamesEn },
        { default: lastnamesEn },
      ] = await Promise.all([
        import('@zxcvbn-ts/core'),
        import('@zxcvbn-ts/language-common'),
        import('@zxcvbn-ts/language-en/dist/commonWords.json.mjs'),
        import('@zxcvbn-ts/language-en/dist/firstnames.json.mjs'),
        import('@zxcvbn-ts/language-en/dist/lastnames.json.mjs'),
      ])
      return new ZxcvbnFactory({
        dictionary: {
          ...common.dictionary,
          'commonWords-en': commonWordsEn,
          'firstnames-en': firstnamesEn,
          'lastnames-en': lastnamesEn,
        },
        graphs: common.adjacencyGraphs,
      })
    })()
  }
  return zxcvbnPromise
}

// score: 0-4 (zxcvbn scale). 0-2 "weak" (blocked) -- zxcvbn's own docs treat
// score 2 ("somewhat guessable") as crackable by a throttled online attack
// within hours, not safe to accept -- 3 "fair", 4 "strong".
export async function getPasswordStrength(password: string, userInputs: string[] = []) {
  if (!password) return { score: 0, label: 'weak' as const }
  const zxcvbn = await loadZxcvbn()
  const result = zxcvbn.check(password, userInputs)
  const label = result.score <= 2 ? 'weak' : result.score === 3 ? 'fair' : 'strong'
  return { score: result.score, label: label as 'weak' | 'fair' | 'strong' }
}

export async function isPasswordValid(password: string, confirmPassword: string, userInputs: string[] = []): Promise<boolean> {
  const reqs = checkPasswordRequirements(password)
  if (!Object.values(reqs).every(Boolean)) return false
  if (password !== confirmPassword) return false
  const strength = await getPasswordStrength(password, userInputs)
  return strength.label !== 'weak'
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
  const [zxcvbnReady, setZxcvbnReady] = useState(false)
  const [strength, setStrength] = useState<{ score: number; label: 'weak' | 'fair' | 'strong' }>({ score: 0, label: 'weak' })

  const reqs = useMemo(() => checkPasswordRequirements(password), [password])

  useEffect(() => {
    let cancelled = false
    loadZxcvbn().then(() => { if (!cancelled) setZxcvbnReady(true) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!zxcvbnReady) return
    let cancelled = false
    getPasswordStrength(password, userInputs).then(s => { if (!cancelled) setStrength(s) })
    return () => { cancelled = true }
  }, [zxcvbnReady, password, userInputs])

  useEffect(() => {
    let cancelled = false
    isPasswordValid(password, confirmPassword, userInputs).then(v => { if (!cancelled) onValidityChange?.(v) })
    return () => { cancelled = true }
  }, [password, confirmPassword, userInputs, onValidityChange])

  const InputStyle = { border: '1.5px solid #e8e8e8', background: '#fafafa', fontSize: 15 }
  const eyeSide = isRTL ? 'left-4' : 'right-4'
  const paddingSide = isRTL ? 'pl-12' : 'pr-12'

  const checking = !zxcvbnReady && password.length > 0
  const strengthColor = checking ? '#bdbdbd' : strength.label === 'weak' ? '#d32f2f' : strength.label === 'fair' ? '#f9a825' : '#2e7d32'
  const strengthWidth = checking ? '20%' : `${((strength.score + 1) / 5) * 100}%`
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
              {checking ? t('password_field', 'strength_checking') : t('password_field', `strength_${strength.label}`)}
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
