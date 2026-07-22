import React, { useState } from 'react';
import { db } from '../firebase';
import { collection, doc, addDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { Task, Farm, Campaign, TaskVersion } from '../types';
import { Video, Plus, Sprout, Edit2, Trash2, X, Play, Shield, Eye, HelpCircle, AlertCircle, Info } from 'lucide-react';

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
  const [showModal, setShowModal] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [rewardCents, setRewardCents] = useState(500); // e.g. 5.00 GEM
  const [maxCompletions, setMaxCompletions] = useState<number | ''>('');
  const [repeatType, setRepeatType] = useState<'once' | 'daily' | 'cooldown'>('once');
  const [cooldownSeconds, setCooldownSeconds] = useState<number | ''>('');
  const [maxCompletionsPerUser, setMaxCompletionsPerUser] = useState<number | ''>('');
  const [expiresAt, setExpiresAt] = useState('');
  const [farmId, setFarmId] = useState('');
  const [verificationMethod, setVerificationMethod] = useState<'webhook' | 'sdk_event' | 'pixel' | 'manual'>('webhook');
  const [verificationTimeoutSeconds, setVerificationTimeoutSeconds] = useState<number | ''>(3600);

  // Video Config
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [videoId, setVideoId] = useState('');
  const [minWatchSeconds, setMinWatchSeconds] = useState(30);
  const [seekToleranceSeconds, setSeekToleranceSeconds] = useState(3);
  const [focusRuleEnabled, setFocusRuleEnabled] = useState(true);
  const [replayRuleEnabled, setReplayRuleEnabled] = useState(false);

  const openAddModal = () => {
    setTitle('');
    setInstructions('');
    setRewardCents(500);
    setMaxCompletions('');
    setRepeatType('once');
    setCooldownSeconds('');
    setMaxCompletionsPerUser('');
    setExpiresAt('');
    setFarmId(farms[0]?.id || '');
    setVerificationMethod('webhook');
    setVerificationTimeoutSeconds(3600);
    setYoutubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    setVideoId('dQw4w9WgXcQ');
    setMinWatchSeconds(30);
    setSeekToleranceSeconds(3);
    setFocusRuleEnabled(true);
    setReplayRuleEnabled(false);
    setEditingTask(null);
    setShowModal(true);
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setTitle(task.title);
    setInstructions(task.instructions);
    setRewardCents(task.reward_cents);
    setMaxCompletions(task.max_completions || '');
    setRepeatType(task.repeat_type);
    setCooldownSeconds(task.cooldown_seconds || '');
    setMaxCompletionsPerUser(task.max_completions_per_user || '');
    setExpiresAt(task.expires_at ? task.expires_at.split('T')[0] : '');
    setFarmId(task.farm_id);
    setVerificationMethod(task.verification_method);
    setVerificationTimeoutSeconds(task.verification_timeout_seconds || '');

    // Video Config
    const vc = task.verification_config || {};
    setYoutubeUrl(vc.youtube_url || '');
    setVideoId(vc.video_id || '');
    setMinWatchSeconds(vc.min_watch_seconds || 30);
    setSeekToleranceSeconds(vc.seek_tolerance_seconds || 3);
    setFocusRuleEnabled(vc.focus_rule_enabled ?? true);
    setReplayRuleEnabled(vc.replay_rule_enabled ?? false);

    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !farmId) return;

    // Find the campaign id of the associated farm placement
    const selectedFarm = farms.find((f) => f.id === farmId);
    const campaignId = selectedFarm?.attached_campaign_ids?.[0] || 'global';

    try {
      const config = {
        youtube_url: youtubeUrl,
        video_id: videoId || youtubeUrl.split('v=')[1]?.split('&')[0] || 'dQw4w9WgXcQ',
        min_watch_seconds: Number(minWatchSeconds),
        seek_tolerance_seconds: Number(seekToleranceSeconds),
        focus_rule_enabled: focusRuleEnabled,
        replay_rule_enabled: replayRuleEnabled,
        shared_secret: editingTask?.verification_config?.shared_secret || `sec_tok_${Math.floor(Math.random() * 899999 + 100000)}`
      };

      const data = {
        campaign_id: campaignId,
        farm_id: farmId,
        title,
        instructions,
        reward_cents: Number(rewardCents),
        max_completions: maxCompletions ? Number(maxCompletions) : null,
        repeat_type: repeatType,
        cooldown_seconds: repeatType === 'cooldown' ? Number(cooldownSeconds) : null,
        max_completions_per_user: maxCompletionsPerUser ? Number(maxCompletionsPerUser) : null,
        expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
        verification_method: verificationMethod,
        verification_config: config,
        verification_timeout_seconds: verificationMethod !== 'manual' ? Number(verificationTimeoutSeconds) : null,
        updated_at: new Date().toISOString()
      };

      if (editingTask) {
        const ref = doc(db, 'tasks', editingTask.id);

        if (editingTask.locked) {
          // If locked, we increment current_version, and snapshot the previous one in task_versions
          const newVersionNum = (editingTask.current_version || 1) + 1;

          // Write snapshot to task_versions
          const snapshotRef = collection(db, 'task_versions');
          const campaignObj = campaigns.find(c => c.id === editingTask.campaign_id);
          const snapPayload = {
            task_id: editingTask.id,
            version_number: editingTask.current_version || 1,
            title: editingTask.title,
            instructions: editingTask.instructions,
            reward_cents: editingTask.reward_cents,
            proof_types: editingTask.proof_types || ['none'],
            repeat_type: editingTask.repeat_type,
            cooldown_seconds: editingTask.cooldown_seconds,
            verification_method: editingTask.verification_method,
            verification_config: editingTask.verification_config,
            verification_timeout_seconds: editingTask.verification_timeout_seconds,
            campaign_id: editingTask.campaign_id,
            campaign_title: campaignObj?.title || 'Unknown Campaign',
            created_at: new Date().toISOString()
          };
          await addDoc(snapshotRef, snapPayload);

          // Update live task with incremental version
          await updateDoc(ref, {
            ...data,
            current_version: newVersionNum,
            locked: true
          });

          // Audit log
          await addDoc(collection(db, 'audit_log'), {
            actor_id: adminId,
            actor_email: adminEmail,
            action: 'task.version_bump',
            target_table: 'tasks',
            target_id: editingTask.id,
            before_state: snapPayload,
            after_state: { version: newVersionNum, ...data },
            created_at: new Date().toISOString()
          });

        } else {
          // Task not locked, overwrite directly
          await updateDoc(ref, data);

          // Audit log
          await addDoc(collection(db, 'audit_log'), {
            actor_id: adminId,
            actor_email: adminEmail,
            action: 'task.edit',
            target_table: 'tasks',
            target_id: editingTask.id,
            before_state: editingTask,
            after_state: data,
            created_at: new Date().toISOString()
          });
        }
      } else {
        // Create new
        const newTask = {
          ...data,
          current_version: 1,
          completions_count: 0,
          status: 'published' as const,
          proof_types: ['none'],
          locked: false,
          created_at: new Date().toISOString()
        };
        const ref = await addDoc(collection(db, 'tasks'), newTask);

        // Audit log
        await addDoc(collection(db, 'audit_log'), {
          actor_id: adminId,
          actor_email: adminEmail,
          action: 'task.create',
          target_table: 'tasks',
          target_id: ref.id,
          before_state: null,
          after_state: newTask,
          created_at: new Date().toISOString()
        });
      }

      setShowModal(false);
      onRefresh();
    } catch (err) {
      console.error('Error saving task:', err);
    }
  };

  const handleDelete = async (task: Task) => {
    if (!window.confirm(`Are you sure you want to retire task "${task.title}"? This preserves downstream submission records.`)) return;
    try {
      await deleteDoc(doc(db, 'tasks', task.id));

      // Audit log
      await addDoc(collection(db, 'audit_log'), {
        actor_id: adminId,
        actor_email: adminEmail,
        action: 'task.delete',
        target_table: 'tasks',
        target_id: task.id,
        before_state: task,
        after_state: null,
        created_at: new Date().toISOString()
      });

      onRefresh();
    } catch (err) {
      console.error('Error deleting task:', err);
    }
  };

  return (
    <div className="space-y-8 p-1 font-sans" id="tasks-view-container">
      {/* Top Banner & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4" id="tasks-header-section">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight flex items-center space-x-2">
            <Video className="text-indigo-600 h-6 w-6" />
            <span>Global Tasks Library</span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Author completion milestones once. Assign directly to active Farms to deliver rewards instantly on watching.
          </p>
        </div>
        <button
          onClick={openAddModal}
          disabled={farms.length === 0}
          className="inline-flex items-center space-x-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 text-white font-semibold text-sm rounded-xl shadow-sm transition self-start sm:self-auto"
          id="create-task-btn"
        >
          <Plus className="h-4 w-4" />
          <span>Author Global Task</span>
        </button>
      </div>

      {/* Picture 5 Three-Columns Info Box */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5" id="task-architecture-grid">
        {/* Step 1 */}
        <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm" id="arch-step-1">
          <div className="bg-indigo-100/50 px-5 py-3 border-b border-indigo-100/40 text-indigo-950 font-bold text-xs font-mono uppercase">
            1. Author the Task
          </div>
          <div className="p-5 text-xs text-gray-500 leading-relaxed space-y-1">
            <p className="font-bold text-gray-700">Set canonical constraints:</p>
            <p>Define title, detailed watch instructions, and reward allocations in GEM CENTS. Formulates repeat windows, cooldown limits, and expiration criteria.</p>
          </div>
        </div>

        {/* Step 2 */}
        <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm" id="arch-step-2">
          <div className="bg-indigo-100/50 px-5 py-3 border-b border-indigo-100/40 text-indigo-950 font-bold text-xs font-mono uppercase">
            2. Assign to Farms
          </div>
          <div className="p-5 text-xs text-gray-500 leading-relaxed space-y-1">
            <p className="font-bold text-gray-700">Stock internal units:</p>
            <p>Select any stocked Farm from your catalog. Once assigned, this task is embedded into the Farm unit for all authorized buyers automatically.</p>
          </div>
        </div>

        {/* Step 3 */}
        <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm" id="arch-step-3">
          <div className="bg-indigo-100/50 px-5 py-3 border-b border-indigo-100/40 text-indigo-950 font-bold text-xs font-mono uppercase">
            3. Manage Without Destruction
          </div>
          <div className="p-5 text-xs text-gray-500 leading-relaxed space-y-1">
            <p className="font-bold text-gray-700">Protected Integrity:</p>
            <p>Once a task receives its first submission, it locks. Editing specifications creates a safe historical snapshot to prevent downstream payout conflicts.</p>
          </div>
        </div>
      </div>

      {/* Tasks Catalog Cards */}
      <div className="space-y-4" id="tasks-catalog-section">
        <div className="flex items-center justify-between" id="table-header">
          <h3 className="font-bold text-gray-800 text-base">Tasks Library</h3>
          <span className="text-xs text-gray-400 font-mono">{tasks.length} tasks registered</span>
        </div>

        {tasks.length === 0 ? (
          <div className="bg-white border border-gray-150 rounded-2xl p-12 text-center text-gray-400 text-sm shadow-sm" id="empty-tasks-msg">
            No global tasks authored yet. Click 'Author Global Task' above to build a completion item.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" id="tasks-cards-grid">
            {tasks.map((task) => {
              const associatedFarm = farms.find((f) => f.id === task.farm_id);
              const isLocked = task.locked;
              return (
                <div key={task.id} className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm space-y-4 hover:shadow-md transition flex flex-col justify-between" id={`card-${task.id}`}>
                  <div className="space-y-2.5">
                    {/* Header: Title and Reward */}
                    <div className="flex justify-between items-start gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center flex-wrap gap-1.5">
                          <span className="font-bold text-gray-950 text-base leading-tight">{task.title}</span>
                        </div>
                        <p className="text-xs text-gray-400 line-clamp-1">{task.instructions}</p>
                      </div>
                      <span className="text-sm font-bold text-emerald-800 font-mono bg-emerald-50/50 border border-emerald-100 px-2 py-0.5 rounded-lg flex-shrink-0">
                        {(task.reward_cents / 100).toFixed(2)} GEM
                      </span>
                    </div>

                    <div className="space-y-2 pt-3 border-t border-gray-50 text-[11px]">
                      {/* Farm Assignment */}
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400 font-mono uppercase">Attached Farm</span>
                        {associatedFarm ? (
                          <div className="flex items-center space-x-1 font-bold text-amber-900">
                            <Sprout className="h-3.5 w-3.5 text-amber-600" />
                            <span>{associatedFarm.title}</span>
                          </div>
                        ) : (
                          <span className="text-gray-450 italic">None</span>
                        )}
                      </div>

                      {/* Video configuration */}
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400 font-mono uppercase">Video Specs</span>
                        {task.verification_config?.video_id ? (
                          <div className="flex items-center space-x-1 font-mono text-gray-700 font-medium">
                            <Play className="h-3 w-3 text-red-500 fill-red-500" />
                            <span>{task.verification_config.video_id} ({task.verification_config.min_watch_seconds}s)</span>
                          </div>
                        ) : (
                          <span className="text-gray-450 italic">Manual</span>
                        )}
                      </div>

                      {/* Recurrence & Method */}
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400 font-mono uppercase">Repeat Rule</span>
                        <span className="font-bold text-gray-700 uppercase font-mono text-[10px]">
                          {task.repeat_type} {task.repeat_type === 'cooldown' && `(${task.cooldown_seconds}s)`}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-gray-400 font-mono uppercase">Verification</span>
                        <span className={`inline-flex px-1.5 py-0.5 text-[9px] font-bold font-mono rounded uppercase ${
                          task.verification_method === 'webhook' ? 'bg-indigo-50 text-indigo-800 border border-indigo-100' :
                          task.verification_method === 'manual' ? 'bg-amber-50 text-amber-800 border border-amber-100' :
                          'bg-gray-50 text-gray-600 border border-gray-100'
                        }`}>
                          {task.verification_method}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-end space-x-2 pt-3 border-t border-gray-50" id="card-actions">
                    <button
                      onClick={() => openEditModal(task)}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 bg-gray-50 text-gray-600 hover:bg-gray-100 rounded-lg text-xs font-semibold transition border border-gray-200"
                      title={isLocked ? "Edit specifications safely" : "Edit specs"}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => handleDelete(task)}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-lg text-xs font-semibold transition border border-rose-100"
                      title="Delete Task"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Authoring Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 overflow-y-auto" id="task-modal">
          <div className="bg-white rounded-3xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col my-8" id="modal-content">
            <div className="px-6 py-5 bg-indigo-950 text-white flex items-center justify-between" id="modal-header">
              <div>
                <h3 className="font-bold text-lg">
                  {editingTask ? (editingTask.locked ? 'Edit Immutably' : 'Edit Specifications') : 'Author Global Task'}
                </h3>
                <p className="text-xs text-indigo-300 mt-0.5">Connected directly to active Google Firestore cluster.</p>
              </div>
              <button onClick={() => setShowModal(false)} className="text-indigo-100 hover:text-white" id="close-modal-btn">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-5 overflow-y-auto" id="modal-form">
              {editingTask?.locked && (
                <div className="p-3.5 bg-amber-50 border border-amber-100 rounded-2xl flex items-start space-x-2 text-amber-950 text-xs" id="locked-warning">
                  <AlertCircle className="h-4 w-4 text-amber-700 flex-shrink-0 mt-0.5" />
                  <div>
                    <strong>Task is locked:</strong> Submissions exist under these terms. Mutating specifications will silently store a frozen snapshot in the database to preserve history. Payouts made yesterday will remain unaffected.
                  </div>
                </div>
              )}

              {/* Title */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700 uppercase">Task Heading / Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Introduction to Cyber-Harvesting"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  id="form-title"
                />
              </div>

              {/* Instructions */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700 uppercase">Detailed Instructions</label>
                <textarea
                  rows={2}
                  required
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Tell the user exactly what to do to earn points..."
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
                  id="form-instructions"
                />
              </div>

              {/* Reward & Farm placement selection */}
              <div className="grid grid-cols-2 gap-4" id="form-specs-grid-1">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase">Reward Points (GEM CENTS)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={rewardCents}
                    onChange={(e) => setRewardCents(Number(e.target.value))}
                    placeholder="e.g., 500 for 5.00 GEM"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-indigo-500 outline-none font-mono"
                    id="form-reward-cents"
                  />
                  <p className="text-[10px] text-gray-400">100 Cents = 1 GEM COIN. Stored as BIGINT.</p>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase flex items-center space-x-1">
                    <Sprout className="h-3.5 w-3.5 text-amber-600" />
                    <span>Assign to Farm Template</span>
                  </label>
                  <select
                    value={farmId}
                    onChange={(e) => setFarmId(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
                    id="form-farm-id"
                  >
                    <option value="" disabled>Select Farm Destination</option>
                    {farms.map((f) => (
                      <option key={f.id} value={f.id}>{f.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Completion recurrence settings */}
              <div className="grid grid-cols-3 gap-4 border-t border-gray-100 pt-4" id="recurrence-grid">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase">Repeat Rule</label>
                  <select
                    value={repeatType}
                    onChange={(e) => setRepeatType(e.target.value as any)}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
                    id="form-repeat-type"
                  >
                    <option value="once">Once Ever</option>
                    <option value="daily">Daily Reset</option>
                    <option value="cooldown">Cooldown Interval</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase">Cooldown (Sec)</label>
                  <input
                    type="number"
                    disabled={repeatType !== 'cooldown'}
                    value={cooldownSeconds}
                    onChange={(e) => setCooldownSeconds(e.target.value ? Number(e.target.value) : '')}
                    placeholder="e.g., 3600"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-indigo-500 outline-none font-mono disabled:bg-gray-100 disabled:text-gray-400"
                    id="form-cooldown"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase">Max Sub./User</label>
                  <input
                    type="number"
                    value={maxCompletionsPerUser}
                    onChange={(e) => setMaxCompletionsPerUser(e.target.value ? Number(e.target.value) : '')}
                    placeholder="e.g., 1"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-indigo-500 outline-none font-mono"
                    id="form-max-completions-per-user"
                  />
                </div>
              </div>

              {/* Verification & Webhook Details */}
              <div className="grid grid-cols-2 gap-4 border-t border-gray-100 pt-4" id="verification-method-grid">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase">Verification Method</label>
                  <select
                    value={verificationMethod}
                    onChange={(e) => setVerificationMethod(e.target.value as any)}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
                    id="form-verification-method"
                  >
                    <option value="webhook">Automated YouTube Verification</option>
                    <option value="manual">Manual Admin Review</option>
                    <option value="sdk_event">App Integration Event</option>
                    <option value="pixel">Web Tracking Event</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase">Auto-Timeout (Sec)</label>
                  <input
                    type="number"
                    disabled={verificationMethod === 'manual'}
                    value={verificationTimeoutSeconds}
                    onChange={(e) => setVerificationTimeoutSeconds(e.target.value ? Number(e.target.value) : '')}
                    placeholder="3600"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-indigo-500 outline-none font-mono disabled:bg-gray-100 disabled:text-gray-400"
                    id="form-verification-timeout"
                  />
                </div>
              </div>

              {/* YouTube Video Specifics (only visible for webhooks or video tasks) */}
              {verificationMethod !== 'manual' && (
                <div className="bg-gray-50 rounded-2xl p-5 border border-gray-100 space-y-4" id="youtube-specs-section">
                  <div className="flex items-center space-x-2 text-indigo-950 font-bold text-xs font-mono uppercase" id="yt-header">
                    <Play className="h-4 w-4 text-red-600 fill-red-600" />
                    <span>Embedded YouTube qualified-Viewing Settings</span>
                  </div>

                  {/* YouTube URL & Video ID */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" id="yt-form-grid-1">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-500 uppercase">YouTube Source URL</label>
                      <input
                        type="url"
                        value={youtubeUrl}
                        onChange={(e) => {
                          setYoutubeUrl(e.target.value);
                          const vid = e.target.value.split('v=')[1]?.split('&')[0];
                          if (vid) setVideoId(vid);
                        }}
                        placeholder="https://www.youtube.com/watch?v=dQw4w9WgXcQ"
                        className="w-full px-3 py-2 rounded-lg border border-gray-200 text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                        id="form-yt-url"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-500 uppercase">Computed Video ID</label>
                      <input
                        type="text"
                        value={videoId}
                        onChange={(e) => setVideoId(e.target.value)}
                        placeholder="dQw4w9WgXcQ"
                        className="w-full px-3 py-2 rounded-lg border border-gray-200 text-xs focus:ring-2 focus:ring-indigo-500 outline-none font-mono"
                        id="form-yt-videoid"
                      />
                    </div>
                  </div>

                  {/* Watch duration & Skip tolerance */}
                  <div className="grid grid-cols-2 gap-4" id="yt-form-grid-2">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-500 uppercase">Min Watch Duration (Sec)</label>
                      <input
                        type="number"
                        min={1}
                        value={minWatchSeconds}
                        onChange={(e) => setMinWatchSeconds(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-gray-200 text-xs focus:ring-2 focus:ring-indigo-500 outline-none font-mono"
                        id="form-yt-watch-duration"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-500 uppercase">Seek/Skip Tolerance (Sec)</label>
                      <input
                        type="number"
                        min={1}
                        value={seekToleranceSeconds}
                        onChange={(e) => setSeekToleranceSeconds(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-gray-200 text-xs focus:ring-2 focus:ring-indigo-500 outline-none font-mono"
                        id="form-yt-seek-tolerance"
                      />
                    </div>
                  </div>

                  {/* Safety switches */}
                  <div className="flex flex-col sm:flex-row sm:space-x-4 space-y-2 sm:space-y-0 text-xs text-gray-700" id="yt-switches">
                    <label className="flex items-center space-x-2 cursor-pointer" id="focus-rule-label">
                      <input
                        type="checkbox"
                        checked={focusRuleEnabled}
                        onChange={(e) => setFocusRuleEnabled(e.target.checked)}
                        className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                        id="form-focus-rule"
                      />
                      <span>Enable Focus/Visibility Rule (Pause if tab hidden)</span>
                    </label>

                    <label className="flex items-center space-x-2 cursor-pointer" id="replay-rule-label">
                      <input
                        type="checkbox"
                        checked={replayRuleEnabled}
                        onChange={(e) => setReplayRuleEnabled(e.target.checked)}
                        className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                        id="form-replay-rule"
                      />
                      <span>Enable Replay Rules (Repeat views earn again)</span>
                    </label>
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-gray-100 flex items-center justify-end space-x-3" id="form-actions">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50 transition"
                  id="cancel-btn"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition shadow-sm"
                  id="save-btn"
                >
                  {editingTask ? 'Apply Changes' : 'Publish Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
