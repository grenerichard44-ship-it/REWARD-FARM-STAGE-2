import React from 'react';
import {
  LayoutDashboard,
  MapPin,
  Layers,
  Sprout,
  Video,
  ClipboardCheck,
  ReceiptText,
  Users,
  MessageSquareCode,
  ShieldCheck,
  LogOut,
  Database,
  BarChart3,
  Settings as SettingsIcon,
  X,
  Youtube,
  Edit2
} from 'lucide-react';
import { getInitials } from '../utils/formatters';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  adminRole: 'super_admin' | 'admin';
  adminEmail: string;
  adminName: string;
  adminPhotoUrl?: string;
  onLogout: () => void;
  onTriggerSeeder: () => void;
  seeding: boolean;
  isOpen: boolean;
  onClose: () => void;
  onOpenAdminProfile?: () => void;
}

export default function Sidebar({
  activeTab,
  setActiveTab,
  adminRole,
  adminEmail,
  adminName,
  adminPhotoUrl,
  onLogout,
  onTriggerSeeder,
  seeding,
  isOpen,
  onClose,
  onOpenAdminProfile
}: SidebarProps) {
  const menuItems = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard, roles: ['admin', 'super_admin'] },
    { id: 'campaigns', label: 'Campaign Cities', icon: MapPin, roles: ['admin', 'super_admin'] },
    { id: 'global_campaigns', label: 'Campaigns', icon: Layers, roles: ['admin', 'super_admin'] },
    { id: 'farms', label: 'Farms', icon: Sprout, roles: ['admin', 'super_admin'] },
    { id: 'tasks', label: 'Tasks', icon: Video, roles: ['admin', 'super_admin'] },
    { id: 'youtube', label: 'Videos', icon: Youtube, roles: ['admin', 'super_admin'] },
    { id: 'submissions', label: 'Reviews', icon: ClipboardCheck, roles: ['admin', 'super_admin'] },
    { id: 'payouts', label: 'Payouts', icon: ReceiptText, roles: ['admin', 'super_admin'] },
    { id: 'users', label: 'Users', icon: Users, roles: ['admin', 'super_admin'] },
    { id: 'data_manager', label: 'Data Manager', icon: Database, roles: ['super_admin'] },
    { id: 'reports', label: 'Reports', icon: BarChart3, roles: ['admin', 'super_admin'] },
    { id: 'settings', label: 'Settings', icon: SettingsIcon, roles: ['admin', 'super_admin'] },
    { id: 'aiguide', label: 'AI Assistant', icon: MessageSquareCode, roles: ['admin', 'super_admin'] },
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

        {/* Admin Quick Profile Area (Clickable to Edit Account) */}
        <button
          type="button"
          onClick={() => {
            if (onOpenAdminProfile) onOpenAdminProfile();
            onClose();
          }}
          className="w-full px-5 py-3.5 border-b border-emerald-900/40 bg-emerald-950/40 hover:bg-emerald-900/40 transition flex items-center space-x-3 text-left cursor-pointer group"
          id="sidebar-profile"
          title="Click to Edit Admin Account"
        >
          <div className="h-10 w-10 rounded-full bg-emerald-800 border-2 border-emerald-600/80 group-hover:border-emerald-400 flex items-center justify-center font-bold text-white shadow-inner shrink-0 transition overflow-hidden" id="profile-avatar">
            {adminPhotoUrl ? (
              <img src={adminPhotoUrl} alt={adminName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <span>{getInitials(adminName)}</span>
            )}
          </div>
          <div className="flex-1 min-w-0" id="profile-meta">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-white truncate group-hover:text-emerald-300 transition" id="profile-name">
                {adminName}
              </p>
              <Edit2 className="h-3.5 w-3.5 text-emerald-400 opacity-0 group-hover:opacity-100 transition shrink-0 ml-1" />
            </div>
            <div className="flex items-center space-x-1.5 mt-0.5" id="profile-role-badge">
              <span className={`inline-block px-2 py-0.5 text-[9px] font-mono font-extrabold rounded-full ${
                adminRole === 'super_admin' ? 'bg-indigo-900/80 text-indigo-300 border border-indigo-700/40' : 'bg-emerald-900 text-emerald-300 border border-emerald-800'
              }`}>
                {adminRole === 'super_admin' ? 'SUPER_ADMIN' : 'STAFF_ADMIN'}
              </span>
            </div>
          </div>
        </button>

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
