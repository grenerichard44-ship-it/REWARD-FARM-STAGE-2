import React from 'react';
import { motion } from 'motion/react';
import {
  MapPin,
  Sprout,
  Video,
  ClipboardCheck,
  ReceiptText,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  Coins,
  ShieldAlert
} from 'lucide-react';
import { Campaign, Farm, Task, Submission, PayoutRequest, AiMessage } from '../types';

interface DashboardViewProps {
  campaigns: Campaign[];
  farms: Farm[];
  tasks: Task[];
  submissions: Submission[];
  payoutRequests: PayoutRequest[];
  flaggedMessages: AiMessage[];
  setActiveTab: (tab: string) => void;
  adminName: string;
}

export default function DashboardView({
  campaigns,
  farms,
  tasks,
  submissions,
  payoutRequests,
  flaggedMessages,
  setActiveTab,
  adminName
}: DashboardViewProps) {
  // Compute counts
  const pendingManualSubmissions = submissions.filter(
    (s) => s.status === 'pending'
  );
  const openPayouts = payoutRequests.filter((p) => p.status === 'requested');
  const activeCampaigns = campaigns.filter((c) => c.status === 'published');
  const totalFarms = farms.length;

  return (
    <div className="space-y-8 p-1 font-sans" id="dashboard-view-root">
      {/* Welcome Top Banner */}
      <div className="bg-gradient-to-r from-emerald-900 to-emerald-950 rounded-2xl p-6 text-white shadow-lg flex flex-col md:flex-row justify-between items-start md:items-center space-y-4 md:space-y-0" id="welcome-banner">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Welcome, {adminName}!</h1>
          <p className="text-emerald-300 text-sm mt-1 font-normal">Here is the Reward Farm administrator overview.</p>
        </div>
      </div>

      {/* Numerical Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5" id="stats-grid">
        {/* Campaign Cities card */}
        <div
          onClick={() => setActiveTab('campaigns')}
          className="bg-white border border-gray-100 rounded-2xl p-5 hover:shadow-md transition cursor-pointer flex items-center justify-between group"
          id="stat-card-campaigns"
        >
          <div className="space-y-1">
            <span className="text-xs text-gray-400 font-mono tracking-wider uppercase">Campaign Cities</span>
            <p className="text-2xl font-bold text-gray-900">{campaigns.length}</p>
            <span className="text-xs text-emerald-600 font-medium flex items-center">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 mr-1.5" />
              {activeCampaigns.length} Active
            </span>
          </div>
          <div className="bg-emerald-50 text-emerald-800 p-3.5 rounded-xl group-hover:bg-emerald-100 transition">
            <MapPin className="h-6 w-6" />
          </div>
        </div>

        {/* Farms Catalog card */}
        <div
          onClick={() => setActiveTab('farms')}
          className="bg-white border border-gray-100 rounded-2xl p-5 hover:shadow-md transition cursor-pointer flex items-center justify-between group"
          id="stat-card-farms"
        >
          <div className="space-y-1">
            <span className="text-xs text-gray-400 font-mono tracking-wider uppercase">Farms Catalog</span>
            <p className="text-2xl font-bold text-gray-900">{totalFarms}</p>
            <span className="text-xs text-amber-600 font-medium">
              Stocked farm products
            </span>
          </div>
          <div className="bg-amber-50 text-amber-800 p-3.5 rounded-xl group-hover:bg-amber-100 transition">
            <Sprout className="h-6 w-6" />
          </div>
        </div>

        {/* Pending Submissions card */}
        <div
          onClick={() => setActiveTab('submissions')}
          className="bg-white border border-gray-100 rounded-2xl p-5 hover:shadow-md transition cursor-pointer flex items-center justify-between group relative overflow-hidden"
          id="stat-card-submissions"
        >
          {pendingManualSubmissions.length > 0 && (
            <div className="absolute top-0 left-0 w-1.5 h-full bg-rose-500" />
          )}
          <div className="space-y-1">
            <span className="text-xs text-gray-400 font-mono tracking-wider uppercase">Pending Reviews</span>
            <p className="text-2xl font-bold text-gray-900">{pendingManualSubmissions.length}</p>
            <span className={`text-xs font-semibold ${pendingManualSubmissions.length > 0 ? 'text-rose-600' : 'text-gray-500'}`}>
              {pendingManualSubmissions.length > 0 ? 'Requires attention' : 'All clear'}
            </span>
          </div>
          <div className={`p-3.5 rounded-xl transition ${pendingManualSubmissions.length > 0 ? 'bg-rose-50 text-rose-800 group-hover:bg-rose-100' : 'bg-gray-50 text-gray-800'}`}>
            <ClipboardCheck className="h-6 w-6" />
          </div>
        </div>

        {/* Open Payouts card */}
        <div
          onClick={() => setActiveTab('payouts')}
          className="bg-white border border-gray-100 rounded-2xl p-5 hover:shadow-md transition cursor-pointer flex items-center justify-between group relative overflow-hidden"
          id="stat-card-payouts"
        >
          {openPayouts.length > 0 && (
            <div className="absolute top-0 left-0 w-1.5 h-full bg-indigo-500" />
          )}
          <div className="space-y-1">
            <span className="text-xs text-gray-400 font-mono tracking-wider uppercase">Payout Requests</span>
            <p className="text-2xl font-bold text-gray-900">{openPayouts.length}</p>
            <span className={`text-xs font-semibold ${openPayouts.length > 0 ? 'text-indigo-600' : 'text-gray-500'}`}>
              {openPayouts.length > 0 ? 'Awaiting payout' : 'None open'}
            </span>
          </div>
          <div className={`p-3.5 rounded-xl transition ${openPayouts.length > 0 ? 'bg-indigo-50 text-indigo-800 group-hover:bg-indigo-100' : 'bg-gray-50 text-gray-800'}`}>
            <ReceiptText className="h-6 w-6" />
          </div>
        </div>
      </div>

      {/* Campaign Analytics Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="dashboard-bottom-grid">
        {/* Card 1: Campaign Performance & Outreach */}
        <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-6" id="campaign-performance-card">
          <div className="space-y-2">
            <div className="flex items-center space-x-2 text-emerald-800" id="performance-header">
              <TrendingUp className="h-5 w-5" />
              <h3 className="font-bold text-gray-900 text-lg">Campaign Performance & Outreach</h3>
            </div>
            <p className="text-xs text-gray-500">
              Overview of active campaign cities, community submissions, and interactive task outcomes.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4" id="performance-metrics">
            <div className="bg-emerald-50/50 p-4 rounded-2xl border border-emerald-100/50" id="metric-active-camps">
              <span className="text-[10px] text-emerald-800 font-mono tracking-wider uppercase block">Active Cities</span>
              <span className="text-2xl font-black text-emerald-950 block mt-1">{activeCampaigns.length}</span>
              <span className="text-[10px] text-emerald-600 block mt-1">Schedules verified</span>
            </div>

            <div className="bg-emerald-50/50 p-4 rounded-2xl border border-emerald-100/50" id="metric-total-subs">
              <span className="text-[10px] text-emerald-800 font-mono tracking-wider uppercase block">Total Submissions</span>
              <span className="text-2xl font-black text-emerald-950 block mt-1">{submissions.length}</span>
              <span className="text-[10px] text-emerald-600 block mt-1">Received overall</span>
            </div>

            <div className="bg-emerald-50/50 p-4 rounded-2xl border border-emerald-100/50" id="metric-approved-subs">
              <span className="text-[10px] text-emerald-800 font-mono tracking-wider uppercase block">Approved Proofs</span>
              <span className="text-2xl font-black text-emerald-950 block mt-1">
                {submissions.filter(s => s.status === 'approved').length}
              </span>
              <span className="text-[10px] text-emerald-600 block mt-1">Ledger verified</span>
            </div>

            <div className="bg-emerald-50/50 p-4 rounded-2xl border border-emerald-100/50" id="metric-pending-subs">
              <span className="text-[10px] text-emerald-800 font-mono tracking-wider uppercase block">Awaiting Action</span>
              <span className="text-2xl font-black text-emerald-950 block mt-1">
                {pendingManualSubmissions.length}
              </span>
              <span className="text-[10px] text-rose-600 block mt-1 font-semibold">Requires review</span>
            </div>
          </div>
        </div>

        {/* Card 2: Reward Distribution & Catalog */}
        <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-6" id="system-valuation-card">
          <div className="space-y-2">
            <div className="flex items-center space-x-2 text-indigo-800" id="valuation-header">
              <Coins className="h-5 w-5" />
              <h3 className="font-bold text-gray-900 text-lg">Reward Distribution & Catalog</h3>
            </div>
            <p className="text-xs text-gray-500">
              Overview of cataloged farm products, active tasks, and issued rewards.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4" id="valuation-metrics">
            <div className="bg-indigo-50/40 p-4 rounded-2xl border border-indigo-100/40" id="metric-farm-products">
              <span className="text-[10px] text-indigo-800 font-mono tracking-wider uppercase block">Farm Products</span>
              <span className="text-2xl font-black text-indigo-950 block mt-1">{totalFarms}</span>
              <span className="text-[10px] text-indigo-600 block mt-1">Catalog items</span>
            </div>

            <div className="bg-indigo-50/40 p-4 rounded-2xl border border-indigo-100/40" id="metric-total-tasks">
              <span className="text-[10px] text-indigo-800 font-mono tracking-wider uppercase block">Available Tasks</span>
              <span className="text-2xl font-black text-indigo-950 block mt-1">{tasks.length}</span>
              <span className="text-[10px] text-indigo-600 block mt-1">Active items</span>
            </div>

            <div className="bg-indigo-50/40 p-4 rounded-2xl border border-indigo-100/40" id="metric-distributed-gems">
              <span className="text-[10px] text-indigo-800 font-mono tracking-wider uppercase block font-bold">Total Issued Rewards</span>
              <span className="text-xl font-black text-emerald-800 block mt-1 truncate">
                {(submissions.filter(s => s.status === 'approved').reduce((acc, curr) => acc + (curr.task_reward_cents || 500), 0) / 100).toFixed(2)} GEM
              </span>
              <span className="text-[10px] text-indigo-600 block mt-1">Approved payouts</span>
            </div>

            <div className="bg-indigo-50/40 p-4 rounded-2xl border border-indigo-100/40" id="metric-average-reward">
              <span className="text-[10px] text-indigo-800 font-mono tracking-wider uppercase block">Avg Reward Rate</span>
              <span className="text-xl font-black text-indigo-950 block mt-1">
                {submissions.filter(s => s.status === 'approved').length > 0
                  ? (submissions.filter(s => s.status === 'approved').reduce((acc, curr) => acc + (curr.task_reward_cents || 500), 0) / (100 * submissions.filter(s => s.status === 'approved').length)).toFixed(2)
                  : '0.00'}{' '}
                GEM
              </span>
              <span className="text-[10px] text-indigo-600 block mt-1">Per approved task</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
