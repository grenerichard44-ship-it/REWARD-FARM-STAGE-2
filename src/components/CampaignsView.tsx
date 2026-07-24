import React, { useState } from 'react';
import { db } from '../firebase';
import { collection, doc, addDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { Campaign, Farm, Task } from '../types';
import TaskEditModal from './TaskEditModal';
import { formatGemAmount } from '../utils/formatters';
import RealVideoPicker, { SyncedVideoItem } from './RealVideoPicker';
import {
  MapPin, Plus, Calendar, Palette, CheckCircle, PauseCircle, Trash2, Edit2, X,
  Sprout, CheckSquare, ListPlus, Link2, Unlink, AlertCircle, Youtube, Video
} from 'lucide-react';

interface CampaignsViewProps {
  campaigns: Campaign[];
  farms: Farm[];
  tasks: Task[];
  onRefresh: () => void;
  adminId: string;
  adminEmail: string;
}

export default function CampaignsView({
  campaigns,
  farms,
  tasks,
  onRefresh,
  adminId,
  adminEmail
}: CampaignsViewProps) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [visualTheme, setVisualTheme] = useState('default');
  const [accentColor, setAccentColor] = useState('#2E7D32');
  const [selectedFarmIds, setSelectedFarmIds] = useState<string[]>([]);

  // Task management inside modal
  const [selectedTaskToAddId, setSelectedTaskToAddId] = useState('');
  const [showCreateTaskSection, setShowCreateTaskSection] = useState(false);

  // Shared Task Modal state
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<Task | null>(null);

  // New task inline creation state
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskInstructions, setNewTaskInstructions] = useState('');
  const [newTaskRewardCents, setNewTaskRewardCents] = useState(500);
  const [newTaskFarmId, setNewTaskFarmId] = useState('');
  const [newTaskVerificationMethod, setNewTaskVerificationMethod] = useState<'webhook' | 'manual' | 'pixel'>('webhook');
  const [newTaskYoutubeUrl, setNewTaskYoutubeUrl] = useState('');

  // Video Picker
  const [showVideoPicker, setShowVideoPicker] = useState(false);

  const openAddModal = () => {
    setTitle('');
    setDescription('');
    setStartsAt('');
    setEndsAt('');
    setVisualTheme('default');
    setAccentColor('#2E7D32');
    setSelectedFarmIds([]);
    setSelectedTaskToAddId('');
    setShowCreateTaskSection(false);
    setEditingCampaign(null);
    setShowAddModal(true);
  };

  const openEditModal = (camp: Campaign) => {
    setEditingCampaign(camp);
    setTitle(camp.title);
    setDescription(camp.description);
    setStartsAt(camp.starts_at ? camp.starts_at.split('T')[0] : '');
    setEndsAt(camp.ends_at ? camp.ends_at.split('T')[0] : '');
    setVisualTheme(camp.visual_theme);
    setAccentColor(camp.accent_color);

    // Calculate linked farms
    const linked = farms.filter((f) => f.attached_campaign_ids?.includes(camp.id)).map((f) => f.id);
    setSelectedFarmIds(camp.attached_farm_ids || linked);

    setSelectedTaskToAddId('');
    setShowCreateTaskSection(false);
    setShowAddModal(true);
  };

  const toggleFarmAttachment = (farmId: string) => {
    setSelectedFarmIds((prev) =>
      prev.includes(farmId) ? prev.filter((id) => id !== farmId) : [...prev, farmId]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      const data = {
        title,
        description,
        starts_at: startsAt ? new Date(startsAt).toISOString() : null,
        ends_at: endsAt ? new Date(endsAt).toISOString() : null,
        visual_theme: visualTheme,
        accent_color: accentColor,
        attached_farm_ids: selectedFarmIds,
        updated_at: new Date().toISOString()
      };

      let campaignId = editingCampaign?.id;

      if (editingCampaign) {
        const ref = doc(db, 'campaigns', editingCampaign.id);
        await updateDoc(ref, data);

        // Audit Log
        await addDoc(collection(db, 'audit_log'), {
          actor_id: adminId,
          actor_email: adminEmail,
          action: 'campaign.edit',
          target_table: 'campaigns',
          target_id: editingCampaign.id,
          before_state: { title: editingCampaign.title, status: editingCampaign.status },
          after_state: { title, ...data },
          created_at: new Date().toISOString()
        });
      } else {
        const newCamp = {
          ...data,
          status: 'draft' as const,
          created_by: adminId,
          created_at: new Date().toISOString()
        };
        const ref = await addDoc(collection(db, 'campaigns'), newCamp);
        campaignId = ref.id;

        // Audit Log
        await addDoc(collection(db, 'audit_log'), {
          actor_id: adminId,
          actor_email: adminEmail,
          action: 'campaign.create',
          target_table: 'campaigns',
          target_id: ref.id,
          before_state: null,
          after_state: newCamp,
          created_at: new Date().toISOString()
        });
      }

      // Sync farm attachments bi-directionally
      if (campaignId) {
        for (const farm of farms) {
          const isSelected = selectedFarmIds.includes(farm.id);
          const currentAttached = farm.attached_campaign_ids || [];
          if (isSelected && !currentAttached.includes(campaignId)) {
            const updated = [...currentAttached, campaignId];
            await updateDoc(doc(db, 'farms', farm.id), { attached_campaign_ids: updated });
          } else if (!isSelected && currentAttached.includes(campaignId)) {
            const updated = currentAttached.filter((id) => id !== campaignId);
            await updateDoc(doc(db, 'farms', farm.id), { attached_campaign_ids: updated });
          }
        }
      }

      setShowAddModal(false);
      onRefresh();
    } catch (err) {
      console.error('Error saving campaign:', err);
    }
  };

  // Attach an existing task to this campaign
  const handleAttachExistingTask = async () => {
    if (!selectedTaskToAddId) return;
    const campaignId = editingCampaign?.id;
    if (!campaignId) {
      alert('Please save the campaign city first to assign existing tasks.');
      return;
    }

    try {
      await updateDoc(doc(db, 'tasks', selectedTaskToAddId), {
        campaign_id: campaignId,
        updated_at: new Date().toISOString()
      });

      // Audit Log
      await addDoc(collection(db, 'audit_log'), {
        actor_id: adminId,
        actor_email: adminEmail,
        action: 'task.attach_to_campaign',
        target_table: 'tasks',
        target_id: selectedTaskToAddId,
        after_state: { campaign_id: campaignId },
        created_at: new Date().toISOString()
      });

      setSelectedTaskToAddId('');
      onRefresh();
    } catch (err) {
      console.error('Error attaching task:', err);
    }
  };

  // Detach task from campaign
  const handleDetachTask = async (taskId: string) => {
    try {
      await updateDoc(doc(db, 'tasks', taskId), {
        campaign_id: '',
        updated_at: new Date().toISOString()
      });

      await addDoc(collection(db, 'audit_log'), {
        actor_id: adminId,
        actor_email: adminEmail,
        action: 'task.detach_from_campaign',
        target_table: 'tasks',
        target_id: taskId,
        after_state: { campaign_id: '' },
        created_at: new Date().toISOString()
      });

      onRefresh();
    } catch (err) {
      console.error('Error detaching task:', err);
    }
  };

  // Permanently delete task
  const handleDeleteTaskCompletely = async (task: Task) => {
    if (!window.confirm(`Permanently delete task "${task.title}" from the database?`)) return;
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

  // Inline Create New Task directly inside Campaign Modal
  const handleCreateNewTaskInline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    const campaignId = editingCampaign?.id;
    if (!campaignId) {
      alert('Please save the campaign city first before creating embedded tasks.');
      return;
    }

    try {
      const vId = newTaskYoutubeUrl.split('v=')[1]?.split('&')[0] || 'dQw4w9WgXcQ';
      const newTaskData = {
        campaign_id: campaignId,
        farm_id: newTaskFarmId || farms[0]?.id || '',
        title: newTaskTitle,
        instructions: newTaskInstructions || 'Complete interactive task requirements.',
        reward_cents: Number(newTaskRewardCents),
        max_completions: null,
        completions_count: 0,
        status: 'published' as const,
        proof_types: ['none'],
        repeat_type: 'once' as const,
        cooldown_seconds: null,
        max_completions_per_user: null,
        expires_at: null,
        locked: false,
        verification_method: newTaskVerificationMethod,
        verification_config: {
          youtube_url: newTaskYoutubeUrl,
          video_id: vId,
          min_watch_seconds: 30,
          seek_tolerance_seconds: 3,
          focus_rule_enabled: true,
          replay_rule_enabled: false
        },
        verification_timeout_seconds: 3600,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      const ref = await addDoc(collection(db, 'tasks'), newTaskData);

      await addDoc(collection(db, 'audit_log'), {
        actor_id: adminId,
        actor_email: adminEmail,
        action: 'task.create_inline',
        target_table: 'tasks',
        target_id: ref.id,
        after_state: newTaskData,
        created_at: new Date().toISOString()
      });

      // Reset inline form
      setNewTaskTitle('');
      setNewTaskInstructions('');
      setNewTaskRewardCents(500);
      setShowCreateTaskSection(false);
      onRefresh();
    } catch (err) {
      console.error('Error creating inline task:', err);
    }
  };

  const updateStatus = async (camp: Campaign, newStatus: 'draft' | 'published' | 'paused' | 'closed') => {
    try {
      const ref = doc(db, 'campaigns', camp.id);
      await updateDoc(ref, {
        status: newStatus,
        updated_at: new Date().toISOString()
      });

      // Audit Log
      await addDoc(collection(db, 'audit_log'), {
        actor_id: adminId,
        actor_email: adminEmail,
        action: `campaign.${newStatus}`,
        target_table: 'campaigns',
        target_id: camp.id,
        before_state: { status: camp.status },
        after_state: { status: newStatus },
        created_at: new Date().toISOString()
      });

      onRefresh();
    } catch (err) {
      console.error('Error updating campaign status:', err);
    }
  };

  const handleDelete = async (camp: Campaign) => {
    if (!window.confirm(`Are you sure you want to delete campaign "${camp.title}"?`)) return;
    try {
      await deleteDoc(doc(db, 'campaigns', camp.id));

      // Audit Log
      await addDoc(collection(db, 'audit_log'), {
        actor_id: adminId,
        actor_email: adminEmail,
        action: 'campaign.delete',
        target_table: 'campaigns',
        target_id: camp.id,
        before_state: camp,
        after_state: null,
        created_at: new Date().toISOString()
      });

      onRefresh();
    } catch (err) {
      console.error('Error deleting campaign:', err);
    }
  };

  // Filter tasks belonging to current campaign
  const assignedTasks = editingCampaign
    ? tasks.filter((t) => t.campaign_id === editingCampaign.id)
    : [];

  const unassignedTasks = tasks.filter(
    (t) => !editingCampaign || t.campaign_id !== editingCampaign.id
  );

  return (
    <div className="space-y-4 p-1 font-sans" id="campaigns-view-container">
      {/* Top action header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3" id="campaigns-header-area">
        <div>
          <h1 className="text-xl font-extrabold text-gray-900 tracking-tight flex items-center space-x-2">
            <MapPin className="text-emerald-700 h-5 w-5" />
            <span>Campaign Cities</span>
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Destinations, scheduling criteria, attached farm products, and interactive tasks.
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="inline-flex items-center space-x-1.5 px-3 py-2 bg-emerald-800 text-white font-semibold text-xs rounded-xl hover:bg-emerald-900 shadow-xs transition self-start sm:self-auto cursor-pointer"
          id="create-city-btn"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Configure New City</span>
        </button>
      </div>

      {/* Campaigns Clean Minimal List View */}
      <div className="space-y-2.5" id="campaigns-catalog-section">
        <div className="flex items-center justify-between px-1" id="table-header">
          <h3 className="font-bold text-gray-800 text-xs uppercase tracking-wider">Campaign Cities Registry</h3>
          <span className="text-[11px] text-gray-400 font-mono">{campaigns.length} total</span>
        </div>

        {campaigns.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-xl p-8 text-center text-gray-400 text-xs" id="empty-campaigns-msg">
            No Campaign Cities found. Click "Configure New City" to create one.
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-2xs" id="campaigns-table-container">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 font-bold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="p-3 w-24">Status</th>
                    <th className="p-3">City / Campaign</th>
                    <th className="p-3">Theme</th>
                    <th className="p-3 text-center">Farms</th>
                    <th className="p-3 text-center">Tasks</th>
                    <th className="p-3">Schedule</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {campaigns.map((camp) => {
                    const linkedFarms = farms.filter((f) => f.attached_campaign_ids?.includes(camp.id));
                    const linkedTasks = tasks.filter((t) => t.campaign_id === camp.id);
                    return (
                      <tr
                        key={camp.id}
                        className="hover:bg-gray-50/80 transition-colors"
                        id={`row-${camp.id}`}
                      >
                        <td className="p-3">
                          <span className={`inline-flex px-2 py-0.5 rounded text-[9px] font-bold font-mono uppercase ${
                            camp.status === 'published' ? 'bg-emerald-50 text-emerald-800 border border-emerald-100' :
                            camp.status === 'paused' ? 'bg-amber-50 text-amber-800 border border-amber-100' :
                            camp.status === 'closed' ? 'bg-rose-50 text-rose-800 border border-rose-100' :
                            'bg-gray-50 text-gray-700 border border-gray-100'
                          }`}>
                            {camp.status}
                          </span>
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-gray-900 text-xs" title={camp.title}>{camp.title}</div>
                          {camp.description && (
                            <p className="text-[10px] text-gray-400 truncate max-w-xs">{camp.description}</p>
                          )}
                        </td>
                        <td className="p-3">
                          <div className="flex items-center space-x-1.5 font-medium text-gray-700 text-[11px]">
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-full border border-gray-300 shrink-0"
                              style={{ backgroundColor: camp.accent_color }}
                            />
                            <span className="uppercase text-[9.5px] font-mono text-gray-500">{camp.visual_theme}</span>
                          </div>
                        </td>
                        <td className="p-3 text-center font-bold font-mono text-gray-700 text-[11px]">
                          {linkedFarms.length}
                        </td>
                        <td className="p-3 text-center font-bold font-mono text-indigo-700 text-[11px]">
                          {linkedTasks.length}
                        </td>
                        <td className="p-3 text-[10px] text-gray-500 font-mono">
                          {camp.starts_at ? new Date(camp.starts_at).toLocaleDateString() : 'N/A'} - {camp.ends_at ? new Date(camp.ends_at).toLocaleDateString() : 'N/A'}
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end space-x-1">
                            {camp.status !== 'published' ? (
                              <button
                                onClick={() => updateStatus(camp, 'published')}
                                className="inline-flex items-center space-x-0.5 px-2 py-1 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 rounded text-[10px] font-bold border border-emerald-100 transition cursor-pointer"
                                title="Publish City"
                              >
                                <CheckCircle className="h-3 w-3" />
                                <span>Publish</span>
                              </button>
                            ) : (
                              <button
                                onClick={() => updateStatus(camp, 'paused')}
                                className="inline-flex items-center space-x-0.5 px-2 py-1 bg-amber-50 text-amber-800 hover:bg-amber-100 rounded text-[10px] font-bold border border-amber-100 transition cursor-pointer"
                                title="Pause City"
                              >
                                <PauseCircle className="h-3 w-3" />
                                <span>Pause</span>
                              </button>
                            )}
                            <button
                              onClick={() => openEditModal(camp)}
                              className="p-1 bg-gray-50 text-gray-600 hover:bg-gray-100 rounded border border-gray-200 transition cursor-pointer"
                              title="Edit specifications, farms & tasks"
                            >
                              <Edit2 className="h-3 w-3" />
                            </button>
                            <button
                              onClick={() => handleDelete(camp)}
                              className="p-1 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded border border-rose-100 transition cursor-pointer"
                              title="Remove City"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Authoring & Detailed Management Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 overflow-y-auto" id="campaign-modal">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]" id="modal-content">
            <div className="px-5 py-4 bg-emerald-900 text-white flex items-center justify-between shrink-0" id="modal-header">
              <div>
                <h3 className="font-bold text-base flex items-center space-x-2">
                  <MapPin className="h-4 w-4" />
                  <span>{editingCampaign ? 'Configure Campaign City Specifications' : 'Initialize New Campaign City'}</span>
                </h3>
                <p className="text-xs text-emerald-200 mt-0.5">Manage city specs, attached farm products, and interactive tasks.</p>
              </div>
              <button onClick={() => setShowAddModal(false)} className="text-emerald-200 hover:text-white cursor-pointer" id="close-modal-btn">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-5 overflow-y-auto flex-1" id="modal-form">
              {/* City Title */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700 uppercase">City Title / Name</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Grace Fields - Sunrise District"
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                  id="form-title"
                />
              </div>

              {/* Description */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700 uppercase">Description / Lore</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Introduce backstory or visual district lore..."
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-emerald-500 outline-none resize-none"
                  id="form-description"
                />
              </div>

              {/* Schedule Dates & Theme Settings */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" id="form-dates-and-theme">
                <div className="grid grid-cols-2 gap-2" id="form-dates-grid">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-700 uppercase flex items-center space-x-1">
                      <Calendar className="h-3 w-3 text-emerald-700" />
                      <span>Starts At</span>
                    </label>
                    <input
                      type="date"
                      value={startsAt}
                      onChange={(e) => setStartsAt(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                      id="form-starts-at"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-700 uppercase flex items-center space-x-1">
                      <Calendar className="h-3 w-3 text-emerald-700" />
                      <span>Ends At</span>
                    </label>
                    <input
                      type="date"
                      value={endsAt}
                      onChange={(e) => setEndsAt(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                      id="form-ends-at"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2" id="form-theme-grid">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-700 uppercase flex items-center space-x-1">
                      <Palette className="h-3 w-3 text-emerald-700" />
                      <span>Thematic Skin</span>
                    </label>
                    <select
                      value={visualTheme}
                      onChange={(e) => setVisualTheme(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white focus:ring-2 focus:ring-emerald-500 outline-none"
                      id="form-visual-theme"
                    >
                      <option value="default">Default Meadow</option>
                      <option value="cyberpunk">Cyberpunk Neon</option>
                      <option value="desert_oasis">Desert Oasis</option>
                      <option value="alpine_meadow">Alpine Peak</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-700 uppercase">Accent Color</label>
                    <div className="flex space-x-1.5" id="form-color-picker-container">
                      <input
                        type="color"
                        value={accentColor}
                        onChange={(e) => setAccentColor(e.target.value)}
                        className="h-8 w-10 rounded-lg border border-gray-200 cursor-pointer overflow-hidden p-0"
                        id="form-accent-color-picker"
                      />
                      <input
                        type="text"
                        maxLength={7}
                        value={accentColor}
                        onChange={(e) => setAccentColor(e.target.value)}
                        className="flex-1 px-2 py-1.5 border border-gray-200 rounded-lg text-xs font-mono outline-none focus:ring-2 focus:ring-emerald-500"
                        id="form-accent-color-hex"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* ATTACHED FARMS SECTION */}
              <div className="border border-emerald-100 bg-emerald-50/30 rounded-xl p-3.5 space-y-2.5" id="attached-farms-section">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-emerald-900 flex items-center space-x-1.5">
                    <Sprout className="h-4 w-4 text-emerald-700" />
                    <span>Attach Farm Products to this City ({selectedFarmIds.length} Selected)</span>
                  </span>
                  <span className="text-[10px] text-emerald-700 font-mono">Stock items shown inside city viewport</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-32 overflow-y-auto p-1" id="farms-checkbox-list">
                  {farms.map((f) => {
                    const isChecked = selectedFarmIds.includes(f.id);
                    return (
                      <label
                        key={f.id}
                        className={`flex items-center space-x-2 p-2 rounded-lg border text-xs cursor-pointer transition ${
                          isChecked
                            ? 'bg-emerald-100/80 border-emerald-300 text-emerald-950 font-bold'
                            : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleFarmAttachment(f.id)}
                          className="rounded text-emerald-700 focus:ring-emerald-500"
                        />
                        <span className="truncate">{f.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* TASKS MANAGEMENT SECTION INSIDE CAMPAIGN EDIT */}
              <div className="border border-indigo-100 bg-indigo-50/20 rounded-xl p-3.5 space-y-3" id="attached-tasks-section">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-indigo-950 flex items-center space-x-1.5">
                    <CheckSquare className="h-4 w-4 text-indigo-700" />
                    <span>City Interactive Tasks ({assignedTasks.length} Assigned)</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCreateTaskSection(!showCreateTaskSection)}
                    className="inline-flex items-center space-x-1 px-2.5 py-1 bg-indigo-700 text-white font-semibold text-[11px] rounded-lg hover:bg-indigo-800 transition cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    <span>{showCreateTaskSection ? 'Cancel New Task' : 'Create & Add Task'}</span>
                  </button>
                </div>

                {/* Inline Task Creator Drawer */}
                {showCreateTaskSection && (
                  <div className="bg-white border border-indigo-200 rounded-xl p-3 space-y-2.5 shadow-xs" id="inline-task-creator-form">
                    <span className="font-bold text-xs text-indigo-900 block">➕ Quick Create Task for "{title || 'this campaign'}"</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        placeholder="Task Title (e.g. Watch Cyber City Intro)"
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                        className="px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <input
                        type="number"
                        placeholder="Reward Cents (500 = 5 GEM)"
                        value={newTaskRewardCents}
                        onChange={(e) => setNewTaskRewardCents(Number(e.target.value))}
                        className="px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs font-mono outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        value={newTaskFarmId}
                        onChange={(e) => setNewTaskFarmId(e.target.value)}
                        className="px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs bg-white outline-none"
                      >
                        <option value="">Select Attached Farm Product (Optional)</option>
                        {farms.map((f) => (
                          <option key={f.id} value={f.id}>{f.title}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="YouTube URL (if video task)"
                        value={newTaskYoutubeUrl}
                        onChange={(e) => setNewTaskYoutubeUrl(e.target.value)}
                        className="px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleCreateNewTaskInline}
                      className="w-full py-1.5 bg-indigo-800 text-white text-xs font-bold rounded-lg hover:bg-indigo-900 transition cursor-pointer"
                    >
                      Save Task into City
                    </button>
                  </div>
                )}

                {/* Dropdown Menu to Select & Add Existing Tasks */}
                <div className="flex items-center space-x-2 bg-white p-2 rounded-xl border border-indigo-100" id="select-existing-task-dropdown-container">
                  <select
                    value={selectedTaskToAddId}
                    onChange={(e) => setSelectedTaskToAddId(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs bg-white outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">-- Select Existing System Task to Add to City --</option>
                    {unassignedTasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} ({formatGemAmount(t.reward_cents)}) - Currently in: {t.campaign_id || 'Global'}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAttachExistingTask}
                    disabled={!selectedTaskToAddId}
                    className="inline-flex items-center space-x-1 px-3 py-1.5 bg-indigo-700 text-white font-bold text-xs rounded-lg hover:bg-indigo-800 disabled:opacity-40 transition cursor-pointer shrink-0"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    <span>Attach Selected Task</span>
                  </button>
                </div>

                {/* Assigned Tasks List */}
                {assignedTasks.length === 0 ? (
                  <div className="text-center py-3 bg-white/60 border border-indigo-100/50 rounded-xl text-xs text-gray-400">
                    No tasks currently attached to this Campaign City. Select or create one above!
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1" id="assigned-tasks-list">
                    {assignedTasks.map((task) => (
                      <div
                        key={task.id}
                        className="flex items-center justify-between p-2 bg-white rounded-lg border border-gray-200 text-xs shadow-2xs"
                      >
                        <div className="flex items-center space-x-2 truncate max-w-[70%]">
                          <CheckSquare className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                          <span className="font-bold text-gray-800 truncate">{task.title}</span>
                          <span className="text-[10px] text-emerald-700 font-mono bg-emerald-50 px-1 py-0.2 rounded border border-emerald-100 shrink-0">
                            {formatGemAmount(task.reward_cents)}
                          </span>
                        </div>

                        <div className="flex items-center space-x-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setTaskToEdit(task);
                              setShowTaskModal(true);
                            }}
                            className="inline-flex items-center space-x-0.5 px-2 py-1 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 rounded text-[10px] font-bold border border-indigo-100 cursor-pointer"
                            title="Edit task specifications and activities"
                          >
                            <Edit2 className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDetachTask(task.id)}
                            className="inline-flex items-center space-x-0.5 px-2 py-1 bg-amber-50 text-amber-800 hover:bg-amber-100 rounded text-[10px] font-bold border border-amber-100 cursor-pointer"
                            title="Unlink task from this campaign"
                          >
                            <Unlink className="h-3 w-3" />
                            <span>Detach</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTaskCompletely(task)}
                            className="p-1 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded border border-rose-100 cursor-pointer"
                            title="Permanently Delete Task"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Form Action Buttons */}
              <div className="pt-3 border-t border-gray-100 flex items-center justify-end space-x-3 shrink-0" id="form-actions">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-gray-700 text-xs font-semibold hover:bg-gray-50 transition cursor-pointer"
                  id="cancel-modal-btn"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold hover:bg-emerald-900 transition shadow-xs cursor-pointer"
                  id="save-campaign-btn"
                >
                  {editingCampaign ? 'Update City Settings & Attachments' : 'Initialize Destination'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Task Edit & Authoring Modal */}
      <TaskEditModal
        isOpen={showTaskModal}
        onClose={() => {
          setShowTaskModal(false);
          setTaskToEdit(null);
        }}
        task={taskToEdit}
        farms={farms}
        campaigns={campaigns}
        defaultCampaignId={editingCampaign?.id}
        onRefresh={onRefresh}
        adminId={adminId}
        adminEmail={adminEmail}
      />
    </div>
  );
}
