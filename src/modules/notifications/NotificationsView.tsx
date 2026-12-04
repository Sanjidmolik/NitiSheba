import { useState } from 'react';
import { Bell, CheckCheck, Send } from 'lucide-react';
import { copy } from '../../i18n/translations';
import { apiRequest } from '../../lib/api';
import { EmptyState } from '../../components/common/MetricCard';
import type { Language, NotificationItem, User } from '../../types';

interface Props {
  user: User;
  lang: Language;
  notifications: NotificationItem[];
  onRefresh: () => void;
  onNavigateTab: (tab: string) => void;
}

export function NotificationsView({ user, lang, notifications, onRefresh, onNavigateTab }: Props) {
  const t = copy[lang];
  const bn = lang === 'bn';
  const [filterUnread, setFilterUnread] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const visible = filterUnread ? notifications.filter((n) => n.is_read === 0) : notifications;

  const markOneRead = async (id: number, linkTab?: string) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
    onRefresh();
    if (linkTab && ['overview', 'properties', 'agreements', 'payments', 'disputes', 'mediation', 'messages'].includes(linkTab)) {
      onNavigateTab(linkTab);
    }
  };

  const markAllRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
    onRefresh();
  };

  const sendRentReminders = async () => {
    const res = await apiRequest<{ remindersSent: number }>('/api/notifications/rent-reminders', {
      method: 'POST',
    });
    setNotice(
      bn
        ? `${res.remindersSent} জন ভাড়াটিয়ার কাছে বকেয়া ভাড়ার স্মারক পাঠানো হয়েছে।`
        : `Sent ${res.remindersSent} rent due reminder(s) for unpaid active leases this month.`
    );
    onRefresh();
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t.workspace.notifications}</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {bn
              ? 'ভাড়া স্মারক, চুক্তি সম্মতি, মামলার আপডেট এবং মধ্যস্থতা সংক্রান্ত বিজ্ঞপ্তি।'
              : 'Rent due reminders, agreement updates, dispute alerts, and mediation notices.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(user.role === 'landlord' || user.role === 'admin') && (
            <button
              type="button"
              onClick={() => void sendRentReminders()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F4C3A] text-white text-xs font-semibold cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{bn ? 'ভাড়া স্মারক পাঠান' : 'Send Rent Due Reminders'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void markAllRead()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E2DC] bg-white hover:border-[#0F4C3A] text-xs font-semibold text-slate-800 cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>{bn ? 'সব পঠিত চিহ্নিত' : 'Mark All Read'}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setFilterUnread(false)}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            !filterUnread ? 'bg-[#0F4C3A] text-white' : 'bg-white border border-[#E5E2DC] text-slate-700'
          }`}
        >
          {bn ? 'সকল বিজ্ঞপ্তি' : 'All'} ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => setFilterUnread(true)}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            filterUnread ? 'bg-[#0F4C3A] text-white' : 'bg-white border border-[#E5E2DC] text-slate-700'
          }`}
        >
          {bn ? 'অপঠিত' : 'Unread'} ({notifications.filter((n) => n.is_read === 0).length})
        </button>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-8 h-8" />}
          message={bn ? 'কোনো বিজ্ঞপ্তি নেই।' : 'You are all caught up — no notifications to display.'}
        />
      ) : (
        <div className="space-y-2.5">
          {visible.map((n) => (
            <div
              key={n.id}
              className={`p-4 rounded-xl border flex flex-wrap items-start justify-between gap-3 ${
                n.is_read === 0 ? 'bg-white border-[#0F4C3A]' : 'bg-[#FAF9F6] border-[#E5E2DC]'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-slate-900">
                    {bn ? n.title_bn : n.title_en}
                  </span>
                  {n.is_read === 0 && (
                    <span className="text-[11px] font-semibold text-[#0F4C3A]">
                      {bn ? 'নতুন' : 'Unread'}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600">{bn ? n.body_bn : n.body_en}</p>
                <div className="text-[11px] font-mono-tabular text-slate-400">
                  {n.created_at.slice(0, 16).replace('T', ' ')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void markOneRead(n.id, n.link_tab)}
                className="px-3 py-1.5 rounded-lg border border-[#E5E2DC] bg-white hover:border-[#0F4C3A] text-xs font-semibold text-slate-800 cursor-pointer"
              >
                {bn ? 'দেখুন' : 'Open'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
