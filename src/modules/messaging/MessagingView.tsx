import { useEffect, useState, type FormEvent } from 'react';
import { Download, MessageSquare, Paperclip, Plus, Send } from 'lucide-react';
import { copy } from '../../i18n/translations';
import { apiRequest, downloadProtectedMessageAttachment } from '../../lib/api';
import { EmptyState } from '../../components/common/MetricCard';
import type { CaseMessage, Conversation, Language, User } from '../../types';

interface Props {
  user: User;
  lang: Language;
  conversations: Conversation[];
  onRefresh: () => void;
}

export function MessagingView({ user, lang, conversations, onRefresh }: Props) {
  const t = copy[lang];
  const bn = lang === 'bn';

  const [selectedId, setSelectedId] = useState<number | null>(conversations[0]?.id ?? null);
  const [messages, setMessages] = useState<CaseMessage[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // New conversation fields
  const [recipientEmail, setRecipientEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [openingBody, setOpeningBody] = useState('');

  // Reply fields
  const [replyText, setReplyText] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);

  const activeId = selectedId ?? conversations[0]?.id ?? null;

  const loadThread = async (convId: number) => {
    try {
      const res = await apiRequest<{ messages: CaseMessage[] }>(`/api/conversations/${convId}/messages`);
      setMessages(res.messages);
    } catch {
      setMessages([]);
    }
  };

  useEffect(() => {
    if (activeId) {
      void loadThread(activeId);
    }
  }, [activeId]);

  const handleStartConversation = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiRequest<{ conversation: Conversation }>('/api/conversations', {
        method: 'POST',
        body: JSON.stringify({
          recipient_email: recipientEmail,
          subject,
          body: openingBody,
        }),
      });
      setShowNew(false);
      setRecipientEmail('');
      setSubject('');
      setOpeningBody('');
      setSelectedId(res.conversation.id);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start conversation.');
    }
  };

  const handleSendReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeId || (!replyText.trim() && !attachment)) return;
    setError(null);
    const fd = new FormData();
    fd.append('body', replyText);
    if (attachment) {
      fd.append('attachment', attachment);
    }
    try {
      await apiRequest(`/api/conversations/${activeId}/messages`, {
        method: 'POST',
        body: fd,
      });
      setReplyText('');
      setAttachment(null);
      await loadThread(activeId);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    }
  };

  const activeConv = conversations.find((c) => c.id === activeId) || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t.workspace.messages}</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {bn
              ? 'ভাড়াটিয়া, বাড়িওয়ালা ও মধ্যস্থতাকারীদের মধ্যে সুরক্ষিত কথোপকথন এবং সংযুক্ত নথি বিনিময়।'
              : 'Direct tenant-landlord threads, dispute discussions, and mediator correspondence with protected attachments.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew(!showNew)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{bn ? 'নতুন বার্তা' : 'New Conversation'}</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
      )}

      {showNew && (
        <form
          onSubmit={handleStartConversation}
          className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-3"
        >
          <div className="text-sm font-bold text-slate-900">
            {bn ? 'সরাসরি কথোপকথন শুরু করুন' : 'Start Direct Conversation'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="email"
              required
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder={bn ? 'প্রাপকের নিবন্ধিত ইমেইল' : 'Recipient registered email'}
              className="border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
            />
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={bn ? 'বিষয়' : 'Subject'}
              className="border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <textarea
            required
            rows={2}
            value={openingBody}
            onChange={(e) => setOpeningBody(e.target.value)}
            placeholder={bn ? 'আপনার বার্তা লিখুন...' : 'Write your message...'}
            className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="px-4 py-2 rounded-lg border border-[#E5E2DC] text-xs font-semibold text-slate-700 cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white text-xs font-semibold cursor-pointer"
            >
              {bn ? 'বার্তা পাঠান' : 'Send Message'}
            </button>
          </div>
        </form>
      )}

      {conversations.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="w-8 h-8" />}
          message={bn ? 'এখনো কোনো কথোপকথন নেই।' : 'No conversations started yet.'}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-2">
            {conversations.map((c) => {
              const selected = activeId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-white border-[#0F4C3A] ring-1 ring-[#0F4C3A]'
                      : 'bg-white border-[#E5E2DC] hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-slate-900 truncate">{c.subject}</span>
                    {Number(c.unread_count) > 0 && (
                      <span className="font-mono-tabular text-[11px] font-bold text-[#0F4C3A]">
                        {c.unread_count} new
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {c.participant_one_name} ↔ {c.participant_two_name}
                  </div>
                  {c.last_message && (
                    <p className="text-xs text-slate-600 truncate mt-1">{c.last_message}</p>
                  )}
                </button>
              );
            })}
          </div>

          {activeConv && (
            <div className="lg:col-span-8 bg-white border border-[#E5E2DC] rounded-xl flex flex-col">
              <div className="p-5 border-b border-[#E5E2DC]">
                <h3 className="text-base font-bold text-slate-900">{activeConv.subject}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeConv.participant_one_name} ({activeConv.participant_one_role}) ·{' '}
                  {activeConv.participant_two_name} ({activeConv.participant_two_role})
                  {activeConv.mediator_name ? ` · Mediator: ${activeConv.mediator_name}` : ''}
                </p>
              </div>

              <div className="p-5 space-y-3 max-h-[420px] overflow-y-auto">
                {messages.map((m) => {
                  const mine = m.sender_id === user.id;
                  return (
                    <div
                      key={m.id}
                      className={`p-3.5 rounded-xl border text-xs ${
                        mine ? 'bg-[#FAF9F6] border-[#0F4C3A]/30' : 'bg-white border-[#E5E2DC]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                        <span className="font-semibold text-slate-800">
                          {m.sender_name} ({m.sender_role})
                        </span>
                        <span className="font-mono-tabular">{m.created_at.slice(0, 16).replace('T', ' ')}</span>
                      </div>
                      <p className="text-slate-800 leading-relaxed whitespace-pre-line">{m.body}</p>
                      {m.attachment_original_name && (
                        <button
                          type="button"
                          onClick={() =>
                            void downloadProtectedMessageAttachment(
                              m.id,
                              m.attachment_original_name || 'attachment'
                            )
                          }
                          className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#E5E2DC] bg-white hover:border-[#0F4C3A] text-[11px] font-semibold text-slate-800 cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          <span>{m.attachment_original_name}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleSendReply} className="p-4 border-t border-[#E5E2DC] space-y-2">
                <div className="flex flex-wrap gap-2">
                  <input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={bn ? 'বার্তা লিখুন...' : 'Type your message...'}
                    className="flex-1 min-w-[200px] border border-[#E5E2DC] rounded-lg px-3 py-2 text-xs"
                  />
                  <label className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#E5E2DC] hover:border-[#0F4C3A] text-xs font-medium text-slate-700 cursor-pointer">
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>{attachment ? attachment.name.slice(0, 14) : bn ? 'সংযুক্তি' : 'Attach'}</span>
                    <input
                      type="file"
                      accept=".pdf,image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => setAttachment(e.target.files?.[0] || null)}
                    />
                  </label>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C3A] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{bn ? 'পাঠান' : 'Send'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
