import React, { useState, useEffect } from 'react';
import { collection, getDocs, doc, getDoc, query, where, setDoc, onSnapshot } from 'firebase/firestore';
import { db, auth, googleProvider, signInWithPopup, signOut } from './firebase';
import { onAuthStateChanged, GoogleAuthProvider } from 'firebase/auth';
import { isDatabaseEmpty, seedDummyData } from './utils/seeder';
import { getInitials } from './utils/formatters';
import { Menu, Sun, Moon } from 'lucide-react';

// Import Views
import LandingPage from './components/LandingPage';
import Sidebar from './components/Sidebar';
import DashboardView from './components/DashboardView';
import CampaignsView from './components/CampaignsView';
import GlobalCampaignsView from './components/GlobalCampaignsView';
import FarmsView from './components/FarmsView';
import TasksView from './components/TasksView';
import YouTubeLibraryView from './components/YouTubeLibraryView';
import SubmissionsView from './components/SubmissionsView';
import PayoutRequestsView from './components/PayoutRequestsView';
import UsersView from './components/UsersView';
import DataManagerView from './components/DataManagerView';
import ReportsView from './components/ReportsView';
import SettingsView from './components/SettingsView';
import AiGuideModerationView from './components/AiGuideModerationView';
import AuditLogView from './components/AuditLogView';
import AdminProfileModal from './components/AdminProfileModal';
import GeminiAdminDrawer from './components/GeminiAdminDrawer';

