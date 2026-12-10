'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Scissors, Mail, CheckCircle, RefreshCw, ShieldCheck, Eye, EyeOff } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useLanguage } from '@/lib/context/LanguageContext'

type Step = 'email' | 'verify' | 'success'

const RESEND_COOLDOWN_SECONDS = 30

export default function ForgotPasswordPage() {
  const router = useRouter()
  const { t, isRTL } = useLanguage()
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')

  // Email step
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')

  // Verify step
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [verifyError, setVerifyError] = useState('')
  const [resending, setResending] = useState(false)
  const [resent, setResent] = useState(false)
  const [resendError, setResendError] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    return () => { if (cooldownRef.current) clearInterval(cooldownRef.current) }
  }, [])

  const startCooldown = () => {
    setCooldown(RESEND_COOLDOWN_SECONDS)
    if (cooldownRef.current) clearInterval(cooldownRef.current)
    cooldownRef.current = setInterval(() => {
      setCooldown(c => {
        if (c <= 1) {
          if (cooldownRef.current) clearInterval(cooldownRef.current)
          return 0
        }
        return c - 1
      })
    }, 1000)
  }

  const sendCode = async (targetEmail: string) => {
    const supabase = createClient()
    return supabase.auth.resetPasswordForEmail(targetEmail)
  }

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) { setSendError(t('forgot_password', 'err_required')); return }
    setSending(true)
    setSendError('')
    try {
      const { error: err } = await sendCode(email)
      if (err) {
        console.error('[forgot-password] resetPasswordForEmail failed:', err.status, err.message)
        setSendError(err.message || t('forgot_password', 'err_generic'))
        setSending(false)
        return
      }
      setStep('verify')
      startCooldown()
    } catch (err) {
      console.error('[forgot-password] Unexpected error:', err)
      setSendError(t('forgot_password', 'err_generic'))
    } finally {
      setSending(false)
    }
  }

  const handleResend = async () => {
    if (cooldown > 0 || resending) return
    setResending(true)
    setResendError('')
    setResent(false)
    try {
      const { error: err } = await sendCode(email)
      if (err) {
        console.error('[forgot-password] resend failed:', err.status, err.message)
        setResendError(err.message || t('forgot_password', 'err_generic'))
      } else {
        setResent(true)
        startCooldown()
      }
    } finally {
      setResending(false)
    }
  }

  const handleVerifyAndReset = async (e: React.FormEvent) => {
    e.preventDefault()
    if (code.trim().length !== 6) { setVerifyError(t('forgot_password', 'err_code_length')); return }
    if (!password || !confirmPassword) { setVerifyError(t('forgot_password', 'err_password_required')); return }
    if (password.length < 8) { setVerifyError(t('forgot_password', 'err_password_length')); return }
    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9])/.test(password)) { setVerifyError(t('forgot_password', 'err_password_weak')); return }
    if (password !== confirmPassword) { setVerifyError(t('forgot_password', 'err_password_match')); return }

    setVerifying(true)
    setVerifyError('')
    try {
      const supabase = createClient()
      const { error: verifyErr } = await supabase.auth.verifyOtp({
        email,
        token: code.trim(),
        type: 'recovery',
      })
      if (verifyErr) {
        console.error('[forgot-password] verifyOtp failed:', verifyErr.status, verifyErr.message)
        setVerifyError(verifyErr.message)
        setVerifying(false)
        return
      }
      const { error: updateErr } = await supabase.auth.updateUser({ password })
      if (updateErr) {
        console.error('[forgot-password] updateUser failed:', updateErr.status, updateErr.message)
        setVerifyError(updateErr.message)
        setVerifying(false)
        return
      }
      setStep('success')
      setTimeout(() => router.replace('/home'), 1500)
    } catch (err) {
      console.error('[forgot-password] Unexpected error verifying/resetting:', err)
      setVerifyError(t('forgot_password', 'err_generic'))
      setVerifying(false)
    }
  }

  const InputStyle = { border: '1.5px solid #e8e8e8', background: '#fafafa', fontSize: 15 }

  if (step === 'success') {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-white px-6 text-center" dir={isRTL ? 'rtl' : 'ltr'}>
        <div className="w-24 h-24 rounded-full flex items-center justify-center mb-6" style={{ background: '#e8f5e9' }}>
          <CheckCircle size={40} color="#2e7d32" />
        </div>
        <h2 style={{ fontSize: 24, fontWeight: 800, color: '#1a1a1a', marginBottom: 10 }}>{t('forgot_password', 'success_title')}</h2>
        <p style={{ color: '#9e9e9e', fontSize: 14, lineHeight: 1.7 }}>{t('forgot_password', 'success_sub')}</p>
      </div>
    )
  }

  if (step === 'verify') {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-white px-6 py-10 text-center" dir={isRTL ? 'rtl' : 'ltr'}>
        <div className="w-20 h-20 rounded-full flex items-center justify-center mb-5"
          style={{ background: 'linear-gradient(135deg, #fce4ec 0%, #f8bbd0 100%)' }}>
          <Mail size={34} color="#e91e8c" />
        </div>
        <h2 style={{ fontSize: 22, fontWeight: 800, color: '#1a1a1a', marginBottom: 8 }}>
          {t('forgot_password', 'sent_title')}
        </h2>
        <p style={{ color: '#555', fontSize: 14, lineHeight: 1.6, marginBottom: 2 }}>
          {t('forgot_password', 'sent_sub')}
        </p>
        <p style={{ color: '#e91e8c', fontWeight: 700, fontSize: 15, marginBottom: 16 }}>{email}</p>
        <p style={{ color: '#9e9e9e', fontSize: 12, lineHeight: 1.6, marginBottom: 20 }}>
          {t('forgot_password', 'sent_check')}
        </p>

        <form onSubmit={handleVerifyAndReset} className="w-full flex flex-col gap-4" style={{ textAlign: isRTL ? 'right' : 'left' }}>
          <div>
            <label style={{ fontSize: 13, fontWeight: 600, color: '#555', display: 'block', marginBottom: 6 }}>
              {t('forgot_password', 'code_label')}
            </label>
            <div className="relative">
              <input type="text" inputMode="numeric" maxLength={6} value={code}
                onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
                placeholder={t('forgot_password', 'code_placeholder')}
                className="w-full px-4 py-3.5 rounded-xl pl-11 outline-none transition-all text-center"
                style={{ ...InputStyle, letterSpacing: 6, fontWeight: 700 }}
                onFocus={e => e.target.style.borderColor = '#e91e8c'} onBlur={e => e.target.style.borderColor = '#e8e8e8'} />
              <ShieldCheck size={16} className="absolute left-4 top-1/2 -translate-y-1/2" color="#9e9e9e" />
            </div>
          </div>

          <div>
            <label style={{ fontSize: 13, fontWeight: 600, color: '#555', display: 'block', marginBottom: 6 }}>
              {t('forgot_password', 'new_password')}
            </label>
            <div className="relative">
              <input type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)}
                placeholder={t('forgot_password', 'placeholder_password')} className="w-full px-4 py-3.5 rounded-xl pr-12 outline-none transition-all"
                style={InputStyle} onFocus={e => e.target.style.borderColor = '#e91e8c'} onBlur={e => e.target.style.borderColor = '#e8e8e8'} />
              <button type="button" onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2" style={{ color: '#9e9e9e' }}>
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <p style={{ fontSize: 11, color: '#9e9e9e', marginTop: 4 }}>{t('forgot_password', 'password_hint')}</p>
          </div>

          <div>
            <label style={{ fontSize: 13, fontWeight: 600, color: '#555', display: 'block', marginBottom: 6 }}>
              {t('forgot_password', 'confirm_password')}
            </label>
            <input type={showPassword ? 'text' : 'password'} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
              placeholder={t('forgot_password', 'placeholder_confirm')} className="w-full px-4 py-3.5 rounded-xl outline-none transition-all"
              style={InputStyle} onFocus={e => e.target.style.borderColor = '#e91e8c'} onBlur={e => e.target.style.borderColor = '#e8e8e8'} />
          </div>

          {verifyError && (
            <div className="w-full px-4 py-3 rounded-xl text-sm"
              style={{ background: '#fff5f5', border: '1px solid #fecaca', color: '#dc2626', textAlign: isRTL ? 'right' : 'left' }}>
              {verifyError}
            </div>
          )}

          <button type="submit" disabled={verifying}
            className="w-full py-4 rounded-full text-white font-bold text-base mt-1"
            style={{ background: verifying ? '#f9a0c8' : 'linear-gradient(135deg, #e91e8c 0%, #f06292 100%)', boxShadow: '0 4px 15px rgba(233,30,140,0.3)' }}>
            {verifying ? t('forgot_password', 'verifying') : t('forgot_password', 'verify_btn')}
          </button>
        </form>

        {resent && (
          <div className="w-full flex items-center gap-2 mt-4 px-4 py-3 rounded-xl" style={{ background: '#e8f5e9' }}>
            <CheckCircle size={18} color="#2e7d32" />
            <span style={{ fontSize: 14, color: '#2e7d32', fontWeight: 600 }}>{t('forgot_password', 'resent')}</span>
          </div>
        )}
        {resendError && (
          <div className="w-full mt-4 px-4 py-3 rounded-xl text-sm"
            style={{ background: '#fff5f5', border: '1px solid #fecaca', color: '#dc2626', textAlign: isRTL ? 'right' : 'left' }}>
            {resendError}
          </div>
        )}

        <button onClick={handleResend} disabled={resending || cooldown > 0}
          className="w-full py-3.5 rounded-full font-bold text-sm mt-3 flex items-center justify-center gap-2"
          style={{
            background: '#fce4ec', color: '#e91e8c',
            cursor: (resending || cooldown > 0) ? 'not-allowed' : 'pointer',
            opacity: cooldown > 0 ? 0.6 : 1,
          }}>
          {resending ? (
            <><RefreshCw size={16} className="animate-spin" /> {t('forgot_password', 'resending')}</>
          ) : cooldown > 0 ? (
            t('forgot_password', 'resend_in').replace('{n}', String(cooldown))
          ) : (
            t('forgot_password', 'resend_btn')
          )}
        </button>

        <Link href="/login" className="w-full py-4 rounded-full text-white font-bold text-base block mt-3"
          style={{ background: 'linear-gradient(135deg, #e91e8c 0%, #f06292 100%)' }}>
          {t('forgot_password', 'back_login')}
        </Link>
      </div>
    )
  }

  return (
    <div className="min-h-dvh flex flex-col bg-white" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="flex items-center justify-center px-6 pt-12 pb-8"
        style={{ background: 'linear-gradient(160deg, #e91e8c 0%, #f06292 60%, #fce4ec 100%)' }}>
        <div className="text-center">
          <div className="w-16 h-16 rounded-2xl bg-white flex items-center justify-center mx-auto mb-3"
            style={{ boxShadow: '0 6px 20px rgba(233,30,140,0.25)' }}>
            <Scissors size={30} color="#e91e8c" strokeWidth={1.8} />
          </div>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: 'white' }}>{t('forgot_password', 'title')}</h1>
          <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: 14, marginTop: 2 }}>{t('forgot_password', 'subtitle')}</p>
        </div>
      </div>

      <div className="px-6 py-6 -mt-6 rounded-t-3xl bg-white flex-1">
        {sendError && (
          <div className="mb-4 px-4 py-3 rounded-xl text-sm"
            style={{ background: '#fff0f0', color: '#d32f2f', border: '1px solid #ffcdd2' }}>
            {sendError}
          </div>
        )}

        <form onSubmit={handleSendCode} className="flex flex-col gap-4">
          <div>
            <label style={{ fontSize: 13, fontWeight: 600, color: '#555', display: 'block', marginBottom: 6 }}>
              {t('forgot_password', 'email')}
            </label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)}
              placeholder={t('forgot_password', 'email_placeholder')} className="w-full px-4 py-3.5 rounded-xl outline-none transition-all"
              style={{ border: '1.5px solid #e8e8e8', background: '#fafafa', fontSize: 15 }}
              onFocus={e => e.target.style.borderColor = '#e91e8c'} onBlur={e => e.target.style.borderColor = '#e8e8e8'} />
          </div>

          <button type="submit" disabled={sending}
            className="w-full py-4 rounded-full text-white font-bold text-base mt-2 transition-all"
            style={{ background: sending ? '#f9a0c8' : 'linear-gradient(135deg, #e91e8c 0%, #f06292 100%)', boxShadow: '0 4px 15px rgba(233,30,140,0.3)' }}>
            {sending ? t('forgot_password', 'sending') : t('forgot_password', 'send_btn')}
          </button>
        </form>

        <div className="mt-5 text-center">
          <Link href="/login" style={{ color: '#e91e8c', fontWeight: 700, fontSize: 14 }}>
            {t('forgot_password', 'back_login')}
          </Link>
        </div>
      </div>
    </div>
  )
}
