import React, { useState, useEffect } from 'react';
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
  ShieldAlert,
  User,
  CheckCircle2,
  Activity,
  Sparkles,
  Play,
  ArrowUpRight,
  Clock,
  Zap,
  BarChart3
} from 'lucide-react';
import { Campaign, Farm, Task, Submission, PayoutRequest, AiMessage } from '../types';
import { formatGemAmount, formatGemShort } from '../utils/formatters';

interface DashboardViewProps {
  campaigns: Campaign[];
  farms: Farm[];
  tasks: Task[];
  submissions: Submission[];
  payoutRequests: PayoutRequest[];
  flaggedMessages: AiMessage[];
  setActiveTab: (tab: string) => void;
  adminName: string;
  adminPhotoUrl?: string;
  onOpenAdminProfile?: () => void;
}

function DigitalClock() {
  const [time, setTime] = useState(new Date());
  const [is24Hour, setIs24Hour] = useState(false);
  const [timezone, setTimezone] = useState<string>('local');

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const getTimeString = () => {
    const options: Intl.DateTimeFormatOptions = {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: !is24Hour
    };

    if (timezone === 'UTC') options.timeZone = 'UTC';
    else if (timezone === 'EST') options.timeZone = 'America/New_York';
    else if (timezone === 'PST') options.timeZone = 'America/Los_Angeles';
    else if (timezone === 'GMT') options.timeZone = 'Europe/London';
    else if (timezone === 'JST') options.timeZone = 'Asia/Tokyo';

    return new Intl.DateTimeFormat('en-US', options).format(time);
  };

  const getDateString = () => {
    const options: Intl.DateTimeFormatOptions = {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    };

    if (timezone === 'UTC') options.timeZone = 'UTC';
    else if (timezone === 'EST') options.timeZone = 'America/New_York';
    else if (timezone === 'PST') options.timeZone = 'America/Los_Angeles';
    else if (timezone === 'GMT') options.timeZone = 'Europe/London';
    else if (timezone === 'JST') options.timeZone = 'Asia/Tokyo';

    return new Intl.DateTimeFormat('en-US', options).format(time);
  };

  return (
    <div className="bg-slate-950/80 backdrop-blur-md border border-emerald-500/30 p-2.5 px-3.5 rounded-xl flex flex-col items-end text-right font-mono text-white shadow-inner shrink-0">
      <div className="flex items-center space-x-2 text-[10px] text-emerald-400/90 font-sans mb-0.5">
        <Clock className="h-3 w-3 text-emerald-400 animate-pulse" />
        <select
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
          className="bg-transparent border-none text-[10px] text-emerald-300 font-bold cursor-pointer focus:outline-none p-0"
        >
          <option value="local" className="bg-slate-900 text-white">LOCAL</option>
          <option value="UTC" className="bg-slate-900 text-white">UTC</option>
          <option value="EST" className="bg-slate-900 text-white">EST (NY)</option>
          <option value="PST" className="bg-slate-900 text-white">PST (LA)</option>
          <option value="GMT" className="bg-slate-900 text-white">GMT (UK)</option>
          <option value="JST" className="bg-slate-900 text-white">JST (Tokyo)</option>
        </select>
        <span className="text-emerald-500/40">|</span>
        <button
          type="button"
          onClick={() => setIs24Hour(!is24Hour)}
          className="hover:text-white transition font-bold px-1 rounded bg-white/10 text-[9px]"
          title="Toggle 12H / 24H timeframe"
        >
          {is24Hour ? '24H' : '12H'}
        </button>
      </div>
      <div className="text-base sm:text-lg font-black tracking-widest text-emerald-300 drop-shadow-xs">
        {getTimeString()}
      </div>
      <div className="text-[10px] text-gray-300/80 font-sans font-medium mt-0.5">
        {getDateString()}
      </div>
    </div>
  );
}