// Types
import { Campaign, Farm, Task, Submission, Profile, LedgerEntry, PayoutRequest, AiConversation, AiMessage, AuditLog } from './types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export default function App() {
  const [adminUser, setAdminUser] = useState<{ role: 'super_admin' | 'admin'; email: string; name: string; photoUrl?: string } | null>(null);
  const [showAdminProfileModal, setShowAdminProfileModal] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Theme State
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('rf_theme');
      if (saved) return saved === 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      if (isDarkMode) {
        document.documentElement.classList.add('dark');
        localStorage.setItem('rf_theme', 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        localStorage.setItem('rf_theme', 'light');
      }
    } catch (e) {
      console.error('Theme sync error:', e);
    }
  }, [isDarkMode]);

  const toggleTheme = () => setIsDarkMode(prev => !prev);

  // Authentication State Model
  const [authState, setAuthState] = useState<
    | 'checking_session'
    | 'signed_out'
    | 'signing_in'
    | 'checking_admin_access'
    | 'authorized'
    | 'unauthorized'
    | 'error'
  >('checking_session');
  const [authError, setAuthError] = useState<string | null>(null);

  // Bounded Timeout safeguards
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (authState === 'checking_session') {
      timer = setTimeout(() => {
        setAuthError('Session restoration check timed out. Please try signing in.');
        setAuthState('error');
      }, 10000); // 10s
    } else if (authState === 'checking_admin_access') {
      timer = setTimeout(() => {
        setAuthError('Admin access validation timed out. Please check your network and try again.');
        setAuthState('error');
      }, 10000); // 10s
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [authState]);

  // Database States
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
  const [payoutRequests, setPayoutRequests] = useState<PayoutRequest[]>([]);
  const [aiConversations, setAiConversations] = useState<AiConversation[]>([]);
  const [aiMessages, setAiMessages] = useState<AiMessage[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Simple state to force reload
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const handleRefresh = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  // Listen for Firebase Auth State Changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user && user.email) {
        setAuthState('checking_admin_access');
        setAuthError(null);
        try {
          const adminRef = collection(db, 'admin_users');
          let adminSnap;
          try {
            adminSnap = await getDocs(query(adminRef, where('email', '==', user.email)));
          } catch (err) {
            handleFirestoreError(err, OperationType.GET, 'admin_users');
            return;
          }
          
          if (!adminSnap.empty) {
            const adminDoc = adminSnap.docs[0].data();
            const rawName = adminDoc.display_name || user.displayName || adminDoc.email?.split('@')[0] || 'Admin';
            const cleanName = (rawName === 'TheKenny Chessney' || rawName.includes('Chessney')) ? 'Admin' : rawName;
            setAdminUser({
              role: adminDoc.role as 'super_admin' | 'admin',
              email: user.email,
              name: cleanName,
              photoUrl: adminDoc.photo_url || user.photoURL || undefined
            });
            setAuthState('authorized');
          } else if (user.email === 'chessneythekenny@gmail.com') {
            const ref = doc(db, 'admin_users', user.uid);
            const adminData = {
              id: user.uid,
              user_id: user.uid,
              role: 'super_admin' as const,
              invited_by: null,
              disabled_at: null,
              last_login_at: new Date().toISOString(),
              created_at: new Date().toISOString(),
              email: user.email,
              display_name: 'Admin',
              photo_url: user.photoURL || ''
            };
            try {
              await setDoc(ref, adminData, { merge: true });
            } catch (err) {
              handleFirestoreError(err, OperationType.WRITE, `admin_users/${user.uid}`);
              return;
            }
            setAdminUser({
              role: 'super_admin',
              email: user.email,
              name: 'Admin',
              photoUrl: user.photoURL || undefined
            });
            setAuthState('authorized');
          } else {
            setAdminUser(null);
            setAuthState('unauthorized');
          }
        } catch (e: any) {
          console.error('Error during admin validation:', e);
          setAuthError(e.message || 'Error validating admin credentials');
          setAuthState('error');
        }
      } else {
        setAdminUser(null);
        setAuthState('signed_out');
      }
    });

    return () => unsubscribe();
  }, []);

  // Google Authenticated Sign-In
  const handleLogin = async () => {
    if (authState === 'signing_in') return; // Disable duplicate clicks
    setAuthState('signing_in');
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (e: any) {
      console.error('Error signing in with Google:', e);
      if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') {
        setAuthState('signed_out');
        alert('Sign-in cancelled. Please click "Sign in with Google" to try again.');
      } else {
        setAuthError(e.message || 'Failed to authenticate with Google.');
        setAuthState('error');
      }
    }
  };

  const handleLogout = async () => {
    setLoading(true);
    try {
      await signOut(auth);
      setAdminUser(null);
      setAuthState('signed_out');
      setActiveTab('dashboard');
    } catch (e: any) {
      console.error('Error logging out:', e);
      setAuthError(e.message || 'Error logging out');
      setAuthState('error');
    } finally {
      setLoading(false);
    }
  };

  const handleSeedData = async () => {
    const isLocalhost = window.location.hostname === 'localhost' || 
                        window.location.hostname === '127.0.0.1' || 
                        window.location.hostname.includes('gitpod') ||
                        window.location.hostname.includes('webcontainer');

    if (!isLocalhost) {
      alert('Database seeding is strictly restricted to local development environments (localhost).');
      return;
    }

    const confirmation = window.prompt('WARNING: This will overwrite or reset bootstrap administrator credentials. Type "CONFIRM SEED" to proceed:');
    if (confirmation !== 'CONFIRM SEED') {
      alert('Seeding cancelled.');
      return;
    }

    setSeeding(true);
    try {
      await seedDummyData();
      handleRefresh();
      alert('Sample database admin users seeded successfully!');
    } catch (e: any) {
      console.error('Error seeding data:', e);
      alert('Error during seeding: ' + e.message);
    } finally {
      setSeeding(false);
    }
  };

  // Real-time Firestore subscriptions for automatic live data updates
  useEffect(() => {
    if (!adminUser) return;

    const unsubscribers: (() => void)[] = [];

    // Check if database is empty first (localhost auto-seed safeguard)
    isDatabaseEmpty().then(empty => {
      if (empty) {
        const isLocalhost = window.location.hostname === 'localhost' || 
                            window.location.hostname === '127.0.0.1' || 
                            window.location.hostname.includes('gitpod') ||
                            window.location.hostname.includes('webcontainer');
        if (isLocalhost) {
          seedDummyData().catch(err => console.warn('Auto-seed error:', err));
        }
      }
    }).catch(err => console.warn('Database emptiness check error:', err));

    unsubscribers.push(onSnapshot(collection(db, 'campaigns'), (snap) => {
      setCampaigns(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Campaign)));
    }, (err) => handleFirestoreError(err, OperationType.GET, 'campaigns')));

    unsubscribers.push(onSnapshot(collection(db, 'farms'), (snap) => {
      setFarms(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Farm)));
    }, (err) => handleFirestoreError(err, OperationType.GET, 'farms')));

    unsubscribers.push(onSnapshot(collection(db, 'tasks'), (snap) => {
      setTasks(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Task)));
    }, (err) => handleFirestoreError(err, OperationType.GET, 'tasks')));

    unsubscribers.push(onSnapshot(collection(db, 'submissions'), (snap) => {
      setSubmissions(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Submission)));
    }, (err) => handleFirestoreError(err, OperationType.GET, 'submissions')));

    unsubscribers.push(onSnapshot(collection(db, 'profiles'), (snap) => {
      setProfiles(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Profile)));
    }, (err) => handleFirestoreError(err, OperationType.GET, 'profiles')));

    unsubscribers.push(onSnapshot(collection(db, 'ledger_entries'), (snap) => {
      setLedgerEntries(snap.docs.map((d) => ({ id: d.id, ...d.data() } as LedgerEntry)));
    }, (err) => handleFirestoreError(err, OperationType.GET, 'ledger_entries')));

    unsubscribers.push(onSnapshot(collection(db, 'payout_requests'), (snap) => {
      setPayoutRequests(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PayoutRequest)));
    }, (err) => handleFirestoreError(err, OperationType.GET, 'payout_requests')));

    unsubscribers.push(onSnapshot(collection(db, 'ai_conversations'), (snap) => {
      setAiConversations(snap.docs.map((d) => ({ id: d.id, ...d.data() } as AiConversation)));
    }, (err) => handleFirestoreError(err, OperationType.GET, 'ai_conversations')));

    unsubscribers.push(onSnapshot(collection(db, 'ai_messages'), (snap) => {
      setAiMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() } as AiMessage)));
    }, (err) => handleFirestoreError(err, OperationType.GET, 'ai_messages')));

    if (adminUser.role === 'super_admin') {
      unsubscribers.push(onSnapshot(collection(db, 'audit_log'), (snap) => {
        setAuditLogs(snap.docs.map((d) => ({ id: d.id, ...d.data() } as AuditLog)));
      }, (err) => handleFirestoreError(err, OperationType.GET, 'audit_log')));
    }

    return () => {
      unsubscribers.forEach((unsub) => unsub());
    };
  }, [adminUser]);

  // Render core views dynamically
  const renderActiveView = () => {
    if (!adminUser) return null;

    switch (activeTab) {
      case 'dashboard':
      case 'overview':
        return (
          <DashboardView
            campaigns={campaigns}
            farms={farms}
            tasks={tasks}
            submissions={submissions}
            payoutRequests={payoutRequests}
            flaggedMessages={aiMessages.filter((m) => m.flagged)}
            setActiveTab={setActiveTab}
            adminName={adminUser.name}
            adminPhotoUrl={adminUser.photoUrl}
            onOpenAdminProfile={() => setShowAdminProfileModal(true)}
          />
        );
      case 'campaigns':
      case 'cities':
        return (
          <CampaignsView
            campaigns={campaigns}
            farms={farms}
            tasks={tasks}
            onRefresh={handleRefresh}
            adminId={adminUser.role === 'super_admin' ? 'admin_1' : 'admin_2'}
            adminEmail={adminUser.email}
          />
        );
      case 'global_campaigns':
        return (
          <GlobalCampaignsView
            campaigns={campaigns}
            farms={farms}
            tasks={tasks}
            onRefresh={handleRefresh}
            adminId={adminUser.role === 'super_admin' ? 'admin_1' : 'admin_2'}
            adminEmail={adminUser.email}
          />
        );
      case 'farms':
        return (
          <FarmsView
            farms={farms}
            campaigns={campaigns}
            tasks={tasks}
            onRefresh={handleRefresh}
            adminId={adminUser.role === 'super_admin' ? 'admin_1' : 'admin_2'}
            adminEmail={adminUser.email}
          />
        );
      case 'tasks':
        return (
          <TasksView
            tasks={tasks}
            farms={farms}
            campaigns={campaigns}
            onRefresh={handleRefresh}
            adminId={adminUser.role === 'super_admin' ? 'admin_1' : 'admin_2'}
            adminEmail={adminUser.email}
          />
        );
      case 'youtube':
        return (
          <YouTubeLibraryView
            campaigns={campaigns}
            farms={farms}
            onRefreshCampaignsAndFarms={handleRefresh}
            adminId={adminUser.role === 'super_admin' ? 'admin_1' : 'admin_2'}
            adminEmail={adminUser.email}
          />
        );
      case 'submissions':
      case 'reviews':
        return (
          <SubmissionsView
            submissions={submissions}
            tasks={tasks}
            profiles={profiles}
            onRefresh={handleRefresh}
            adminId={adminUser.role === 'super_admin' ? 'admin_1' : 'admin_2'}
            adminEmail={adminUser.email}
          />
        );
      case 'payouts':
        return (
          <PayoutRequestsView
            payoutRequests={payoutRequests}
            onRefresh={handleRefresh}
            adminId={adminUser.role === 'super_admin' ? 'admin_1' : 'admin_2'}
            adminEmail={adminUser.email}
          />
        );
      case 'users':
        return (
          <UsersView
            profiles={profiles}
            ledgerEntries={ledgerEntries}
            onRefresh={handleRefresh}
            adminId={adminUser.role === 'super_admin' ? 'admin_1' : 'admin_2'}
            adminEmail={adminUser.email}
            adminRole={adminUser.role}
          />
        );
      case 'data_manager':
      case 'datamanager':
        if (adminUser.role !== 'super_admin') {
          setActiveTab('dashboard');
          return null;
        }
        return (
          <DataManagerView
            campaigns={campaigns}
            farms={farms}
            tasks={tasks}
            profiles={profiles}
            submissions={submissions}
            payoutRequests={payoutRequests}
            auditLogs={auditLogs}
            onRefresh={handleRefresh}
            adminEmail={adminUser.email}
          />
        );
      case 'reports':
        return (
          <ReportsView
            campaigns={campaigns}
            farms={farms}
            tasks={tasks}
            profiles={profiles}
            submissions={submissions}
            payoutRequests={payoutRequests}
          />
        );
      case 'settings':
        return (
          <SettingsView
            adminEmail={adminUser.email}
            adminRole={adminUser.role}
          />
        );
      case 'aiguide':
        return (
          <AiGuideModerationView
            conversations={aiConversations}
            messages={aiMessages}
            profiles={profiles}
            onRefresh={handleRefresh}
            adminId={adminUser.role === 'super_admin' ? 'admin_1' : 'admin_2'}
            adminEmail={adminUser.email}
          />
        );
      case 'audit':
        if (adminUser.role !== 'super_admin') {
          setActiveTab('dashboard');
          return null;
        }
        return <AuditLogView auditLogs={auditLogs} />;
      default:
        return <div className="p-8 text-center text-sm text-gray-500">View not found</div>;
    }
  };

  // Unauthenticated Split Landing Page
  if (authState !== 'authorized' || !adminUser) {
    return (
      <LandingPage
        authState={authState}
        authError={authError}
        onLogin={handleLogin}
        onLogout={handleLogout}
        onRetry={() => {
          setAuthState('signed_out');
          setAuthError(null);
        }}
      />
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-gray-50 dark:bg-gray-950 font-sans transition-colors" id="admin-shell">
      {/* Sidebar Navigation */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        adminRole={adminUser.role}
        adminEmail={adminUser.email}
        adminName={adminUser.name}
        adminPhotoUrl={adminUser.photoUrl}
        onLogout={handleLogout}
        onTriggerSeeder={handleSeedData}
        seeding={seeding}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onOpenAdminProfile={() => setShowAdminProfileModal(true)}
      />

      {/* Main Content Pane */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden" id="main-content-pane">
        {/* Top Header Controls bar */}
        <header className="bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800 px-4 md:px-8 py-4 flex items-center justify-between flex-shrink-0 transition-colors" id="header-bar">
          <div className="flex items-center space-x-3" id="header-left">
            {/* Hamburger button for mobile drawer */}
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="p-2 -ml-2 rounded-xl text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 md:hidden transition-colors"
              id="sidebar-hamburger-btn"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Breadcrumbs matching Picture 8 description */}
            <div className="flex items-center space-x-2 text-xs text-gray-400 dark:text-gray-400 font-medium" id="breadcrumbs">
              <span className="hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer transition-colors" onClick={() => { setActiveTab('dashboard'); setIsSidebarOpen(false); }}>Reward Farm</span>
              <span>/</span>
              <span className="text-gray-950 dark:text-gray-100 font-semibold capitalize">{activeTab.replace('payouts', 'payout requests')}</span>
            </div>
          </div>

          {/* Right Header Actions: Theme Toggle Button + Admin Profile Avatar (Initials Only) */}
          <div className="flex items-center space-x-3" id="header-right">
            <button
              onClick={toggleTheme}
              className="flex items-center space-x-2 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 text-xs font-semibold transition-all shadow-sm cursor-pointer"
              id="theme-toggle-btn"
              aria-label="Toggle dark and light theme"
              title={`Switch to ${isDarkMode ? 'Light' : 'Dark'} Mode`}
            >
              {isDarkMode ? (
                <>
                  <Sun className="h-4 w-4 text-amber-400 fill-amber-400/20" />
                  <span className="hidden sm:inline font-medium text-amber-300">Light Mode</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-indigo-600" />
                  <span className="hidden sm:inline font-medium text-gray-700">Dark Mode</span>
                </>
              )}
            </button>

            {/* Admin Profile Avatar (Initials Only - Click to Edit) */}
            <button
              onClick={() => setShowAdminProfileModal(true)}
              className="w-8 h-8 rounded-full border-2 border-emerald-500 bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center font-extrabold text-xs transition-all hover:scale-105 cursor-pointer shadow-xs shrink-0"
              title="Click to edit admin profile"
              aria-label="Edit admin profile"
            >
              <span>{getInitials(adminUser.name)}</span>
            </button>
          </div>
        </header>

        {/* Dynamic inner View canvas */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8 bg-gray-50/50 dark:bg-gray-900/60 transition-colors" id="view-workspace">
          {renderActiveView()}
        </main>
      </div>

      {/* Admin Profile Modal */}
      <AdminProfileModal
        isOpen={showAdminProfileModal}
        onClose={() => setShowAdminProfileModal(false)}
        adminEmail={adminUser.email}
        adminName={adminUser.name}
        adminRole={adminUser.role}
        onProfileUpdated={(updatedName, updatedPhoto) => {
          setAdminUser((prev) => prev ? { ...prev, name: updatedName, photoUrl: updatedPhoto } : null);
        }}
      />

      {/* Gemini AI Admin Assistant Drawer */}
      <GeminiAdminDrawer
        activeTab={activeTab}
        campaigns={campaigns}
        farms={farms}
        tasks={tasks}
        adminEmail={adminUser.email}
        onRefresh={handleRefresh}
      />
    </div>
  );
}
