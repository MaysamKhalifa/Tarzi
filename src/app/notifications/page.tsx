'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Bell, CheckCircle, XCircle, Truck, Package, CheckCheck } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import BottomNav from '@/components/layout/BottomNav'
import { createClient } from '@/lib/supabase/client'
import { useApp } from '@/lib/context/AppContext'
import { useLanguage } from '@/lib/context/LanguageContext'

interface NotificationRow {
  id: string
  order_id: string | null
  type: string
  title: string
  message: string
  is_read: boolean
  created_at: string
}

function iconForType(type: string) {
  if (type.includes('declined') || type.includes('cancelled')) return { Icon: XCircle, color: '#d32f2f', bg: '#fff0f0' }
  if (type.includes('delivered')) return { Icon: Truck, color: '#2e7d32', bg: '#e8f5e9' }
  if (type.includes('ready') || type.includes('accepted') || type.includes('confirmed')) return { Icon: CheckCircle, color: '#2e7d32', bg: '#e8f5e9' }
  if (type.includes('order')) return { Icon: Package, color: '#1565c0', bg: '#e3f2fd' }
  return { Icon: Bell, color: '#e91e8c', bg: '#fce4ec' }
}

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export default function NotificationsPage() {
  const { user, loading: authLoading } = useApp()
  const { t, isRTL } = useLanguage()
  const [notifications, setNotifications] = useState<NotificationRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (authLoading) return
    if (!user) { setLoading(false); return }

    const supabase = createClient()
    supabase
      .from('notifications')
      .select('id, order_id, type, title, message, is_read, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!error) setNotifications(data || [])
        setLoading(false)
      })
  }, [user?.id, authLoading])

  const unreadCount = notifications.filter(n => !n.is_read).length

  const markRead = async (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n))
    const supabase = createClient()
    await supabase.from('notifications').update({ is_read: true }).eq('id', id)
  }

  const markAllRead = async () => {
    const unreadIds = notifications.filter(n => !n.is_read).map(n => n.id)
    if (unreadIds.length === 0) return
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
    const supabase = createClient()
    await supabase.from('notifications').update({ is_read: true }).in('id', unreadIds)
  }

  return (
    <div className="min-h-dvh bg-white pb-24" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="px-5 pt-12 pb-5"
        style={{ background: 'linear-gradient(135deg, #e91e8c 0%, #f06292 100%)' }}>
        <PageHeader title={t('notifications_page', 'title')} transparent showBack />
        <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13, marginTop: 4 }}>
          {t('notifications_page', 'subtitle')}
        </p>
      </div>

      <div className="px-5 py-4">
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-10 h-10 rounded-full border-2 border-pink-200 border-t-pink-500 animate-spin" />
          </div>
        ) : !user ? (
          <div className="text-center py-16">
            <Bell size={48} color="#e8e8e8" className="mx-auto mb-4" />
            <p style={{ fontSize: 16, fontWeight: 700, color: '#1a1a1a', marginBottom: 8 }}>
              {t('notifications_page', 'sign_in_title')}
            </p>
            <Link href="/login"
              className="px-6 py-3 rounded-full text-white font-bold text-sm inline-block mt-2"
              style={{ background: 'linear-gradient(135deg, #e91e8c 0%, #f06292 100%)' }}>
              {t('notifications_page', 'log_in')}
            </Link>
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-20 h-20 rounded-full flex items-center justify-center mb-4"
              style={{ background: '#fce4ec' }}>
              <Bell size={36} color="#e91e8c" />
            </div>
            <p style={{ fontSize: 18, fontWeight: 700, color: '#1a1a1a', marginBottom: 8 }}>
              {t('notifications_page', 'empty')}
            </p>
            <p style={{ color: '#9e9e9e', fontSize: 14, maxWidth: 250 }}>
              {t('notifications_page', 'empty_sub')}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                className="self-end flex items-center gap-1.5 px-3 py-1.5 rounded-full"
                style={{ background: '#fce4ec', color: '#e91e8c', fontSize: 12, fontWeight: 600 }}>
                <CheckCheck size={14} /> {t('notifications_page', 'mark_all_read')}
              </button>
            )}
            {notifications.map(n => {
              const { Icon, color, bg } = iconForType(n.type)
              const body = (
                <div
                  className="flex items-start gap-3 p-4 rounded-2xl cursor-pointer"
                  style={{
                    background: n.is_read ? 'white' : '#fff9fb',
                    boxShadow: '0 2px 10px rgba(0,0,0,0.07)',
                    border: n.is_read ? 'none' : '1px solid #fce4ec',
                  }}>
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: bg }}>
                    <Icon size={20} color={color} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p style={{ fontSize: 14, fontWeight: 700, color: '#1a1a1a' }}>{n.title}</p>
                      {!n.is_read && <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: '#e91e8c' }} />}
                    </div>
                    <p style={{ fontSize: 13, color: '#666', marginTop: 2 }}>{n.message}</p>
                    <p style={{ fontSize: 11, color: '#bbb', marginTop: 4 }}>{timeAgo(n.created_at)}</p>
                  </div>
                </div>
              )
              const handleClick = () => !n.is_read && markRead(n.id)
              return n.order_id ? (
                <Link key={n.id} href="/orders" onClick={handleClick}>
                  {body}
                </Link>
              ) : (
                <div key={n.id} onClick={handleClick}>{body}</div>
              )
            })}
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  )
}
