import { useCallback, useEffect, useState } from 'react';
import { PublicLayout, type PublicPageId } from './layouts/PublicLayout';
import { WorkspaceLayout, type WorkspaceTab } from './layouts/WorkspaceLayout';
import { apiRequest, setAuthToken } from './lib/api';
import { AdminGovernanceView } from './modules/admin-dashboard/AdminGovernanceView';
import { AuthModal } from './modules/authentication/AuthModal';
import { DisputesView } from './modules/disputes/DisputesView';
import { LandlordOverview } from './modules/landlord-dashboard/LandlordOverview';
import { RightsKnowledgeBase } from './modules/legal-resources/RightsKnowledgeBase';
import { MediationView } from './modules/mediation/MediationView';
import { MediatorOverview } from './modules/mediator-dashboard/MediatorOverview';
import { MessagingView } from './modules/messaging/MessagingView';
import { NotificationsView } from './modules/notifications/NotificationsView';
import { PropertiesView } from './modules/properties/PropertiesView';
import { RentalRequestsView } from './modules/rental-requests/RentalRequestsView';
import { PaymentsView } from './modules/rent-management/PaymentsView';
import { AgreementsView } from './modules/rental-agreements/AgreementsView';
import { TenantOverview } from './modules/tenant-dashboard/TenantOverview';
import { ProfileSettingsView } from './modules/user-profiles/ProfileSettingsView';
import { AboutPage } from './pages/about/AboutPage';
import { ContactPage } from './pages/contact/ContactPage';
import { HomePage } from './pages/home/HomePage';
import { LegalAwarenessPage } from './pages/legal-awareness/LegalAwarenessPage';
import type {
  Agreement,
  Conversation,
  Dispute,
  Language,
  LegalArticle,
  MediationSession,
  NotificationItem,
  OutstandingRent,
  Payment,
  Property,
  User,
} from './types';

