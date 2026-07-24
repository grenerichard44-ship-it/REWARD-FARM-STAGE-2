import React, { useState } from 'react';
import { db } from '../firebase';
import { collection, doc, addDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { Task, Farm, Campaign, TaskActivity } from '../types';
import TaskEditModal from './TaskEditModal';
import { formatGemAmount } from '../utils/formatters';
import {
  Video, Plus, Sprout, MapPin, Edit2, Trash2, CheckCircle, PauseCircle,
  Play, Search, Filter, Layers, Copy, Youtube, FileText, CheckSquare,
  X, ExternalLink, RefreshCw, Award, ArrowLeft, Eye, AlertTriangle, ShieldCheck
} from 'lucide-react';

interface TasksViewProps {
  tasks: Task[];
  farms: Farm[];
  campaigns: Campaign[];
  onRefresh: () => void;
  adminId: string;
  adminEmail: string;
}

export default function TasksView({
  tasks,
  farms,
  campaigns,
  onRefresh,
  adminId,
  adminEmail
}: TasksViewProps) {
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<Task | null>(null);
  const [activeTaskDetail, setActiveTaskDetail] = useState<Task | null>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'steps' | 'placement' | 'results' | 'reviews' | 'activity' | 'settings'>('overview');

  // Filters
  const [search, setSearch] = useState('');
  const [campaignFilter, setCampaignFilter] = useState('all');
  const [farmFilter, setFarmFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const openAddModal = () => {
    setTaskToEdit(null);
    setShowTaskModal(true);
  };

  const openEditModal = (task: Task) => {
    setTaskToEdit(task);
    setShowTaskModal(true);
  };

  const handleToggleStatus = async (task: Task, newStatus: Task['status']) => {
    try {
      await updateDoc(doc(db, 'tasks', task.id), {
        status: newStatus,
        updated_at: new Date().toISOString()
      });
      await addDoc(collection(db, 'audit_log'), {
        actor_id: adminId,
        actor_email: adminEmail,
        action: `task.status_${newStatus}`,
        target_table: 'tasks',
        target_id: task.id,
        before_state: { status: task.status },
        after_state: { status: newStatus },
        created_at: new Date().toISOString()
      });
      onRefresh();
    } catch (err) {
      console.error('Error updating task status:', err);
    }
  };

  const handleDuplicate = async (task: Task) => {
    try {
      const dup = {
        ...task,
        title: `${task.title} (Copy)`,
        status: 'draft' as const,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      delete (dup as any).id;
      const ref = await addDoc(collection(db, 'tasks'), dup);
      await addDoc(collection(db, 'audit_log'), {
        actor_id: adminId,
        actor_email: adminEmail,
        action: 'task.duplicate',
        target_table: 'tasks',
        target_id: ref.id,
        before_state: null,
        after_state: dup,
        created_at: new Date().toISOString()
      });
      onRefresh();
    } catch (err) {
      console.error('Error duplicating task:', err);
    }
  };

  const handleDelete = async (task: Task) => {
    if (!window.confirm(`Are you sure you want to delete task "${task.title}"?`)) return;
    try {
      await deleteDoc(doc(db, 'tasks', task.id));
      await addDoc(collection(db, 'audit_log'), {
        actor_id: adminId,
        actor_email: adminEmail,
        action: 'task.delete',
        target_table: 'tasks',
        target_id: task.id,
        before_state: task,
        created_at: new Date().toISOString()
      });
      onRefresh();
    } catch (err) {
      console.error('Error deleting task:', err);
    }
  };

  const filteredTasks = tasks.filter((t) => {
    const matchesSearch =
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      t.instructions.toLowerCase().includes(search.toLowerCase());
    const matchesCampaign = campaignFilter === 'all' || t.campaign_id === campaignFilter;
    const matchesFarm = farmFilter === 'all' || t.farm_id === farmFilter;
    const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
    return matchesSearch && matchesCampaign && matchesFarm && matchesStatus;
  });

  // Render Full Task Detail View if selected
  if (activeTaskDetail) {
    const farm = farms.find((f) => f.id === activeTaskDetail.farm_id);
    const campaign = campaigns.find((c) => c.id === activeTaskDetail.campaign_id);
    const hasVideo = Boolean(activeTaskDetail.verification_config?.video_id || activeTaskDetail.activities?.some((a) => a.video_id));

    return (
      <div className="space-y-6 font-sans">
        {/* Breadcrumb & Top Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2 text-xs text-gray-500 dark:text-gray-400">
            <button
              onClick={() => setActiveTaskDetail(null)}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center space-x-1 font-medium transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Tasks</span>
            </button>
            <span>/</span>
            <span className="text-gray-900 dark:text-gray-100 font-bold">{activeTaskDetail.title}</span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => openEditModal(activeTaskDetail)}
              className="px-3 py-1.5 bg-emerald-800 text-white rounded-lg hover:bg-emerald-900 text-xs font-semibold flex items-center space-x-1 transition-colors"
            >
              <Edit2 className="h-3.5 w-3.5" />
              <span>Edit Task</span>
            </button>
          </div>
        </div>

        {/* Task Header Card */}
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center space-x-3">
                <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100">{activeTaskDetail.title}</h1>
                <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                  activeTaskDetail.status === 'published' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' :
                  activeTaskDetail.status === 'paused' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' :
                  'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
                }`}>
                  {activeTaskDetail.status}
                </span>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{activeTaskDetail.instructions || 'No instructions specified.'}</p>
            </div>

            <div className="flex items-center gap-6 bg-gray-50 dark:bg-gray-900/80 p-4 rounded-xl border border-gray-100 dark:border-gray-800">
              <div>
                <span className="text-[10px] uppercase tracking-wider font-bold text-gray-400 block">Reward</span>
                <p className="text-lg font-black text-emerald-600 dark:text-emerald-400">{formatGemAmount(activeTaskDetail.reward_cents)}</p>
              </div>
              <div className="w-px h-8 bg-gray-200 dark:bg-gray-700" />
              <div>
                <span className="text-[10px] uppercase tracking-wider font-bold text-gray-400 block">Media Health</span>
                <p className="text-sm font-bold text-gray-900 dark:text-gray-100">
                  {hasVideo ? 'Ready' : 'Video Required'}
                </p>
              </div>
              <div className="w-px h-8 bg-gray-200 dark:bg-gray-700" />
              <div>
                <span className="text-[10px] uppercase tracking-wider font-bold text-gray-400 block">Completions</span>
                <p className="text-lg font-black text-gray-900 dark:text-gray-100">{activeTaskDetail.completions_count || 0}</p>
              </div>
            </div>
          </div>

          {/* Task Detail Tabs */}
          <div className="flex items-center space-x-1 border-b border-gray-200 dark:border-gray-700 pt-2 overflow-x-auto">
            {(['overview', 'steps', 'placement', 'results', 'reviews', 'activity', 'settings'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setDetailTab(tab)}
                className={`px-3.5 py-2 text-xs font-bold border-b-2 capitalize transition-colors shrink-0 ${
                  detailTab === tab
                    ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                    : 'border-transparent text-gray-500 hover:text-gray-800 dark:text-gray-400'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Content Panes */}
        {detailTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 space-y-3">
              <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">Task Overview</h3>
              <div className="text-xs space-y-2 text-gray-600 dark:text-gray-300">
                <div className="flex justify-between py-1 border-b border-gray-100 dark:border-gray-700">
                  <span>Attached Farm</span>
                  <span className="font-bold text-amber-600">{farm?.title || 'Global'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-gray-100 dark:border-gray-700">
                  <span>Campaign City</span>
                  <span className="font-bold text-emerald-600">{campaign?.title || 'Global'}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span>Repeat Limit</span>
                  <span className="font-semibold uppercase">{activeTaskDetail.repeat_type || 'Once'}</span>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 space-y-3">
              <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">Media & YouTube Health</h3>
              <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 text-xs space-y-1">
                <span className="font-bold text-gray-900 dark:text-gray-100 block">Video Status</span>
                <span className="text-emerald-600 font-semibold">
                  {hasVideo ? 'Connected & Verified' : 'No video attached'}
                </span>
              </div>
            </div>
          </div>
        )}

        {detailTab === 'steps' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 space-y-3">
            <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">Task Activities & Requirements</h3>
            {activeTaskDetail.activities && activeTaskDetail.activities.length > 0 ? (
              <div className="space-y-2">
                {activeTaskDetail.activities.map((act, i) => (
                  <div key={act.id || i} className="p-3 border border-gray-200 dark:border-gray-700 rounded-xl text-xs flex justify-between items-center">
                    <div>
                      <span className="font-bold text-gray-900 dark:text-gray-100 block">{act.title || act.type}</span>
                      <span className="text-gray-500 text-[11px]">{act.description || 'Action required'}</span>
                    </div>
                    <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 rounded font-mono font-bold uppercase text-[10px]">
                      {act.type}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-gray-400">Single step task requirement.</p>
            )}
          </div>
        )}

        {detailTab === 'placement' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 space-y-2">
            <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">Placement Info</h3>
            <p className="text-xs text-gray-600 dark:text-gray-300">City: {campaign?.title || 'Global'}</p>
            <p className="text-xs text-gray-600 dark:text-gray-300">Farm: {farm?.title || 'Global'}</p>
          </div>
        )}

        {detailTab === 'results' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5">
            <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100 mb-2">Completions & Rewards Distributed</h3>
            <p className="text-xs text-gray-500">Total completions: {activeTaskDetail.completions_count || 0}</p>
          </div>
        )}

        {detailTab === 'reviews' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5">
            <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100 mb-2">Submissions</h3>
            <p className="text-xs text-gray-500">View user completion records in the Submissions view.</p>
          </div>
        )}

        {detailTab === 'activity' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5">
            <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100 mb-2">Audit History</h3>
            <p className="text-xs text-gray-500">Audit logs for edit and status changes appear in the system Audit Log.</p>
          </div>
        )}

        {detailTab === 'settings' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 space-y-3">
            <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">Task Actions</h3>
            <button
              onClick={() => handleDelete(activeTaskDetail)}
              className="px-3 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-bold hover:bg-rose-700"
            >
              Delete Task
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight flex items-center space-x-2">
            <CheckSquare className="text-indigo-600 h-6 w-6" />
            <span>Tasks Registry</span>
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Author and publish task milestones containing real YouTube videos, community actions, and GEM rewards.
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="inline-flex items-center space-x-2 px-4 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs rounded-xl shadow-xs transition self-start sm:self-auto cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Author New Task</span>
        </button>
      </div>

      {/* Compact Filter & Search Toolbar */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-2 shadow-xs flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="relative flex-1 min-w-[160px] max-w-xs">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-gray-400" />
          <input
            type="text"
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-2 py-1 border border-gray-200 dark:border-gray-700 rounded-lg outline-none font-medium bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-emerald-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0 ml-auto">
          <select
            value={campaignFilter}
            onChange={(e) => setCampaignFilter(e.target.value)}
            className="px-2.5 py-1 border border-gray-200 dark:border-gray-700 rounded-lg outline-none bg-gray-50 dark:bg-gray-800 font-medium text-gray-700 dark:text-gray-300 max-w-[160px] truncate"
          >
            <option value="all">All Cities ({campaigns.length})</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          <select
            value={farmFilter}
            onChange={(e) => setFarmFilter(e.target.value)}
            className="px-2.5 py-1 border border-gray-200 dark:border-gray-700 rounded-lg outline-none bg-gray-50 dark:bg-gray-800 font-medium text-gray-700 dark:text-gray-300 max-w-[160px] truncate"
          >
            <option value="all">All Farms ({farms.length})</option>
            {farms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.title}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1 border border-gray-200 dark:border-gray-700 rounded-lg outline-none bg-gray-50 dark:bg-gray-800 font-medium text-gray-700 dark:text-gray-300"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="paused">Paused</option>
            <option value="closed">Closed</option>
          </select>
        </div>
      </div>

      {/* Clean Minimal List View */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden shadow-xs">
        {filteredTasks.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-400">
            No tasks match your filters. Click "Author New Task" to create one.
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-800/80">
            {/* List Table Header */}
            <div className="px-4 py-2 bg-gray-50/80 dark:bg-gray-800/50 flex items-center justify-between text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              <div className="flex items-center space-x-3 flex-1 min-w-0">
                <span className="w-16">Status</span>
                <span>Task Name</span>
              </div>
              <div className="flex items-center space-x-4 shrink-0">
                <span className="hidden sm:inline w-28 text-right">Placement</span>
                <span className="w-20 text-right">Reward</span>
                <span className="w-28 text-right">Actions</span>
              </div>
            </div>

            {/* List Rows */}
            {filteredTasks.map((t) => {
              const farm = farms.find((f) => f.id === t.farm_id);
              const campaign = campaigns.find((c) => c.id === t.campaign_id);
              const hasVideo = Boolean(t.verification_config?.video_id || t.activities?.some((a) => a.video_id));

              return (
                <div
                  key={t.id}
                  onClick={() => setActiveTaskDetail(t)}
                  className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-gray-50/80 dark:hover:bg-gray-800/50 transition cursor-pointer group text-xs"
                >
                  {/* Left Section: Status & Title */}
                  <div className="flex items-center space-x-3 flex-1 min-w-0">
                    {/* Status Pill */}
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider shrink-0 text-center w-16 ${
                        t.status === 'published'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                          : t.status === 'paused'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                          : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                      }`}
                    >
                      {t.status}
                    </span>

                    {/* Title */}
                    <div className="min-w-0 flex-1 flex items-center space-x-2">
                      <span className="font-semibold text-gray-900 dark:text-gray-100 truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                        {t.title}
                      </span>
                      {hasVideo && (
                        <span className="inline-flex items-center px-1.5 py-0.2 text-[9px] font-bold rounded bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400 border border-red-200/50 dark:border-red-900/50 shrink-0">
                          <Play className="h-2.5 w-2.5 mr-0.5 fill-current" />
                          YT
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right Section: Placement, Reward & Quick Actions */}
                  <div className="flex items-center space-x-4 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {/* Placement (Minimal text) */}
                    <div className="hidden sm:block w-28 text-right truncate text-[11px] text-gray-400 dark:text-gray-500">
                      {farm?.title || campaign?.title || 'Global'}
                    </div>

                    {/* Reward */}
                    <div className="w-20 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 text-xs">
                      {formatGemAmount(t.reward_cents)}
                    </div>

                    {/* Action Controls */}
                    <div className="w-28 flex items-center justify-end space-x-1">
                      {t.status !== 'published' ? (
                        <button
                          onClick={() => handleToggleStatus(t, 'published')}
                          className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold transition"
                          title="Publish Task"
                        >
                          Publish
                        </button>
                      ) : (
                        <button
                          onClick={() => handleToggleStatus(t, 'paused')}
                          className="px-2 py-0.5 bg-amber-600 hover:bg-amber-700 text-white rounded text-[10px] font-bold transition"
                          title="Pause Task"
                        >
                          Pause
                        </button>
                      )}

                      <button
                        onClick={() => handleDuplicate(t)}
                        className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded transition"
                        title="Duplicate"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => openEditModal(t)}
                        className="p-1 text-gray-400 hover:text-blue-600 rounded transition"
                        title="Edit"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(t)}
                        className="p-1 text-gray-400 hover:text-rose-600 rounded transition"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Task Edit Modal */}
      <TaskEditModal
        isOpen={showTaskModal}
        onClose={() => {
          setShowTaskModal(false);
          setTaskToEdit(null);
        }}
        task={taskToEdit}
        farms={farms}
        campaigns={campaigns}
        onRefresh={onRefresh}
        adminId={adminId}
        adminEmail={adminEmail}
      />
    </div>
  );
}
