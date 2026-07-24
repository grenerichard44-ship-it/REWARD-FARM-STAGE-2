import React, { useState } from 'react';
import { Campaign, Farm, Task, Profile, PayoutRequest, Submission } from '../types';
import { formatGemAmount } from '../utils/formatters';
import { BarChart3, TrendingUp, Users, Award, Download, Calendar } from 'lucide-react';

interface ReportsViewProps {
  campaigns: Campaign[];
  farms: Farm[];
  tasks: Task[];
  profiles: Profile[];
  submissions: Submission[];
  payoutRequests: PayoutRequest[];
}

export default function ReportsView({
  campaigns,
  farms,
  tasks,
  profiles,
  submissions,
  payoutRequests
}: ReportsViewProps) {
  const [dateRange, setDateRange] = useState('7d');

  const totalRewardsIssued = submissions
    .filter((s) => s.status === 'approved')
    .reduce((acc, s) => acc + (s.task_reward_cents || 500), 0);
  const totalPayoutsValue = payoutRequests.reduce((acc, p) => acc + (p.amount_cents || 0), 0);

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight flex items-center space-x-2">
            <BarChart3 className="text-emerald-700 dark:text-emerald-400 h-6 w-6" />
            <span>Reports & Analytics</span>
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            System performance metrics, user reward distribution, task completion analytics, and exportable reports.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-200"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="all">All Time</option>
          </select>
        </div>
      </div>

      {/* Primary Analytics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase">Total Members</span>
            <Users className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-gray-900 dark:text-gray-100 mt-2">{profiles.length}</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 inline-block">Active user accounts</span>
        </div>

        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase">Rewards Issued</span>
            <Award className="h-5 w-5 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-gray-900 dark:text-gray-100 mt-2">{formatGemAmount(totalRewardsIssued)}</p>
          <span className="text-[11px] text-gray-500 font-semibold mt-1 inline-block">Cumulative user balances</span>
        </div>

        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase">Payout Volume</span>
            <TrendingUp className="h-5 w-5 text-indigo-600" />
          </div>
          <p className="text-2xl font-black text-gray-900 dark:text-gray-100 mt-2">{formatGemAmount(totalPayoutsValue)}</p>
          <span className="text-[11px] text-gray-500 font-semibold mt-1 inline-block">{payoutRequests.length} payout requests</span>
        </div>

        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase">Submissions</span>
            <BarChart3 className="h-5 w-5 text-blue-600" />
          </div>
          <p className="text-2xl font-black text-gray-900 dark:text-gray-100 mt-2">{submissions.length}</p>
          <span className="text-[11px] text-gray-500 font-semibold mt-1 inline-block">Proof submissions</span>
        </div>
      </div>

      {/* Campaign & Task Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-5 shadow-xs space-y-4">
          <h3 className="font-extrabold text-sm text-gray-900 dark:text-gray-100">Top Performing Campaigns</h3>
          <div className="space-y-3">
            {campaigns.slice(0, 5).map((c) => (
              <div key={c.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900 rounded-xl text-xs">
                <div>
                  <span className="font-bold text-gray-900 dark:text-gray-100 block">{c.title}</span>
                  <span className="text-[10px] text-gray-400">{c.status}</span>
                </div>
                <span className="font-mono font-bold text-emerald-600">
                  {c.attached_task_ids?.length || 0} Tasks
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-5 shadow-xs space-y-4">
          <h3 className="font-extrabold text-sm text-gray-900 dark:text-gray-100">Farm Product Distribution</h3>
          <div className="space-y-3">
            {farms.slice(0, 5).map((f) => (
              <div key={f.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900 rounded-xl text-xs">
                <div>
                  <span className="font-bold text-gray-900 dark:text-gray-100 block">{f.title}</span>
                  <span className="text-[10px] text-gray-400">Price: {formatGemAmount(f.gem_price)}</span>
                </div>
                <span className="font-mono font-bold text-blue-600">
                  Limit: {f.supply_limit || 'Unlimited'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
