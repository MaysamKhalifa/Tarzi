'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Scissors, CheckCircle, XCircle, Loader2, ShieldCheck } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useLanguage } from '@/lib/context/LanguageContext'
import PasswordField, { isPasswordValid } from '@/components/PasswordField'
import { usePageTitle } from '@/lib/hooks/usePageTitle'

// Link-based reset via Supabase's token_hash method (not PKCE/implicit):
// the email link is {{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery,
// verified statelessly server-side -- unlike PKCE (which needs the
// code-verifier saved in the SAME browser that requested the reset) or
// implicit/detectSessionInUrl (which silently auto-verifies on ANY page
// load), this works in any browser/device and verifies ONLY when the user
// explicitly clicks Continue below -- not automatically on page load, so an
// email-scanning bot visiting the link first can't burn the one-time token
// before the real user clicks it.
type Status = 'loading' | 'awaiting_continue' | 'verifying' | 'ready' | 'success' | 'invalid'

export default function ResetPasswordPage() {
  const router = useRouter()
  const { t, isRTL } = useLanguage()
  usePageTitle(t('reset_password', 'title'))
  const [status, setStatus] = useState<Status>('loading')
  const [tokenHash, setTokenHash] = useState('')
  const [verifyError, setVerifyError] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [userEmail, setUserEmail] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const hash = params.get('token_hash')
    const type = params.get('type')
    if (hash && type === 'recovery') {
      setTokenHash(hash)
      setStatus('awaiting_continue')
    } else {
      setStatus('invalid')
    }
  }, [])

  const handleContinue = async () => {
    setStatus('verifying')
    setVerifyError('')
    try {
      const supabase = createClient()
      const { error: err } = await supabase.auth.verifyOtp({ type: 'recovery', token_hash: tokenHash })
      if (err) {
        console.error('[reset-password] verifyOtp failed:', err.status, err.message)
        setVerifyError(err.message)
        setStatus('invalid')
        return
      }
      // Pass the now-authenticated user's own email to the strength meter so
      // identity-based passwords (e.g. "Tarzi-" + their email) score low.
      const { data: userData } = await supabase.auth.getUser()
      if (userData.user?.email) setUserEmail(userData.user.email)
      setStatus('ready')
    } catch (err) {
      console.error('[reset-password] Unexpected error verifying link:', err)
      setStatus('invalid')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!password || !confirmPassword) { setError(t('reset_password', 'err_required')); return }
    // Validate here (not a state value fed by a child useEffect, which can
    // lag a fast type-then-submit sequence) -- this awaits the lazy-loaded
    // zxcvbn dictionaries if they haven't finished loading yet, so submit
    // is blocked until the full strength check has actually run.
    const userInputs = [userEmail, userEmail.split('@')[0], 'tarzi'].filter(Boolean)
    if (!(await isPasswordValid(password, confirmPassword, userInputs))) {
      setError(t('password_field', 'err_weak_score')); return
    }
    setSaving(true)
    setError('')
    try {
      const supabase = createClient()
      const { error: err } = await supabase.auth.updateUser({ password })
      if (err) {
        console.error('[reset-password] updateUser failed:', err.status, err.message)
        const isWeakPassword = err.code === 'weak_password'
          || /password/i.test(err.message) && /weak|characters|should contain/i.test(err.message)
        setError(isWeakPassword ? t('password_field', 'err_weak_server') : err.message)
        setSaving(false)
        return
      }
      setStatus('success')
      setTimeout(() => router.replace('/home'), 1500)
    } catch (err) {
      console.error('[reset-password] Unexpected error:', err)
      setError(t('reset_password', 'err_required'))
      setSaving(false)
    }
  }

  if (status === 'loading') {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-white px-6 text-center">
        <Loader2 size={40} color="#e91e8c" className="animate-spin" />
      </div>
    )
  }

  if (status === 'invalid') {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-white px-6 text-center" dir={isRTL ? 'rtl' : 'ltr'}>
        <div className="w-24 h-24 rounded-full flex items-center justify-center mb-6" style={{ background: '#fff0f0' }}>
          <XCircle size={40} color="#d32f2f" />
        </div>
        <h2 style={{ fontSize: 24, fontWeight: 800, color: '#1a1a1a', marginBottom: 10 }}>{t('reset_password', 'invalid_title')}</h2>
        <p style={{ color: '#9e9e9e', fontSize: 14, lineHeight: 1.7, marginBottom: 24 }}>
          {verifyError || t('reset_password', 'invalid_sub')}
        </p>
        <Link href="/forgot-password" className="w-full py-4 rounded-full text-white font-bold text-base block"
          style={{ background: 'linear-gradient(135deg, #e91e8c 0%, #f06292 100%)' }}>
          {t('reset_password', 'send_new_link')}
        </Link>
      </div>
    )
  }

  if (status === 'awaiting_continue' || status === 'verifying') {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-white px-6 text-center" dir={isRTL ? 'rtl' : 'ltr'}>
        <div className="w-24 h-24 rounded-full flex items-center justify-center mb-6"
          style={{ background: 'linear-gradient(135deg, #fce4ec 0%, #f8bbd0 100%)' }}>
          <ShieldCheck size={40} color="#e91e8c" />
        </div>
        <h2 style={{ fontSize: 24, fontWeight: 800, color: '#1a1a1a', marginBottom: 10 }}>{t('reset_password', 'link_title')}</h2>
        <p style={{ color: '#9e9e9e', fontSize: 14, lineHeight: 1.7, marginBottom: 24 }}>{t('reset_password', 'link_subtitle')}</p>
        <button onClick={handleContinue} disabled={status === 'verifying'}
          className="w-full py-4 rounded-full text-white font-bold text-base"
          style={{ background: status === 'verifying' ? '#f9a0c8' : 'linear-gradient(135deg, #e91e8c 0%, #f06292 100%)', boxShadow: '0 4px 15px rgba(233,30,140,0.3)' }}>
          {status === 'verifying' ? t('reset_password', 'verifying') : t('reset_password', 'continue_btn')}
        </button>
      </div>
    )
  }

  if (status === 'success') {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-white px-6 text-center" dir={isRTL ? 'rtl' : 'ltr'}>
        <div className="w-24 h-24 rounded-full flex items-center justify-center mb-6" style={{ background: '#e8f5e9' }}>
          <CheckCircle size={40} color="#2e7d32" />
        </div>
        <h2 style={{ fontSize: 24, fontWeight: 800, color: '#1a1a1a', marginBottom: 10 }}>{t('reset_password', 'success_title')}</h2>
        <p style={{ color: '#9e9e9e', fontSize: 14, lineHeight: 1.7 }}>{t('reset_password', 'success_sub')}</p>
      </div>
    )
  }

  // status === 'ready' -- the password form
  return (
    <div className="min-h-dvh flex flex-col bg-white" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="flex items-center justify-center px-6 pt-12 pb-8"
        style={{ background: 'linear-gradient(160deg, #e91e8c 0%, #f06292 60%, #fce4ec 100%)' }}>
        <div className="text-center">
          <div className="w-16 h-16 rounded-2xl bg-white flex items-center justify-center mx-auto mb-3"
            style={{ boxShadow: '0 6px 20px rgba(233,30,140,0.25)' }}>
            <Scissors size={30} color="#e91e8c" strokeWidth={1.8} />
          </div>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: 'white' }}>{t('reset_password', 'title')}</h1>
          <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: 14, marginTop: 2 }}>{t('reset_password', 'subtitle')}</p>
        </div>
      </div>

      <div className="px-6 py-6 -mt-6 rounded-t-3xl bg-white flex-1">
        {error && (
          <div className="mb-4 px-4 py-3 rounded-xl text-sm"
            style={{ background: '#fff0f0', color: '#d32f2f', border: '1px solid #ffcdd2' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <PasswordField
            password={password}
            confirmPassword={confirmPassword}
            onPasswordChange={setPassword}
            onConfirmPasswordChange={setConfirmPassword}
            userInputs={[userEmail, userEmail.split('@')[0], 'tarzi'].filter(Boolean)}
          />

          <button type="submit" disabled={saving}
            className="w-full py-4 rounded-full text-white font-bold text-base mt-2 transition-all"
            style={{ background: saving ? '#f9a0c8' : 'linear-gradient(135deg, #e91e8c 0%, #f06292 100%)', boxShadow: '0 4px 15px rgba(233,30,140,0.3)' }}>
            {saving ? t('reset_password', 'saving') : t('reset_password', 'btn')}
          </button>
        </form>
      </div>
    </div>
  )
}