export default function DashboardView({
  campaigns,
  farms,
  tasks,
  submissions,
  payoutRequests,
  flaggedMessages,
  setActiveTab,
  adminName,
  adminPhotoUrl,
  onOpenAdminProfile
}: DashboardViewProps) {
  // Compute counts
  const pendingManualSubmissions = submissions.filter(
    (s) => s.status === 'pending'
  );
  const openPayouts = payoutRequests.filter((p) => p.status === 'requested');
  const activeCampaigns = campaigns.filter((c) => c.status === 'published');
  const totalFarms = farms.length;

  const approvedSubmissions = submissions.filter((s) => s.status === 'approved');
  const totalApprovedGems = approvedSubmissions.reduce((acc, curr) => acc + (curr.task_reward_cents || 500), 0);
  const avgRewardRate = approvedSubmissions.length > 0
    ? Math.round(totalApprovedGems / approvedSubmissions.length)
    : 0;

  const tasksWithVideo = tasks.filter((t) => t.verification_config?.video_id || t.activities?.some((a) => a.video_id));

  return (
    <div className="space-y-5 p-1 font-sans text-gray-900 dark:text-gray-100" id="dashboard-view-root">
      {/* Welcome Top Banner - Modern Fintech & YouTube Ad Platform Aesthetics */}
      <div className="relative overflow-hidden bg-gradient-to-r from-emerald-900 via-emerald-800 to-slate-900 rounded-2xl p-3.5 sm:p-4 text-white shadow-md border border-emerald-700/30" id="welcome-banner">
        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 flex items-center gap-1 shrink-0">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Live System Operational
            </span>
            <h1 className="text-lg sm:text-xl font-black tracking-tight text-white flex items-center space-x-2">
              <span>Welcome, {(!adminName || adminName === 'TheKenny Chessney' || adminName.includes('Chessney')) ? 'Admin' : adminName}!</span>
            </h1>
          </div>

          <div className="flex items-center space-x-3 shrink-0">
            <DigitalClock />
            <button
              onClick={() => setActiveTab('campaigns')}
              className="px-3.5 py-2 bg-emerald-400 hover:bg-emerald-300 text-slate-950 rounded-xl text-xs font-black shadow-sm transition flex items-center space-x-1.5"
            >
              <span>Manage Campaigns</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Numerical Stats Grid - 2026 Fintech Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5" id="stats-grid">
        {/* Campaign Cities card */}
        <div
          onClick={() => setActiveTab('campaigns')}
          className="bg-white dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl p-4 shadow-xs hover:shadow-md hover:border-emerald-500/40 transition-all cursor-pointer flex flex-col justify-between group relative overflow-hidden"
          id="stat-card-campaigns"
        >
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <span className="text-[10px] text-gray-400 dark:text-gray-400 font-mono tracking-wider uppercase font-bold block">
                Campaign Cities
              </span>
              <p className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight">
                {campaigns.length}
              </p>
            </div>
            <div className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 p-2.5 rounded-xl group-hover:scale-105 transition-transform border border-emerald-100 dark:border-emerald-800/40">
              <MapPin className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-gray-700/60 flex items-center justify-between text-[11px]">
            <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 mr-1.5 animate-pulse" />
              {activeCampaigns.length} Active
            </span>
            <span className="text-gray-400 group-hover:text-emerald-600 transition-colors flex items-center font-bold">
              View <ArrowUpRight className="h-3 w-3 ml-0.5" />
            </span>
          </div>
        </div>

        {/* Farms Catalog card */}
        <div
          onClick={() => setActiveTab('farms')}
          className="bg-white dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl p-4 shadow-xs hover:shadow-md hover:border-amber-500/40 transition-all cursor-pointer flex flex-col justify-between group relative overflow-hidden"
          id="stat-card-farms"
        >
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <span className="text-[10px] text-gray-400 dark:text-gray-400 font-mono tracking-wider uppercase font-bold block">
                Farms Catalog
              </span>
              <p className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight">
                {totalFarms}
              </p>
            </div>
            <div className="bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 p-2.5 rounded-xl group-hover:scale-105 transition-transform border border-amber-100 dark:border-amber-800/40">
              <Sprout className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-gray-700/60 flex items-center justify-between text-[11px]">
            <span className="text-amber-600 dark:text-amber-400 font-bold truncate">
              Stocked items
            </span>
            <span className="text-gray-400 group-hover:text-amber-600 transition-colors flex items-center font-bold">
              View <ArrowUpRight className="h-3 w-3 ml-0.5" />
            </span>
          </div>
        </div>

        {/* Pending Submissions card */}
        <div
          onClick={() => setActiveTab('submissions')}
          className={`bg-white dark:bg-gray-800 border rounded-2xl p-4 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group relative overflow-hidden ${
            pendingManualSubmissions.length > 0
              ? 'border-rose-300/80 dark:border-rose-800/80'
              : 'border-gray-200/80 dark:border-gray-700/80'
          }`}
          id="stat-card-submissions"
        >
          {pendingManualSubmissions.length > 0 && (
            <div className="absolute top-0 left-0 w-1 h-full bg-rose-500" />
          )}
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <span className="text-[10px] text-gray-400 dark:text-gray-400 font-mono tracking-wider uppercase font-bold block">
                Pending Reviews
              </span>
              <p className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight">
                {pendingManualSubmissions.length}
              </p>
            </div>
            <div className={`p-2.5 rounded-xl group-hover:scale-105 transition-transform border ${
              pendingManualSubmissions.length > 0
                ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-100 dark:border-rose-800/40'
                : 'bg-gray-50 dark:bg-gray-700/50 text-gray-700 dark:text-gray-300 border-gray-100 dark:border-gray-700'
            }`}>
              <ClipboardCheck className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-gray-700/60 flex items-center justify-between text-[11px]">
            <span className={`font-bold ${pendingManualSubmissions.length > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
              {pendingManualSubmissions.length > 0 ? 'Requires attention' : 'All clear'}
            </span>
            <span className="text-gray-400 group-hover:text-rose-600 transition-colors flex items-center font-bold">
              View <ArrowUpRight className="h-3 w-3 ml-0.5" />
            </span>
          </div>
        </div>

        {/* Open Payouts card */}
        <div
          onClick={() => setActiveTab('payouts')}
          className={`bg-white dark:bg-gray-800 border rounded-2xl p-4 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group relative overflow-hidden ${
            openPayouts.length > 0
              ? 'border-indigo-300/80 dark:border-indigo-800/80'
              : 'border-gray-200/80 dark:border-gray-700/80'
          }`}
          id="stat-card-payouts"
        >
          {openPayouts.length > 0 && (
            <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500" />
          )}
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <span className="text-[10px] text-gray-400 dark:text-gray-400 font-mono tracking-wider uppercase font-bold block">
                Payout Requests
              </span>
              <p className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight">
                {openPayouts.length}
              </p>
            </div>
            <div className={`p-2.5 rounded-xl group-hover:scale-105 transition-transform border ${
              openPayouts.length > 0
                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-100 dark:border-indigo-800/40'
                : 'bg-gray-50 dark:bg-gray-700/50 text-gray-700 dark:text-gray-300 border-gray-100 dark:border-gray-700'
            }`}>
              <ReceiptText className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-gray-700/60 flex items-center justify-between text-[11px]">
            <span className={`font-bold ${openPayouts.length > 0 ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-500 dark:text-gray-400'}`}>
              {openPayouts.length > 0 ? 'Awaiting payout' : 'None open'}
            </span>
            <span className="text-gray-400 group-hover:text-indigo-600 transition-colors flex items-center font-bold">
              View <ArrowUpRight className="h-3 w-3 ml-0.5" />
            </span>
          </div>
        </div>
      </div>

      {/* Campaign Analytics & Distribution Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4" id="dashboard-bottom-grid">
        {/* Card 1: Campaign Performance & Outreach */}
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-5 shadow-xs space-y-4" id="campaign-performance-card">
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-700/80 pb-3" id="performance-header">
            <div className="flex items-center space-x-2 text-emerald-800 dark:text-emerald-400">
              <div className="p-1.5 bg-emerald-50 dark:bg-emerald-950/60 rounded-lg">
                <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <h3 className="font-bold text-gray-900 dark:text-gray-100 text-sm">Campaign Performance & Outreach</h3>
            </div>
            <button
              onClick={() => setActiveTab('campaigns')}
              className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center"
            >
              <span>View All</span>
              <ArrowRight className="h-3 w-3 ml-1" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3" id="performance-metrics">
            <div className="bg-emerald-50/60 dark:bg-emerald-950/30 p-3 rounded-xl border border-emerald-100/60 dark:border-emerald-800/30 space-y-1" id="metric-active-camps">
              <span className="text-[10px] text-emerald-800 dark:text-emerald-300 font-mono tracking-wider uppercase font-bold block">
                Active Cities
              </span>
              <span className="text-xl font-black text-emerald-950 dark:text-emerald-100 block">
                {activeCampaigns.length}
              </span>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium block">
                Schedules verified
              </span>
            </div>

            <div className="bg-emerald-50/60 dark:bg-emerald-950/30 p-3 rounded-xl border border-emerald-100/60 dark:border-emerald-800/30 space-y-1" id="metric-total-subs">
              <span className="text-[10px] text-emerald-800 dark:text-emerald-300 font-mono tracking-wider uppercase font-bold block">
                Total Submissions
              </span>
              <span className="text-xl font-black text-emerald-950 dark:text-emerald-100 block">
                {submissions.length}
              </span>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium block">
                Received overall
              </span>
            </div>

            <div className="bg-emerald-50/60 dark:bg-emerald-950/30 p-3 rounded-xl border border-emerald-100/60 dark:border-emerald-800/30 space-y-1" id="metric-approved-subs">
              <span className="text-[10px] text-emerald-800 dark:text-emerald-300 font-mono tracking-wider uppercase font-bold block">
                Approved Proofs
              </span>
              <span className="text-xl font-black text-emerald-950 dark:text-emerald-100 block">
                {approvedSubmissions.length}
              </span>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium block">
                Ledger verified
              </span>
            </div>

            <div className="bg-emerald-50/60 dark:bg-emerald-950/30 p-3 rounded-xl border border-emerald-100/60 dark:border-emerald-800/30 space-y-1" id="metric-pending-subs">
              <span className="text-[10px] text-emerald-800 dark:text-emerald-300 font-mono tracking-wider uppercase font-bold block">
                Awaiting Action
              </span>
              <span className="text-xl font-black text-emerald-950 dark:text-emerald-100 block">
                {pendingManualSubmissions.length}
              </span>
              <span className="text-[10px] text-rose-600 dark:text-rose-400 font-bold block">
                Requires review
              </span>
            </div>
          </div>

          {/* YouTube Video Campaign Integration Summary */}
          <div className="pt-2">
            <div className="p-3.5 bg-gray-50 dark:bg-gray-900/80 rounded-xl border border-gray-200/80 dark:border-gray-700/80 flex items-center justify-between text-xs">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 rounded-lg shrink-0">
                  <Video className="h-4 w-4" />
                </div>
                <div>
                  <span className="font-bold text-gray-900 dark:text-gray-100 block">YouTube Video Tasks</span>
                  <span className="text-gray-500 dark:text-gray-400 text-[11px]">{tasksWithVideo.length} tasks synced with active video links</span>
                </div>
              </div>
              <button
                onClick={() => setActiveTab('youtube')}
                className="px-2.5 py-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
              >
                Media Library
              </button>
            </div>
          </div>
        </div>

        {/* Card 2: Reward Distribution & Catalog */}
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-5 shadow-xs space-y-4" id="system-valuation-card">
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-700/80 pb-3" id="valuation-header">
            <div className="flex items-center space-x-2 text-indigo-800 dark:text-indigo-400">
              <div className="p-1.5 bg-indigo-50 dark:bg-indigo-950/60 rounded-lg">
                <Coins className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              </div>
              <h3 className="font-bold text-gray-900 dark:text-gray-100 text-sm">Reward Distribution & Catalog</h3>
            </div>
            <button
              onClick={() => setActiveTab('farms')}
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center"
            >
              <span>Manage Catalog</span>
              <ArrowRight className="h-3 w-3 ml-1" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3" id="valuation-metrics">
            <div className="bg-indigo-50/50 dark:bg-indigo-950/30 p-3 rounded-xl border border-indigo-100/50 dark:border-indigo-800/30 space-y-1" id="metric-farm-products">
              <span className="text-[10px] text-indigo-800 dark:text-indigo-300 font-mono tracking-wider uppercase font-bold block">
                Farm Products
              </span>
              <span className="text-xl font-black text-indigo-950 dark:text-indigo-100 block">
                {totalFarms}
              </span>
              <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium block">
                Catalog items
              </span>
            </div>

            <div className="bg-indigo-50/50 dark:bg-indigo-950/30 p-3 rounded-xl border border-indigo-100/50 dark:border-indigo-800/30 space-y-1" id="metric-total-tasks">
              <span className="text-[10px] text-indigo-800 dark:text-indigo-300 font-mono tracking-wider uppercase font-bold block">
                Available Tasks
              </span>
              <span className="text-xl font-black text-indigo-950 dark:text-indigo-100 block">
                {tasks.length}
              </span>
              <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium block">
                Active items
              </span>
            </div>

            <div className="bg-indigo-50/50 dark:bg-indigo-950/30 p-3 rounded-xl border border-indigo-100/50 dark:border-indigo-800/30 space-y-1" id="metric-distributed-gems">
              <span className="text-[10px] text-indigo-800 dark:text-indigo-300 font-mono tracking-wider uppercase font-bold block">
                Total Issued Rewards
              </span>
              <span className="text-base font-black text-emerald-700 dark:text-emerald-400 block truncate font-mono">
                {formatGemShort(totalApprovedGems)}
              </span>
              <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium block">
                Approved payouts
              </span>
            </div>

            <div className="bg-indigo-50/50 dark:bg-indigo-950/30 p-3 rounded-xl border border-indigo-100/50 dark:border-indigo-800/30 space-y-1" id="metric-average-reward">
              <span className="text-[10px] text-indigo-800 dark:text-indigo-300 font-mono tracking-wider uppercase font-bold block">
                Avg Reward Rate
              </span>
              <span className="text-base font-black text-indigo-950 dark:text-indigo-100 block truncate font-mono">
                {formatGemShort(avgRewardRate)}
              </span>
              <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium block">
                Per approved task
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

