import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, doc, addDoc, updateDoc, deleteDoc, onSnapshot } from 'firebase/firestore';
import { Task, Farm, Campaign, TaskActivity } from '../types';
import RealVideoPicker, { SyncedVideoItem } from './RealVideoPicker';
import { formatGemAmount } from '../utils/formatters';
import {
  X, Plus, Trash2, Youtube, Video, CheckSquare, Sprout, MapPin, Play,
  ExternalLink, FileText, AlertCircle, Shield, Clock, ThumbsUp, MessageSquare, ChevronDown
} from 'lucide-react';

interface TaskEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: Task | null; // null for creating new
  farms: Farm[];
  campaigns: Campaign[];
  defaultFarmId?: string;
  defaultCampaignId?: string;
  onRefresh: () => void;
  adminId: string;
  adminEmail: string;
}

export default function TaskEditModal({
  isOpen,
  onClose,
  task,
  farms,
  campaigns,
  defaultFarmId = '',
  defaultCampaignId = '',
  onRefresh,
  adminId,
  adminEmail
}: TaskEditModalProps) {
  // Form states
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [rewardCents, setRewardCents] = useState(500);
  const [status, setStatus] = useState<'draft' | 'published' | 'paused' | 'closed'>('published');
  const [farmId, setFarmId] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [repeatType, setRepeatType] = useState<'once' | 'daily' | 'cooldown'>('once');
  const [cooldownSeconds, setCooldownSeconds] = useState<number | ''>('');
  const [verificationMethod, setVerificationMethod] = useState<'webhook' | 'sdk_event' | 'pixel' | 'manual'>('webhook');

  // Video verification config
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [videoId, setVideoId] = useState('');
  const [minWatchSeconds, setMinWatchSeconds] = useState(30);

  // Activities array
  const [activities, setActivities] = useState<TaskActivity[]>([]);

  // Video picker modal & channel dropdown
  const [showVideoPicker, setShowVideoPicker] = useState(false);
  const [activeActivityIndex, setActiveActivityIndex] = useState<number | null>(null);
  const [availableChannels, setAvailableChannels] = useState<string[]>([]);
  const [pickerChannelFilter, setPickerChannelFilter] = useState<string>('all');

  useEffect(() => {
    if (!isOpen) return;
    const unsub = onSnapshot(collection(db, 'youtube_videos'), (snap) => {
      const channelsSet = new Set<string>();
      snap.docs.forEach((d) => {
        const data = d.data();
        if (data.channel_title) {
          channelsSet.add(data.channel_title);
        }
      });
      setAvailableChannels(Array.from(channelsSet).filter(Boolean).sort());
    });
    return () => unsub();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    if (task) {
      setTitle(task.title || '');
      setInstructions(task.instructions || '');
      setRewardCents(task.reward_cents || 500);
      setStatus(task.status || 'published');
      setFarmId(task.farm_id || farms[0]?.id || '');
      setCampaignId(task.campaign_id || campaigns[0]?.id || '');
      setRepeatType(task.repeat_type || 'once');
      setCooldownSeconds(task.cooldown_seconds || '');
      setVerificationMethod(task.verification_method || 'webhook');

      const vc = task.verification_config || {};
      setYoutubeUrl(vc.youtube_url || '');
      setVideoId(vc.video_id || '');
      setMinWatchSeconds(vc.min_watch_seconds || 30);

      // Activities
      if (task.activities && task.activities.length > 0) {
        setActivities(task.activities);
      } else if (vc.youtube_url || vc.video_id) {
        // Construct default watch video activity
        setActivities([
          {
            id: `act_${Date.now()}`,
            type: 'watch_video',
            title: task.title || 'Watch Video Activity',
            description: 'Watch video for full verification',
            youtube_url: vc.youtube_url,
            video_id: vc.video_id,
            min_watch_seconds: vc.min_watch_seconds || 30
          }
        ]);
      } else {
        setActivities([]);
      }
    } else {
      // New task
      setTitle('');
      setInstructions('Complete interactive task requirements.');
      setRewardCents(500);
      setStatus('published');
      setFarmId(defaultFarmId || farms[0]?.id || '');
      setCampaignId(defaultCampaignId || campaigns[0]?.id || '');
      setRepeatType('once');
      setCooldownSeconds('');
      setVerificationMethod('webhook');
      setYoutubeUrl('');
      setVideoId('');
      setMinWatchSeconds(30);
      setActivities([]);
    }
  }, [isOpen, task, defaultFarmId, defaultCampaignId, farms, campaigns]);

  if (!isOpen) return null;

  // Add activity
  const handleAddActivity = (type: TaskActivity['type']) => {
    const newAct: TaskActivity = {
      id: `act_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      type,
      title:
        type === 'watch_video'
          ? 'Watch Channel Video'
          : type === 'like_video'
          ? 'Like Video'
          : type === 'comment_video'
          ? 'Leave Comment on Video'
          : type === 'submit_proof'
          ? 'Submit Proof Screenshot or Notes'
          : type === 'visit_link'
          ? 'Visit External Link'
          : 'Custom Action',
      description: '',
      min_watch_seconds: 30
    };
    setActivities([...activities, newAct]);
  };

  const handleUpdateActivity = (index: number, fields: Partial<TaskActivity>) => {
    setActivities((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], ...fields };
      return copy;
    });
  };

  const handleRemoveActivity = (index: number) => {
    setActivities((prev) => prev.filter((_, i) => i !== index));
  };

  // Video Picker result
  const handleVideoPicked = (selectedVideos: SyncedVideoItem[]) => {
    if (selectedVideos.length === 0) return;
    const v = selectedVideos[0];

    if (activeActivityIndex !== null && activities[activeActivityIndex]) {
      handleUpdateActivity(activeActivityIndex, {
        title: v.title,
        youtube_url: v.canonical_url,
        video_id: v.video_id,
        thumbnail_url: v.thumbnails?.medium?.url || v.thumbnails?.default?.url,
        min_watch_seconds: v.duration_seconds || 30
      });
      setActiveActivityIndex(null);
    } else {
      // Also update top level video config & title if empty
      setYoutubeUrl(v.canonical_url);
      setVideoId(v.video_id);
      setMinWatchSeconds(v.duration_seconds || 30);
      if (!title) setTitle(v.title);

      // Add as watch_video activity
      setActivities((prev) => [
        ...prev,
        {
          id: `act_${Date.now()}`,
          type: 'watch_video',
          title: v.title,
          youtube_url: v.canonical_url,
          video_id: v.video_id,
          thumbnail_url: v.thumbnails?.medium?.url || v.thumbnails?.default?.url,
          min_watch_seconds: v.duration_seconds || 30
        }
      ]);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !farmId) {
      alert('Please provide a task title and select an attached Farm.');
      return;
    }

    const firstVideoActivity = activities.find((a) => a.type === 'watch_video' && (a.video_id || a.youtube_url));
    const finalYoutubeUrl = firstVideoActivity?.youtube_url || youtubeUrl;
    const finalVideoId =
      firstVideoActivity?.video_id ||
      videoId ||
      (finalYoutubeUrl ? finalYoutubeUrl.split('v=')[1]?.split('&')[0] : '');

    const config = {
      youtube_url: finalYoutubeUrl || '',
      video_id: finalVideoId || '',
      min_watch_seconds: Number(firstVideoActivity?.min_watch_seconds || minWatchSeconds || 30),
      seek_tolerance_seconds: 3,
      focus_rule_enabled: true,
      replay_rule_enabled: false,
      shared_secret: task?.verification_config?.shared_secret || `sec_tok_${Math.floor(Math.random() * 899999 + 100000)}`
    };

    const payload = {
      campaign_id: campaignId || 'global',
      farm_id: farmId,
      title: title.trim(),
      instructions: instructions || 'Complete interactive task requirements.',
      reward_cents: Number(rewardCents),
      max_completions: task?.max_completions ?? null,
      completions_count: task?.completions_count ?? 0,
      status,
      proof_types: activities.some((a) => a.type === 'submit_proof') ? ['text', 'link'] : ['none'],
      repeat_type: repeatType,
      cooldown_seconds: repeatType === 'cooldown' && cooldownSeconds ? Number(cooldownSeconds) : null,
      max_completions_per_user: task?.max_completions_per_user ?? null,
      expires_at: task?.expires_at ?? null,
      locked: task?.locked ?? false,
      verification_method: verificationMethod,
      verification_config: config,
      activities,
      verification_timeout_seconds: 3600,
      updated_at: new Date().toISOString()
    };

    try {
      if (task?.id) {
        await updateDoc(doc(db, 'tasks', task.id), payload);
        await addDoc(collection(db, 'audit_log'), {
          actor_id: adminId,
          actor_email: adminEmail,
          action: 'task.edit',
          target_table: 'tasks',
          target_id: task.id,
          before_state: { title: task.title, reward_cents: task.reward_cents },
          after_state: payload,
          created_at: new Date().toISOString()
        });
      } else {
        const newTask = {
          ...payload,
          current_version: 1,
          created_at: new Date().toISOString()
        };
        const ref = await addDoc(collection(db, 'tasks'), newTask);
        await addDoc(collection(db, 'audit_log'), {
          actor_id: adminId,
          actor_email: adminEmail,
          action: 'task.create',
          target_table: 'tasks',
          target_id: ref.id,
          after_state: newTask,
          created_at: new Date().toISOString()
        });
      }

      onRefresh();
      onClose();
    } catch (err: any) {
      console.error('Error saving task:', err);
      alert('Error saving task: ' + err.message);
    }
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 overflow-y-auto">
        <div className="bg-white dark:bg-gray-900 rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] border border-gray-200 dark:border-gray-800">
          {/* Modal Header */}
          <div className="px-6 py-4 bg-indigo-950 text-white flex items-center justify-between shrink-0">
            <div className="flex items-center space-x-2">
              <CheckSquare className="h-5 w-5 text-indigo-300" />
              <h3 className="font-bold text-base">
                {task ? `Edit Task - ${task.title}` : 'Author & Build Task'}
              </h3>
            </div>
            <button onClick={onClose} className="text-indigo-200 hover:text-white cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSave} className="p-6 space-y-5 overflow-y-auto flex-1 text-xs">
            {/* Title & Reward */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="font-bold text-gray-700 dark:text-gray-300 uppercase">Task Title / Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Daily Community Reflection & Video Activity"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 dark:bg-gray-800 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-gray-300 uppercase">Reward (GEM Cents)</label>
                <div className="flex items-center space-x-1">
                  <input
                    type="number"
                    required
                    min={1}
                    value={rewardCents}
                    onChange={(e) => setRewardCents(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 dark:bg-gray-800 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-mono font-bold"
                  />
                  <span className="text-emerald-600 dark:text-emerald-400 font-mono font-bold text-xs shrink-0">
                    ({formatGemAmount(rewardCents)})
                  </span>
                </div>
              </div>
            </div>

            {/* Instructions */}
            <div className="space-y-1">
              <label className="font-bold text-gray-700 dark:text-gray-300 uppercase">Task Instructions & Goal</label>
              <textarea
                rows={2}
                placeholder="Specify what user must do to complete this task and earn GEM reward..."
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 dark:bg-gray-800 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
            </div>

            {/* Farm & Campaign Assignments */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-gray-50 dark:bg-gray-800/40 p-3 rounded-2xl border border-gray-150 dark:border-gray-700">
              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-gray-300 uppercase flex items-center space-x-1">
                  <Sprout className="h-3.5 w-3.5 text-amber-600" />
                  <span>Attached Farm Product</span>
                </label>
                <select
                  value={farmId}
                  onChange={(e) => setFarmId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 dark:bg-gray-800 rounded-xl outline-none bg-white font-medium"
                >
                  <option value="">-- Select Farm --</option>
                  {farms.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.title} ({(f.gem_price / 100).toFixed(2)} GEM)
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-gray-300 uppercase flex items-center space-x-1">
                  <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Campaign City</span>
                </label>
                <select
                  value={campaignId}
                  onChange={(e) => setCampaignId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 dark:bg-gray-800 rounded-xl outline-none bg-white font-medium"
                >
                  <option value="">Global / Unassigned</option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Status & Repeat Rules */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-gray-300 uppercase">Lifecycle Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 dark:bg-gray-800 rounded-xl outline-none bg-white font-medium"
                >
                  <option value="published">Published (Active)</option>
                  <option value="draft">Draft (Hidden)</option>
                  <option value="paused">Paused</option>
                  <option value="closed">Closed</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-gray-300 uppercase">Repeat Requirement</label>
                <select
                  value={repeatType}
                  onChange={(e) => setRepeatType(e.target.value as any)}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 dark:bg-gray-800 rounded-xl outline-none bg-white font-medium"
                >
                  <option value="once">Once Only</option>
                  <option value="daily">Daily Reset</option>
                  <option value="cooldown">Cooldown Timer</option>
                </select>
              </div>
            </div>

            {/* ACTIVITIES MANAGER SECTION */}
            <div className="border border-indigo-200 dark:border-indigo-900 bg-indigo-50/30 dark:bg-indigo-950/20 p-4 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-xs text-indigo-950 dark:text-indigo-200 uppercase tracking-wider flex items-center space-x-1.5">
                    <Video className="h-4 w-4 text-red-600" />
                    <span>Task Activities ({activities.length})</span>
                  </h4>
                  <p className="text-[10px] text-gray-500">
                    A task can include videos from YouTube channels, proof submissions, or web links.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveActivityIndex(null);
                    setShowVideoPicker(true);
                  }}
                  className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold text-xs transition flex items-center space-x-1 cursor-pointer"
                >
                  <Youtube className="h-3.5 w-3.5" />
                  <span>Pick Video from Channel</span>
                </button>
              </div>

              {/* Add activity buttons */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleAddActivity('watch_video')}
                  className="px-2.5 py-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition flex items-center space-x-1 text-gray-700 dark:text-gray-200"
                >
                  <Play className="h-3 w-3 text-red-500 fill-red-500" />
                  <span>+ Watch Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddActivity('like_video')}
                  className="px-2.5 py-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition flex items-center space-x-1 text-gray-700 dark:text-gray-200"
                >
                  <ThumbsUp className="h-3 w-3 text-blue-500" />
                  <span>+ Like Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddActivity('comment_video')}
                  className="px-2.5 py-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition flex items-center space-x-1 text-gray-700 dark:text-gray-200"
                >
                  <MessageSquare className="h-3 w-3 text-emerald-500" />
                  <span>+ Comment</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddActivity('submit_proof')}
                  className="px-2.5 py-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition flex items-center space-x-1 text-gray-700 dark:text-gray-200"
                >
                  <FileText className="h-3 w-3 text-amber-500" />
                  <span>+ Submit Proof</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddActivity('visit_link')}
                  className="px-2.5 py-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition flex items-center space-x-1 text-gray-700 dark:text-gray-200"
                >
                  <ExternalLink className="h-3 w-3 text-indigo-500" />
                  <span>+ Visit Link</span>
                </button>
              </div>

              {/* List of current activities */}
              {activities.length === 0 ? (
                <div className="py-4 text-center bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-400 text-xs italic">
                  No activities added yet. Click "Pick Video from Channel" or select an activity type above.
                </div>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {activities.map((act, idx) => (
                    <div
                      key={act.id || idx}
                      className="p-3 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span className="p-1 rounded bg-indigo-50 text-indigo-700 font-bold font-mono text-[10px]">
                            Step {idx + 1}
                          </span>
                          <span className="font-bold text-gray-800 dark:text-gray-200 capitalize">
                            {act.type.replace('_', ' ')}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveActivity(idx)}
                          className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                          title="Remove Activity"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Video activity detail fields */}
                      {act.type === 'watch_video' && (
                        <div className="space-y-2">
                          <div className="flex gap-2 items-center">
                            {act.thumbnail_url && (
                              <img src={act.thumbnail_url} alt="" className="w-12 h-8 rounded object-cover border shrink-0" referrerPolicy="no-referrer" />
                            )}
                            <input
                              type="text"
                              value={act.title}
                              onChange={(e) => handleUpdateActivity(idx, { title: e.target.value })}
                              placeholder="Activity Title (e.g., Watch Full Video)"
                              className="flex-1 px-2.5 py-1 border border-gray-200 dark:border-gray-700 dark:bg-gray-900 rounded-lg outline-none font-medium text-xs"
                            />
                            
                            {/* Real-time Channel Dropdown Menu */}
                            <select
                              onChange={(e) => {
                                const ch = e.target.value;
                                if (ch) {
                                  setActiveActivityIndex(idx);
                                  setPickerChannelFilter(ch);
                                  setShowVideoPicker(true);
                                }
                              }}
                              className="px-2 py-1 bg-red-50 hover:bg-red-100 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 font-bold rounded-lg text-xs outline-none cursor-pointer"
                            >
                              <option value="">Select Channel Video...</option>
                              {availableChannels.map((ch) => (
                                <option key={ch} value={ch}>
                                  📺 {ch}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={act.youtube_url || ''}
                              onChange={(e) => handleUpdateActivity(idx, { youtube_url: e.target.value })}
                              placeholder="YouTube Video URL"
                              className="px-2.5 py-1 border border-gray-200 dark:border-gray-700 dark:bg-gray-900 rounded-lg outline-none"
                            />
                            <div className="flex items-center space-x-1">
                              <span className="text-[10px] text-gray-400 shrink-0">Min Watch:</span>
                              <input
                                type="number"
                                min={1}
                                value={act.min_watch_seconds || 30}
                                onChange={(e) => handleUpdateActivity(idx, { min_watch_seconds: Number(e.target.value) })}
                                className="w-20 px-2 py-1 border border-gray-200 dark:border-gray-700 dark:bg-gray-900 rounded-lg outline-none font-mono"
                              />
                              <span className="text-[10px] text-gray-400">sec</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Like Video fields */}
                      {act.type === 'like_video' && (
                        <div className="space-y-2">
                          <div className="flex gap-2 items-center">
                            <input
                              type="text"
                              value={act.title}
                              onChange={(e) => handleUpdateActivity(idx, { title: e.target.value })}
                              placeholder="Activity Title (e.g., Like YouTube Video)"
                              className="flex-1 px-2.5 py-1 border border-gray-200 dark:border-gray-700 dark:bg-gray-900 rounded-lg outline-none font-medium text-xs"
                            />
                            
                            {/* Real-time Channel Dropdown Menu */}
                            <select
                              onChange={(e) => {
                                const ch = e.target.value;
                                if (ch) {
                                  setActiveActivityIndex(idx);
                                  setPickerChannelFilter(ch);
                                  setShowVideoPicker(true);
                                }
                              }}
                              className="px-2 py-1 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-bold rounded-lg text-xs outline-none cursor-pointer"
                            >
                              <option value="">Select Channel Video...</option>
                              {availableChannels.map((ch) => (
                                <option key={ch} value={ch}>
                                  📺 {ch}
                                </option>
                              ))}
                            </select>
                          </div>

                          <input
                            type="text"
                            value={act.youtube_url || ''}
                            onChange={(e) => handleUpdateActivity(idx, { youtube_url: e.target.value })}
                            placeholder="Target Video URL for Like"
                            className="w-full px-2.5 py-1 border border-gray-200 dark:border-gray-700 dark:bg-gray-900 rounded-lg outline-none"
                          />
                        </div>
                      )}

                      {/* Comment Video fields */}
                      {act.type === 'comment_video' && (
                        <div className="space-y-2">
                          <div className="flex gap-2 items-center">
                            <input
                              type="text"
                              value={act.title}
                              onChange={(e) => handleUpdateActivity(idx, { title: e.target.value })}
                              placeholder="Activity Title (e.g., Comment on Video)"
                              className="flex-1 px-2.5 py-1 border border-gray-200 dark:border-gray-700 dark:bg-gray-900 rounded-lg outline-none font-medium text-xs"
                            />
                            
                            {/* Real-time Channel Dropdown Menu */}
                            <select
                              onChange={(e) => {
                                const ch = e.target.value;
                                if (ch) {
                                  setActiveActivityIndex(idx);
                                  setPickerChannelFilter(ch);
                                  setShowVideoPicker(true);
                                }
                              }}
                              className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-bold rounded-lg text-xs outline-none cursor-pointer"
                            >
                              <option value="">Select Channel Video...</option>
                              {availableChannels.map((ch) => (
                                <option key={ch} value={ch}>
                                  📺 {ch}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={act.youtube_url || ''}
                              onChange={(e) => handleUpdateActivity(idx, { youtube_url: e.target.value })}
                              placeholder="Target Video URL"
                              className="px-2.5 py-1 border border-gray-200 dark:border-gray-700 dark:bg-gray-900 rounded-lg outline-none"
                            />
                            <input
                              type="text"
                              value={act.description || ''}
                              onChange={(e) => handleUpdateActivity(idx, { description: e.target.value })}
                              placeholder="Required comment keywords (e.g., #RewardFarm)"
                              className="px-2.5 py-1 border border-gray-200 dark:border-gray-700 dark:bg-gray-900 rounded-lg outline-none"
                            />
                          </div>
                        </div>
                      )}

                      {/* Proof submission fields */}
                      {act.type === 'submit_proof' && (
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={act.title}
                            onChange={(e) => handleUpdateActivity(idx, { title: e.target.value })}
                            placeholder="Proof Instruction"
                            className="px-2.5 py-1 border border-gray-200 dark:border-gray-700 dark:bg-gray-900 rounded-lg outline-none font-medium"
                          />
                          <select
                            value={act.proof_type || 'text'}
                            onChange={(e) => handleUpdateActivity(idx, { proof_type: e.target.value as any })}
                            className="px-2.5 py-1 border border-gray-200 dark:border-gray-700 dark:bg-gray-900 rounded-lg outline-none bg-white font-medium"
                          >
                            <option value="text">Text Notes</option>
                            <option value="screenshot">Screenshot Upload</option>
                            <option value="link">URL / Link Submission</option>
                          </select>
                        </div>
                      )}

                      {/* External Link fields */}
                      {act.type === 'visit_link' && (
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={act.title}
                            onChange={(e) => handleUpdateActivity(idx, { title: e.target.value })}
                            placeholder="Link Title"
                            className="px-2.5 py-1 border border-gray-200 dark:border-gray-700 dark:bg-gray-900 rounded-lg outline-none font-medium"
                          />
                          <input
                            type="text"
                            value={act.external_url || ''}
                            onChange={(e) => handleUpdateActivity(idx, { external_url: e.target.value })}
                            placeholder="https://..."
                            className="px-2.5 py-1 border border-gray-200 dark:border-gray-700 dark:bg-gray-900 rounded-lg outline-none"
                          />
                        </div>
                      )}

                      {/* Custom Action fields */}
                      {act.type === 'custom' && (
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={act.title}
                            onChange={(e) => handleUpdateActivity(idx, { title: e.target.value })}
                            placeholder="Custom Action Title"
                            className="px-2.5 py-1 border border-gray-200 dark:border-gray-700 dark:bg-gray-900 rounded-lg outline-none font-medium"
                          />
                          <input
                            type="text"
                            value={act.description || ''}
                            onChange={(e) => handleUpdateActivity(idx, { description: e.target.value })}
                            placeholder="Action Instructions or Requirements"
                            className="px-2.5 py-1 border border-gray-200 dark:border-gray-700 dark:bg-gray-900 rounded-lg outline-none"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="pt-3 border-t border-gray-200 dark:border-gray-800 flex items-center justify-end space-x-3 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-semibold hover:bg-gray-100 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition shadow-sm cursor-pointer"
              >
                {task ? 'Save Task Changes' : 'Create & Publish Task'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Real Channel Video Selector Modal */}
      <RealVideoPicker
        isOpen={showVideoPicker}
        onClose={() => {
          setShowVideoPicker(false);
          setActiveActivityIndex(null);
        }}
        onSelectVideos={handleVideoPicked}
        multiSelect={false}
        title="Select Real Video from Synced YouTube Library"
        initialChannelFilter={pickerChannelFilter}
      />
    </>
  );
}