export default function App() {
  const [lang, setLang] = useState<Language>('en');
  const [user, setUser] = useState<User | null>(null);
  const [viewMode, setViewMode] = useState<'public' | 'workspace'>('public');
  const [publicPage, setPublicPage] = useState<PublicPageId>('home');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [articles, setArticles] = useState<LegalArticle[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [outstanding, setOutstanding] = useState<OutstandingRent[]>([]);
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [sessions, setSessions] = useState<MediationSession[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [selectedDisputeId, setSelectedDisputeId] = useState<number | null>(null);

  const loadArticles = useCallback(async () => {
    try {
      const res = await apiRequest<{ articles: LegalArticle[] }>('/api/legal-articles');
      setArticles(res.articles);
    } catch {
      // ignore initial error
    }
  }, []);

  const loadWorkspaceData = useCallback(async (activeUser: User) => {
    try {
      const requests: Promise<unknown>[] = [
        apiRequest<{ agreements: Agreement[] }>('/api/agreements').then((r) => setAgreements(r.agreements)),
        apiRequest<{ disputes: Dispute[] }>('/api/disputes').then((r) => setDisputes(r.disputes)),
        apiRequest<{ sessions: MediationSession[] }>('/api/mediation/sessions').then((r) =>
          setSessions(r.sessions)
        ),
        apiRequest<{ conversations: Conversation[] }>('/api/conversations').then((r) =>
          setConversations(r.conversations)
        ),
        apiRequest<{ notifications: NotificationItem[] }>('/api/notifications').then((r) =>
          setNotifications(r.notifications)
        ),
      ];

      if (activeUser.role !== 'mediator') {
        requests.push(
          apiRequest<{ properties: Property[] }>('/api/properties').then((r) =>
            setProperties(r.properties)
          ),
          apiRequest<{ payments: Payment[]; outstanding: OutstandingRent[] }>('/api/payments').then((r) => {
            setPayments(r.payments);
            setOutstanding(r.outstanding || []);
          })
        );
      } else {
        setProperties([]);
        setPayments([]);
        setOutstanding([]);
      }

      await Promise.all(requests);
    } catch {
      // individual views handle localized errors
    }
  }, []);

  useEffect(() => {
    void loadArticles();
  }, [loadArticles]);

  const handleAuthenticated = (authedUser: User) => {
    setUser(authedUser);
    setLang(authedUser.preferred_language || 'en');
    setAuthModalOpen(false);
    setViewMode('workspace');
    setActiveTab(authedUser.role === 'admin' ? 'admin' : 'overview');
    void loadWorkspaceData(authedUser);
  };

  const handleSignOut = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // clear local memory regardless
    }
    setAuthToken(null);
    setUser(null);
    setViewMode('public');
    setPublicPage('home');
    setProperties([]);
    setAgreements([]);
    setPayments([]);
    setOutstanding([]);
    setDisputes([]);
    setSessions([]);
    setConversations([]);
    setNotifications([]);
  };

  const refreshAll = useCallback(() => {
    void loadArticles();
    if (user) {
      void loadWorkspaceData(user);
    }
  }, [loadArticles, loadWorkspaceData, user]);

  const unreadNotifications = notifications.filter((n) => n.is_read === 0).length;
  const unreadMessages = conversations.reduce((s, c) => s + Number(c.unread_count || 0), 0);

  if (viewMode === 'workspace' && user) {
    return (
      <WorkspaceLayout
        user={user}
        lang={lang}
        activeTab={activeTab}
        unreadNotifications={unreadNotifications}
        unreadMessages={unreadMessages}
        onSelectTab={setActiveTab}
        onToggleLanguage={setLang}
        onGoPublicHome={() => {
          setViewMode('public');
          setPublicPage('home');
        }}
        onSignOut={() => void handleSignOut()}
      >
        {activeTab === 'overview' && user.role === 'tenant' && (
          <TenantOverview
            user={user}
            lang={lang}
            agreements={agreements}
            payments={payments}
            outstanding={outstanding}
            disputes={disputes}
            onNavigateTab={(tab) => setActiveTab(tab as WorkspaceTab)}
          />
        )}

        {activeTab === 'overview' && user.role === 'landlord' && (
          <LandlordOverview
            user={user}
            lang={lang}
            properties={properties}
            agreements={agreements}
            payments={payments}
            outstanding={outstanding}
            disputes={disputes}
            onNavigateTab={(tab) => setActiveTab(tab as WorkspaceTab)}
            onRefresh={refreshAll}
          />
        )}

        {activeTab === 'overview' && user.role === 'mediator' && (
          <MediatorOverview
            user={user}
            lang={lang}
            disputes={disputes}
            sessions={sessions}
            onNavigateTab={(tab) => setActiveTab(tab as WorkspaceTab)}
            onOpenDispute={(id) => {
              setSelectedDisputeId(id);
              setActiveTab('disputes');
            }}
          />
        )}

        {activeTab === 'overview' && user.role === 'admin' && (
          <AdminGovernanceView lang={lang} articles={articles} onRefreshAll={refreshAll} />
        )}

        {activeTab === 'rights' && <RightsKnowledgeBase articles={articles} lang={lang} compact />}

        {activeTab === 'properties' && (
          <PropertiesView user={user} lang={lang} properties={properties} onRefresh={refreshAll} />
        )}

        {activeTab === 'rental-requests' && (
          <RentalRequestsView user={user} lang={lang} onRefresh={refreshAll} onOpenAgreements={() => setActiveTab('agreements')} />
        )}

        {activeTab === 'agreements' && (
          <AgreementsView
            user={user}
            lang={lang}
            properties={properties}
            agreements={agreements}
            onRefresh={refreshAll}
          />
        )}

        {activeTab === 'payments' && (
          <PaymentsView
            user={user}
            lang={lang}
            agreements={agreements}
            payments={payments}
            outstanding={outstanding}
            onRefresh={refreshAll}
          />
        )}

        {activeTab === 'disputes' && (
          <DisputesView
            user={user}
            lang={lang}
            agreements={agreements}
            disputes={disputes}
            selectedDisputeId={selectedDisputeId}
            onSelectDispute={setSelectedDisputeId}
            onRefresh={refreshAll}
          />
        )}

        {activeTab === 'mediation' && (
          <MediationView
            user={user}
            lang={lang}
            disputes={disputes}
            sessions={sessions}
            onRefresh={refreshAll}
          />
        )}

        {activeTab === 'messages' && (
          <MessagingView
            user={user}
            lang={lang}
            conversations={conversations}
            onRefresh={refreshAll}
          />
        )}

        {activeTab === 'notifications' && (
          <NotificationsView
            user={user}
            lang={lang}
            notifications={notifications}
            onRefresh={refreshAll}
            onNavigateTab={(tab) => setActiveTab(tab as WorkspaceTab)}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileSettingsView
            user={user}
            lang={lang}
            onUserUpdated={(updated) => {
              setUser(updated);
              setLang(updated.preferred_language || 'en');
            }}
          />
        )}

        {activeTab === 'admin' && user.role === 'admin' && (
          <AdminGovernanceView lang={lang} articles={articles} onRefreshAll={refreshAll} />
        )}
      </WorkspaceLayout>
    );
  }

  return (
    <>
      <PublicLayout
        lang={lang}
        activePage={publicPage}
        isAuthenticated={Boolean(user)}
        onNavigate={setPublicPage}
        onOpenPortal={() => {
          if (user) {
            setViewMode('workspace');
          } else {
            setAuthModalOpen(true);
          }
        }}
      >
        {publicPage === 'home' && (
          <HomePage
            lang={lang}
            articles={articles}
            onToggleLanguage={setLang}
            onOpenPortal={() => {
              if (user) setViewMode('workspace');
              else setAuthModalOpen(true);
            }}
            onNavigate={setPublicPage}
          />
        )}
        {publicPage === 'about' && (
          <AboutPage
            lang={lang}
            onOpenPortal={() => {
              if (user) setViewMode('workspace');
              else setAuthModalOpen(true);
            }}
          />
        )}
        {publicPage === 'legal-awareness' && <LegalAwarenessPage lang={lang} articles={articles} />}
        {publicPage === 'contact' && <ContactPage lang={lang} />}
      </PublicLayout>

      <AuthModal
        open={authModalOpen}
        lang={lang}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </>
  );
}
