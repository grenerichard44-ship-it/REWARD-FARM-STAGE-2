import React from 'react';
import {
  LayoutDashboard,
  MapPin,
  Sprout,
  Video,
  ClipboardCheck,
  ReceiptText,
  Users,
  MessageSquareCode,
  ShieldCheck,
  LogOut,
  Database,
  X,
  Youtube
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  adminRole: 'super_admin' | 'admin';
  adminEmail: string;
  adminName: string;
  onLogout: () => void;
  onTriggerSeeder: () => void;
  seeding: boolean;
  isOpen: boolean;
  onClose: () => void;
}

export default function Sidebar({
  activeTab,
  setActiveTab,
  adminRole,
  adminEmail,
  adminName,
  onLogout,
  onTriggerSeeder,
  seeding,
  isOpen,
  onClose
}: SidebarProps) {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'super_admin'] },
    { id: 'campaigns', label: 'Campaign Cities', icon: MapPin, roles: ['admin', 'super_admin'] },
    { id: 'farms', label: 'Farms Catalog', icon: Sprout, roles: ['admin', 'super_admin'] },
    { id: 'tasks', label: 'Tasks Library', icon: Video, roles: ['admin', 'super_admin'] },
    { id: 'youtube', label: 'YouTube Library', icon: Youtube, roles: ['admin', 'super_admin'] },
    { id: 'submissions', label: 'Submissions', icon: ClipboardCheck, roles: ['admin', 'super_admin'] },
    { id: 'payouts', label: 'Payout Requests', icon: ReceiptText, roles: ['admin', 'super_admin'] },
    { id: 'users', label: 'Users & Tallies', icon: Users, roles: ['admin', 'super_admin'] },
    { id: 'aiguide', label: 'Support Chats', icon: MessageSquareCode, roles: ['admin', 'super_admin'] },
    { id: 'audit', label: 'Audit Log', icon: ShieldCheck, roles: ['super_admin'] }
  ];

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden transition-opacity duration-300" 
          onClick={onClose} 
          id="sidebar-backdrop"
        />
      )}
      <div 
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-emerald-950 text-emerald-100 flex flex-col h-screen shadow-2xl border-r border-emerald-900/60 font-sans transform transition-transform duration-300 ease-in-out md:relative md:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`} 
        id="app-sidebar"
      >
        {/* Sidebar Header Brand Area */}
        <div className="p-6 border-b border-emerald-900/50 bg-emerald-950 flex items-center justify-between" id="sidebar-brand">
          <div className="flex items-center space-x-3" id="brand-title">
            <div className="bg-emerald-800 p-2 rounded-xl text-white shadow-md shadow-emerald-950/50" id="brand-logo-container">
              <span className="text-xl">🌾</span>
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight leading-none" id="brand-name">REWARD FARM</h2>
              <span className="text-[10px] text-emerald-400 font-mono tracking-widest uppercase">Admin Terminal</span>
            </div>
          </div>
          {/* Close button for mobile screen */}
          <button
            onClick={onClose}
            className="md:hidden p-1.5 rounded-lg hover:bg-emerald-900 text-emerald-300 hover:text-white transition-colors"
            id="close-sidebar-btn"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Admin Quick Profile Area */}
        <div className="px-6 py-4 border-b border-emerald-900/40 bg-emerald-950/40 flex items-center space-x-3" id="sidebar-profile">
          <div className="h-10 w-10 rounded-full bg-emerald-800 border-2 border-emerald-700/60 flex items-center justify-center font-bold text-white shadow-inner" id="profile-avatar">
            {adminName.charAt(0)}
          </div>
          <div className="flex-1 min-w-0" id="profile-meta">
            <p className="text-sm font-semibold text-white truncate" id="profile-name">{adminName}</p>
            <div className="flex items-center space-x-1.5 mt-0.5" id="profile-role-badge">
              <span className={`inline-block px-2 py-0.5 text-[9px] font-mono font-extrabold rounded-full ${
                adminRole === 'super_admin' ? 'bg-indigo-900/80 text-indigo-300 border border-indigo-700/40' : 'bg-emerald-900 text-emerald-300 border border-emerald-800'
              }`}>
                {adminRole === 'super_admin' ? 'SUPER_ADMIN' : 'STAFF_ADMIN'}
              </span>
            </div>
          </div>
        </div>

        {/* Main Menu Items */}
        <div className="flex-1 overflow-y-auto px-4 py-6 space-y-1.5" id="sidebar-menu">
          {menuItems.map((item) => {
            if (!item.roles.includes(adminRole)) return null;
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  onClose();
                }}
                className={`w-full flex items-center space-x-3.5 px-4 py-3 rounded-xl text-left text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-emerald-800 text-white shadow-md shadow-emerald-950/30 font-bold border-l-4 border-emerald-400'
                    : 'text-emerald-300 hover:bg-emerald-900/60 hover:text-white'
                }`}
                id={`sidebar-item-${item.id}`}
              >
                <Icon className={`h-5 w-5 ${isActive ? 'text-white' : 'text-emerald-400'}`} />
                <span className="flex-1">{item.label}</span>
                {isActive && (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                )}
              </button>
            );
          })}
        </div>

      {/* Seed Real Data Actions (Visible only in local development) */}
      {(typeof window !== 'undefined' && (
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1' ||
        window.location.hostname.includes('gitpod') ||
        window.location.hostname.includes('webcontainer')
      )) && (
        <div className="p-4 border-t border-emerald-900/40 bg-emerald-950/50 space-y-2" id="sidebar-seeder-container">
          <button
            onClick={onTriggerSeeder}
            disabled={seeding}
            className="w-full flex items-center justify-center space-x-2 p-2.5 rounded-xl border border-dashed border-emerald-700 hover:border-emerald-500 bg-emerald-900/20 hover:bg-emerald-900/40 transition text-xs text-emerald-300 hover:text-white"
            id="seed-database-btn"
          >
            <Database className="h-3.5 w-3.5 text-emerald-400" />
            <span>{seeding ? 'Seeding Firestore...' : 'Reset & Seed Sample Data'}</span>
          </button>
        </div>
      )}

      {/* Logout Action */}
      <div className="p-4 border-t border-emerald-900/50 bg-emerald-950 flex justify-end items-center" id="sidebar-footer">
        <button
          onClick={onLogout}
          className="flex items-center space-x-2 text-xs font-semibold text-emerald-400 hover:text-red-400 transition"
          id="sidebar-logout-btn"
        >
          <LogOut className="h-4 w-4" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  </>
);
}
