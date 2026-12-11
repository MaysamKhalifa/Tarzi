'use client'

import { useState } from 'react'
import { Eye, EyeOff, Check, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useLanguage } from '@/lib/context/LanguageContext'
import PasswordField, { isPasswordValid } from './PasswordField'

interface ChangePasswordFormProps {
  email: string
  fullName?: string
}

export default function ChangePasswordForm({ email, fullName }: ChangePasswordFormProps) {
  const { t, isRTL } = useLanguage()
  const [currentPassword, setCurrentPassword] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const userInputs = [fullName, email, email.split('@')[0], 'tarzi'].filter(Boolean) as string[]
  const eyeSide = isRTL ? 'left-4' : 'right-4'
  const paddingSide = isRTL ? 'pl-12' : 'pr-12'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!currentPassword) { setError(t('change_password', 'err_current_required')); return }
    // Awaits the lazy-loaded zxcvbn dictionaries if not yet ready.
    if (!(await isPasswordValid(newPassword, confirmPassword, userInputs))) {
      setError(t('password_field', 'err_weak_score')); return
    }
    setSaving(true)
    try {
      const supabase = createClient()
      // Re-authenticate with the current password before allowing the
      // change -- Supabase has no standalone "verify current password"
      // call, so signing in again with the same email is the accepted
      // way to confirm it without a separate credential-check endpoint.
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password: currentPassword })
      if (signInError) {
        setError(t('change_password', 'err_current_incorrect'))
        setSaving(false)
        return
      }
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword })
      if (updateError) {
        const isWeakPassword = updateError.code === 'weak_password'
          || /password/i.test(updateError.message) && /weak|characters|should contain/i.test(updateError.message)
        setError(isWeakPassword ? t('password_field', 'err_weak_server') : updateError.message)
        setSaving(false)
        return
      }
      setSuccess(true)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch {
      setError(t('change_password', 'err_generic'))
    }
    setSaving(false)
  }

  if (success) {
    return (
      <div className="flex flex-col items-center text-center gap-3 py-4">
        <div className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: '#e8f5e9' }}>
          <Check size={28} color="#2e7d32" />
        </div>
        <p style={{ fontSize: 15, fontWeight: 700, color: '#1a1a1a' }}>{t('change_password', 'success_title')}</p>
        <p style={{ fontSize: 13, color: '#616161' }}>{t('change_password', 'success_sub')}</p>
        <button
          onClick={() => setSuccess(false)}
          className="w-full py-3.5 rounded-2xl text-white font-bold text-sm mt-2"
          style={{ background: 'linear-gradient(135deg, #e91e8c 0%, #f06292 100%)' }}
        >
          {t('change_password', 'done_btn')}
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {error && (
        <div className="p-3 rounded-xl text-sm" style={{ background: '#fff5f5', border: '1px solid #fecaca', color: '#dc2626' }}>
          {error}
        </div>
      )}

      <div>
        <label style={{ fontSize: 13, fontWeight: 600, color: '#555', display: 'block', marginBottom: 6 }}>
          {t('change_password', 'current_password')}
        </label>
        <div className="relative">
          <input
            type={showCurrent ? 'text' : 'password'}
            value={currentPassword}
            onChange={e => setCurrentPassword(e.target.value)}
            placeholder={t('change_password', 'placeholder_current')}
            autoComplete="current-password"
            className={`w-full px-4 py-3.5 rounded-xl ${paddingSide} outline-none transition-all`}
            style={{ border: '1.5px solid #e8e8e8', background: '#fafafa', fontSize: 15 }}
            onFocus={e => e.target.style.borderColor = '#e91e8c'}
            onBlur={e => e.target.style.borderColor = '#e8e8e8'}
          />
          <button
            type="button"
            onClick={() => setShowCurrent(!showCurrent)}
            aria-label={showCurrent ? t('password_field', 'hide_password') : t('password_field', 'show_password')}
            className={`absolute ${eyeSide} top-1/2 -translate-y-1/2`}
            style={{ color: '#9e9e9e' }}
          >
            {showCurrent ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>

      <PasswordField
        password={newPassword}
        confirmPassword={confirmPassword}
        onPasswordChange={setNewPassword}
        onConfirmPasswordChange={setConfirmPassword}
        userInputs={userInputs}
        passwordLabel={t('change_password', 'new_password')}
      />

      <button
        type="submit"
        disabled={saving}
        className="w-full py-3.5 rounded-2xl text-white font-bold text-sm flex items-center justify-center gap-2 mt-1"
        style={{ background: saving ? '#f9a0c8' : 'linear-gradient(135deg, #e91e8c 0%, #f06292 100%)' }}
      >
        {saving ? (<><Loader2 size={16} className="animate-spin" /> {t('change_password', 'saving')}</>) : t('change_password', 'save_btn')}
      </button>
    </form>
  )
}
