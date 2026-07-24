import React, { useState } from 'react';
import { db } from '../firebase';
import { collection, doc, updateDoc, deleteDoc, addDoc } from 'firebase/firestore';
import { Campaign, Farm, Task, Profile, PayoutRequest, Submission, AuditLog } from '../types';
import { formatGemAmount } from '../utils/formatters';
import {
  Database, Search, Filter, ShieldAlert, Archive, Trash2, Download, RefreshCw,
  Layers, Sprout, Video, Users, ReceiptText, ClipboardCheck, Settings, ShieldCheck, Check, AlertTriangle
} from 'lucide-react';

interface DataManagerViewProps {
  campaigns: Campaign[];
  farms: Farm[];
  tasks: Task[];
  profiles: Profile[];
  submissions: Submission[];
  payoutRequests: PayoutRequest[];
  auditLogs: AuditLog[];
  onRefresh: () => void;
  adminEmail: string;
}

export default function DataManagerView({
  campaigns,
  farms,
  tasks,
  profiles,
  submissions,
  payoutRequests,
  auditLogs,
  onRefresh,
  adminEmail
}: DataManagerViewProps) {
  const [activeArea, setActiveArea] = useState<
    'cities' | 'campaigns' | 'farms' | 'tasks' | 'users' | 'reviews' | 'payouts' | 'audit'
  >('campaigns');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showArchivedOnly, setShowArchivedOnly] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleSelectAll = (ids: string[], checked: boolean) => {
    if (checked) {
      setSelectedIds(ids);
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleExportCSV = () => {
    let exportData: any[] = [];
    if (activeArea === 'campaigns' || activeArea === 'cities') exportData = campaigns;
    else if (activeArea === 'farms') exportData = farms;
    else if (activeArea === 'tasks') exportData = tasks;
    else if (activeArea === 'users') exportData = profiles;
    else if (activeArea === 'payouts') exportData = payoutRequests;

    const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(exportData, null, 2))}`;
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', jsonString);
    downloadAnchor.setAttribute('download', `${activeArea}_export_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleBulkArchive = async () => {
    if (selectedIds.length === 0) return;
    setProcessing(true);
    try {
      const collectionName =
        activeArea === 'campaigns' || activeArea === 'cities' ? 'campaigns' :
        activeArea === 'farms' ? 'farms' :
        activeArea === 'tasks' ? 'tasks' : 'profiles';

      for (const id of selectedIds) {
        await updateDoc(doc(db, collectionName, id), {
          status: 'closed',
          is_archived: true,
          updated_at: new Date().toISOString()
        });
        await addDoc(collection(db, 'audit_log'), {
          action: `data_manager_archive_${collectionName}`,
          actor: adminEmail,
          target: id,
          created_at: new Date().toISOString()
        });
      }
      setStatusMessage(`Successfully archived ${selectedIds.length} records.`);
      setSelectedIds([]);
      onRefresh();
    } catch (err) {
      console.error('Error in bulk archive:', err);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight flex items-center space-x-2">
            <Database className="text-emerald-700 dark:text-emerald-400 h-6 w-6" />
            <span>Whole-Database Data Manager</span>
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Structured, safe system tools for Super Admins to inspect, batch update, archive, and audit system records.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={handleExportCSV}
            className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center space-x-1.5 transition-colors"
          >
            <Download className="h-4 w-4 text-gray-500" />
            <span>Export Data</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
          <span>{statusMessage}</span>
          <button onClick={() => setStatusMessage(null)} className="text-xs underline">Dismiss</button>
        </div>
      )}

      {/* Navigation Tabs Bar */}
      <div className="flex items-center space-x-1 bg-white dark:bg-gray-800 p-1.5 rounded-2xl border border-gray-200 dark:border-gray-700 overflow-x-auto">
        {[
          { id: 'campaigns', label: 'Campaigns & Cities', icon: Layers, count: campaigns.length },
          { id: 'farms', label: 'Farms', icon: Sprout, count: farms.length },
          { id: 'tasks', label: 'Tasks', icon: Video, count: tasks.length },
          { id: 'users', label: 'Users', icon: Users, count: profiles.length },
          { id: 'payouts', label: 'Payout Requests', icon: ReceiptText, count: payoutRequests.length },
          { id: 'audit', label: 'Audit Trail', icon: ShieldCheck, count: auditLogs.length }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeArea === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveArea(tab.id as any);
                setSelectedIds([]);
              }}
              className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors shrink-0 ${
                isActive
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                isActive ? 'bg-emerald-700 text-emerald-100' : 'bg-gray-100 dark:bg-gray-700 text-gray-500'
              }`}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Bulk Action Bar */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-gray-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={`Filter ${activeArea} records...`}
            className="w-full pl-9 pr-3 py-1.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-xs font-medium text-gray-900 dark:text-gray-100 focus:outline-none focus:border-emerald-500"
          />
        </div>

        {selectedIds.length > 0 && (
          <div className="flex items-center space-x-2 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-3 py-1 rounded-lg">
            <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
              {selectedIds.length} Selected
            </span>
            <button
              onClick={handleBulkArchive}
              disabled={processing}
              className="px-2.5 py-1 bg-amber-700 text-white rounded text-xs font-semibold hover:bg-amber-800 flex items-center space-x-1"
            >
              <Archive className="h-3.5 w-3.5" />
              <span>Archive Selected</span>
            </button>
          </div>
        )}
      </div>

      {/* Data Table */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 dark:bg-gray-900/60 border-b border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="p-3.5 w-8">Selection</th>
                <th className="p-3.5">Record Identity</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Details</th>
                <th className="p-3.5">Created / Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y border-gray-100 dark:divide-gray-700/60 font-mono text-[11px]">
              {activeArea === 'campaigns' && campaigns.map((c) => (
                <tr key={c.id} className="hover:bg-gray-50/80 dark:hover:bg-gray-700/40">
                  <td className="p-3.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(c.id)}
                      onChange={() => handleToggleSelect(c.id)}
                      className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    />
                  </td>
                  <td className="p-3.5 font-sans">
                    <span className="font-bold text-gray-900 dark:text-gray-100 block">{c.title}</span>
                    <span className="text-[10px] text-gray-400 font-mono">ID: {c.id}</span>
                  </td>
                  <td className="p-3.5 font-sans">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200">
                      {c.status}
                    </span>
                  </td>
                  <td className="p-3.5 font-sans text-gray-500">
                    Farms: {c.attached_farm_ids?.length || 0} | Tasks: {c.attached_task_ids?.length || 0}
                  </td>
                  <td className="p-3.5 text-gray-400 text-[10px]">
                    {c.updated_at ? new Date(c.updated_at).toLocaleDateString() : 'N/A'}
                  </td>
                </tr>
              ))}

              {activeArea === 'farms' && farms.map((f) => (
                <tr key={f.id} className="hover:bg-gray-50/80 dark:hover:bg-gray-700/40">
                  <td className="p-3.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(f.id)}
                      onChange={() => handleToggleSelect(f.id)}
                      className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    />
                  </td>
                  <td className="p-3.5 font-sans">
                    <span className="font-bold text-gray-900 dark:text-gray-100 block">{f.title}</span>
                    <span className="text-[10px] text-gray-400 font-mono">ID: {f.id}</span>
                  </td>
                  <td className="p-3.5 font-sans">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                      {formatGemAmount(f.gem_price)}
                    </span>
                  </td>
                  <td className="p-3.5 font-sans text-gray-500">
                    Cap: {f.capacity_limit || 'Unlimited'} | Total: {f.supply_limit || 'Unlimited'}
                  </td>
                  <td className="p-3.5 text-gray-400 text-[10px]">
                    {f.updated_at ? new Date(f.updated_at).toLocaleDateString() : 'N/A'}
                  </td>
                </tr>
              ))}

              {activeArea === 'tasks' && tasks.map((t) => (
                <tr key={t.id} className="hover:bg-gray-50/80 dark:hover:bg-gray-700/40">
                  <td className="p-3.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(t.id)}
                      onChange={() => handleToggleSelect(t.id)}
                      className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    />
                  </td>
                  <td className="p-3.5 font-sans">
                    <span className="font-bold text-gray-900 dark:text-gray-100 block">{t.title}</span>
                    <span className="text-[10px] text-gray-400 font-mono">ID: {t.id}</span>
                  </td>
                  <td className="p-3.5 font-sans">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200">
                      {t.status}
                    </span>
                  </td>
                  <td className="p-3.5 font-sans text-gray-500">
                    Reward: {formatGemAmount(t.reward_cents)}
                  </td>
                  <td className="p-3.5 text-gray-400 text-[10px]">
                    {t.updated_at ? new Date(t.updated_at).toLocaleDateString() : 'N/A'}
                  </td>
                </tr>
              ))}

              {activeArea === 'users' && profiles.map((p) => (
                <tr key={p.id} className="hover:bg-gray-50/80 dark:hover:bg-gray-700/40">
                  <td className="p-3.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(p.id)}
                      onChange={() => handleToggleSelect(p.id)}
                      className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    />
                  </td>
                  <td className="p-3.5 font-sans">
                    <span className="font-bold text-gray-900 dark:text-gray-100 block">{p.display_name || p.email}</span>
                    <span className="text-[10px] text-gray-400 font-mono">{p.email}</span>
                  </td>
                  <td className="p-3.5 font-sans">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                      {p.status || 'active'}
                    </span>
                  </td>
                  <td className="p-3.5 font-sans text-emerald-600 dark:text-emerald-400 font-bold">
                    Active Member
                  </td>
                  <td className="p-3.5 text-gray-400 text-[10px]">
                    {p.created_at ? new Date(p.created_at).toLocaleDateString() : 'N/A'}
                  </td>
                </tr>
              ))}

              {activeArea === 'audit' && auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-gray-50/80 dark:hover:bg-gray-700/40">
                  <td className="p-3.5 text-gray-400">#</td>
                  <td className="p-3.5 font-sans">
                    <span className="font-bold text-gray-900 dark:text-gray-100 block">{log.action}</span>
                    <span className="text-[10px] text-gray-400 font-mono">Actor: {log.actor_email || log.actor_id || 'System'}</span>
                  </td>
                  <td className="p-3.5 font-sans text-gray-500">
                    Target: {log.target_table || 'System'}
                  </td>
                  <td className="p-3.5 font-sans text-gray-400 text-[10px]">
                    {log.after_state ? JSON.stringify(log.after_state) : '—'}
                  </td>
                  <td className="p-3.5 text-gray-400 text-[10px]">
                    {log.created_at ? new Date(log.created_at).toLocaleString() : 'N/A'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
