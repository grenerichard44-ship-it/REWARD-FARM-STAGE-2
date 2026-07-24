import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, getDocs, doc, getDoc, setDoc, updateDoc, deleteDoc, onSnapshot } from 'firebase/firestore';
import { Campaign, Farm } from '../types';
import { formatGemAmount } from '../utils/formatters';
import { 
  Youtube, Search, Filter, RefreshCw, Eye, EyeOff, Edit3, PlusCircle, 
  ExternalLink, Calendar, CheckSquare, Square, Archive, CheckCircle, 
  MapPin, Sprout, Clock, ThumbsUp, MessageSquare, ChevronLeft, ChevronRight, AlertCircle, Info, Trash2,
  ChevronDown, ChevronUp, Play, List
} from 'lucide-react';
import YouTubePlaylistWebView from './YouTubePlaylistWebView';

interface YouTubeVideo {
  id: string;
  video_id: string;
  canonical_url: string;
  title: string;
  description: string;
  published_at: string;
  duration_seconds: number;
  video_type: 'video' | 'short' | 'live' | 'replay';
  status: 'available' | 'unavailable';
  channel_id: string;
  channel_title: string;
  thumbnails: {
    default?: { url: string };
    medium?: { url: string };
    high?: { url: string };
  };
  view_count: number;
  like_count: number;
  comment_count: number;
  last_sync_at: string;
  is_hidden: boolean;
  attached_farm_ids: string[];
  attached_campaign_ids: string[];
  custom_title?: string | null;
  custom_reward_cents?: number | null;
  custom_instructions?: string | null;
}

interface SyncState {
  last_sync_at: string | null;
  status: string;
  imported_count: number;
  updated_count: number;
  skipped_count: number;
  failed_count: number;
  backup_mode?: boolean;
  error_message?: string | null;
}

interface YouTubeLibraryViewProps {
  campaigns: Campaign[];
  farms: Farm[];
  onRefreshCampaignsAndFarms: () => void;
  adminId: string;
  adminEmail: string;
}

export default function YouTubeLibraryView({
  campaigns,
  farms,
  onRefreshCampaignsAndFarms,
  adminId,
  adminEmail
}: YouTubeLibraryViewProps) {
  // Main states
  const [videos, setVideos] = useState<YouTubeVideo[]>([]);
  const [syncState, setSyncState] = useState<SyncState | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [selectedVideoIds, setSelectedVideoIds] = useState<string[]>([]);

  // Unified Sync Engine States
  type SyncMode = 'link' | 'bulk_links' | 'channel' | 'bulk_channels';
  const [syncMode, setSyncMode] = useState<SyncMode>('channel');
  const [syncInput, setSyncInput] = useState('');
  const [collapsedChannels, setCollapsedChannels] = useState<Record<string, boolean>>({});

  // View Mode: 'playlist' (YouTube Playlist Drawer WebView) or 'table' (Admin Table)
  const [viewMode, setViewMode] = useState<'playlist' | 'table'>('playlist');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  // Modals / Panels
  const [editingVideo, setEditingVideo] = useState<YouTubeVideo | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showBulkAssignModal, setShowBulkAssignModal] = useState(false);
  const [showCreateTaskModal, setShowCreateTaskModal] = useState(false);
  const [showWebViewModal, setShowWebViewModal] = useState(false);
  const [webViewVideos, setWebViewVideos] = useState<YouTubeVideo[]>([]);
  const [webViewTitle, setWebViewTitle] = useState('');
  const [webViewChannel, setWebViewChannel] = useState('');

  // Edit fields
  const [editTitle, setEditTitle] = useState('');
  const [editReward, setEditReward] = useState('');
  const [editInstructions, setEditInstructions] = useState('');
  const [editIsHidden, setEditIsHidden] = useState(false);

  // Assignment states
  const [assignFarms, setAssignFarms] = useState<string[]>([]);
  const [assignCampaigns, setAssignCampaigns] = useState<string[]>([]);

  // Task creation states
  const [taskCampaign, setTaskCampaign] = useState('');
  const [taskFarm, setTaskFarm] = useState('');
  const [taskReward, setTaskReward] = useState('500');
  const [taskInstructions, setTaskInstructions] = useState('');

  // Compute unique channels dynamically from synced videos
  const uniqueChannels = React.useMemo(() => {
    const channelMap: Record<string, { name: string; count: number }> = {};
    videos.forEach(v => {
      const name = v.channel_title || (v.channel_id === 'imported' ? 'Direct / Custom Imports' : v.channel_id) || 'Uncategorized Channel';
      if (!channelMap[name]) {
        channelMap[name] = { name, count: 0 };
      }
      channelMap[name].count += 1;
    });
    return Object.values(channelMap).sort((a, b) => a.name.localeCompare(b.name));
  }, [videos]);

  // Real-time Firestore subscriptions for automatic live video & sync updates
  useEffect(() => {
    setLoading(true);

    const unsubSyncState = onSnapshot(doc(db, 'youtube_sync_state', 'main'), (snap) => {
      if (snap.exists()) {
        setSyncState(snap.data() as SyncState);
      }
    }, (err) => {
      console.error('Error listening to youtube_sync_state:', err);
    });

    const unsubVideos = onSnapshot(collection(db, 'youtube_videos'), (snap) => {
      const videoList: YouTubeVideo[] = [];
      snap.docs.forEach((d) => {
        const data = d.data();
        videoList.push({ id: d.id, ...data } as YouTubeVideo);
      });

      videoList.sort((a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime());
      setVideos(videoList);
      setLoading(false);
    }, (err) => {
      console.error('Error listening to youtube_videos:', err);
      setLoading(false);
    });

    return () => {
      unsubSyncState();
      unsubVideos();
    };
  }, []);

  const handleDeleteVideo = async (videoId: string) => {
    if (!window.confirm('Are you sure you want to delete this video from the library?')) return;
    try {
      await deleteDoc(doc(db, 'youtube_videos', videoId));
    } catch (err: any) {
      alert('Error deleting video: ' + err.message);
    }
  };

  const handlePurgeAllVideos = async () => {
    if (!window.confirm('Delete ALL videos from the YouTube library in Firestore?')) return;
    try {
      const snap = await getDocs(collection(db, 'youtube_videos'));
      for (const d of snap.docs) {
        await deleteDoc(doc(db, 'youtube_videos', d.id));
      }
      alert('All videos deleted from library.');
    } catch (err: any) {
      alert('Error purging videos: ' + err.message);
    }
  };

  const toggleChannelCollapse = (channelName: string) => {
    setCollapsedChannels(prev => ({
      ...prev,
      [channelName]: !prev[channelName]
    }));
  };

  // Unified Sync Handler with Smart Mode Auto-Detection
  const handleSync = async () => {
    if (!syncInput.trim()) return;
    setSyncing(true);
    try {
      const rawInput = syncInput.trim();
      let detectedMode = syncMode;

      // Smart auto-detect sync mode based on input format
      const hasMultiple = rawInput.includes(',') || rawInput.includes('\n') || rawInput.includes(';');
      const isVideoUrlOrId = rawInput.includes('youtube.com') || rawInput.includes('youtu.be') || rawInput.includes('/watch') || rawInput.includes('/shorts/') || /^[a-zA-Z0-9_-]{11}$/.test(rawInput);
      
      if (isVideoUrlOrId) {
        detectedMode = hasMultiple ? 'bulk_links' : 'link';
      } else if (rawInput.startsWith('@') || rawInput.toLowerCase().includes('channel/')) {
        detectedMode = hasMultiple ? 'bulk_channels' : 'channel';
      } else if (hasMultiple) {
        detectedMode = 'bulk_channels';
      }

      const res = await fetch('/api/v1/admin/youtube/sync', { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: detectedMode, input: rawInput })
      });
      const data = await res.json();
      if (res.ok && data.success && data.videos) {
        let imported_count = 0;
        let updated_count = 0;
        const timestamp = new Date().toISOString();

        for (const v of data.videos) {
          const docRef = doc(db, 'youtube_videos', v.id);
          const existingSnap = await getDoc(docRef);
          if (existingSnap.exists()) {
            const existing = existingSnap.data();
            await setDoc(docRef, {
              ...v,
              published_at: existing.published_at || v.published_at,
              attached_farm_ids: existing.attached_farm_ids || [],
              attached_campaign_ids: existing.attached_campaign_ids || [],
              custom_title: existing.custom_title || null,
              custom_reward_cents: existing.custom_reward_cents || null,
              custom_instructions: existing.custom_instructions || null,
              is_hidden: existing.is_hidden || false,
            }, { merge: true });
            updated_count++;
          } else {
            await setDoc(docRef, {
              ...v,
              attached_farm_ids: [],
              attached_campaign_ids: [],
              custom_title: null,
              custom_reward_cents: null,
              custom_instructions: null,
              is_hidden: false
            });
            imported_count++;
          }
        }

        const syncStateObj = {
          id: 'main',
          last_sync_at: timestamp,
          status: 'success',
          imported_count,
          updated_count,
          skipped_count: 0,
          failed_count: 0,
          backup_mode: false,
          error_message: null
        };
        await setDoc(doc(db, 'youtube_sync_state', 'main'), syncStateObj);
        setSyncState(syncStateObj);
        onRefreshCampaignsAndFarms();
      } else {
        alert(data.error || 'Failed to sync YouTube data');
      }
    } catch (err: any) {
      console.error('Error syncing YouTube data:', err);
      alert('Error syncing YouTube data: ' + err.message);
    } finally {
      setSyncing(false);
    }
  };

  // Resync a single video (Keyless)
  const handleResyncSingle = async (videoId: string) => {
    try {
      const res = await fetch('/api/v1/admin/youtube/resync-single', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoId })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.video) {
          await updateDoc(doc(db, 'youtube_videos', videoId), data.video);
        }
      }
    } catch (err) {
      console.error('Error resyncing single item:', err);
    }
  };

  // Toggle hide / unhide single video
  const handleToggleHide = async (video: YouTubeVideo) => {
    try {
      await updateDoc(doc(db, 'youtube_videos', video.id), {
        is_hidden: !video.is_hidden
      });
    } catch (err) {
      console.error('Error toggling hide state:', err);
    }
  };

  // Delete single video from library (already defined above)

  // Bulk delete selected videos
  const handleBulkDelete = async () => {
    if (selectedVideoIds.length === 0) return;
    if (!window.confirm(`Are you sure you want to delete ${selectedVideoIds.length} selected videos from the library?`)) return;
    try {
      for (const vidId of selectedVideoIds) {
        await deleteDoc(doc(db, 'youtube_videos', vidId));
      }
      setSelectedVideoIds([]);
    } catch (err) {
      console.error('Error bulk deleting videos:', err);
    }
  };

  // Save single edited metadata
  const handleSaveVideoMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVideo) return;

    try {
      await updateDoc(doc(db, 'youtube_videos', editingVideo.id), {
        custom_title: editTitle || null,
        custom_reward_cents: editReward ? parseInt(editReward, 10) : null,
        custom_instructions: editInstructions || null,
        is_hidden: editIsHidden
      });
      setShowEditModal(false);
      setEditingVideo(null);
    } catch (err) {
      console.error('Error saving video metadata:', err);
    }
  };

  // Bulk hide or unhide selected videos
  const handleBulkToggleVisibility = async (hide: boolean) => {
    if (selectedVideoIds.length === 0) return;
    try {
      for (const vidId of selectedVideoIds) {
        await updateDoc(doc(db, 'youtube_videos', vidId), {
          is_hidden: hide
        });
      }
      setSelectedVideoIds([]);
    } catch (err) {
      console.error('Error bulk updating visibility:', err);
    }
  };

  // Bulk assign farms and campaigns
  const handleBulkAssign = async () => {
    if (selectedVideoIds.length === 0) return;
    try {
      for (const vidId of selectedVideoIds) {
        const ref = doc(db, 'youtube_videos', vidId);
        const snap = await getDoc(ref);
        if (!snap.exists()) continue;

        const data = snap.data();
        let attachedFarms: string[] = data.attached_farm_ids || [];
        let attachedCampaigns: string[] = data.attached_campaign_ids || [];

        if (assignFarms) {
          assignFarms.forEach((f: string) => {
            if (!attachedFarms.includes(f)) attachedFarms.push(f);
          });
        }
        if (assignCampaigns) {
          assignCampaigns.forEach((c: string) => {
            if (!attachedCampaigns.includes(c)) attachedCampaigns.push(c);
          });
        }

        await updateDoc(ref, {
          attached_farm_ids: attachedFarms,
          attached_campaign_ids: attachedCampaigns
        });
      }

      setShowBulkAssignModal(false);
      setSelectedVideoIds([]);
      setAssignFarms([]);
      setAssignCampaigns([]);
      onRefreshCampaignsAndFarms();
    } catch (err) {
      console.error('Error bulk assigning videos:', err);
    }
  };

  // Create tasks from selected videos
  const handleCreateTasks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedVideoIds.length === 0 || !taskCampaign || !taskFarm) return;

    try {
      for (const vidId of selectedVideoIds) {
        const videoRef = doc(db, 'youtube_videos', vidId);
        const videoSnap = await getDoc(videoRef);
        if (!videoSnap.exists()) continue;

        const videoData = videoSnap.data();
        if (videoData.status === 'unavailable' || videoData.is_hidden) {
          continue;
        }

        const taskId = `task_yt_${vidId}`;
        const taskData = {
          id: taskId,
          campaign_id: taskCampaign,
          farm_id: taskFarm,
          current_version: 1,
          title: videoData.custom_title || videoData.title,
          instructions: taskInstructions || videoData.custom_instructions || 'Watch this public video to complete the farm task.',
          reward_cents: parseInt(taskReward, 10) || videoData.custom_reward_cents || 500,
          max_completions: 1000,
          completions_count: 0,
          status: 'published',
          proof_types: ['none'],
          repeat_type: 'once',
          cooldown_seconds: null,
          max_completions_per_user: 1,
          expires_at: null,
          locked: true,
          verification_method: 'webhook',
          verification_config: {
            video_id: vidId,
            youtube_url: videoData.canonical_url,
            min_watch_seconds: videoData.duration_seconds || 30,
            seek_tolerance_seconds: 3,
            focus_rule_enabled: true,
            replay_rule_enabled: false
          },
          verification_timeout_seconds: 3600,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };

        await setDoc(doc(db, 'tasks', taskId), taskData);

        let attachedFarms = videoData.attached_farm_ids || [];
        let attachedCampaigns = videoData.attached_campaign_ids || [];
        if (!attachedFarms.includes(taskFarm)) attachedFarms.push(taskFarm);
        if (!attachedCampaigns.includes(taskCampaign)) attachedCampaigns.push(taskCampaign);

        await updateDoc(videoRef, {
          attached_farm_ids: attachedFarms,
          attached_campaign_ids: attachedCampaigns
        });
      }

      setShowCreateTaskModal(false);
      setSelectedVideoIds([]);
      setTaskCampaign('');
      setTaskFarm('');
      setTaskReward('500');
      setTaskInstructions('');
      onRefreshCampaignsAndFarms();
      alert('Tasks created and assigned to Campaign Cities successfully!');
    } catch (err) {
      console.error('Error creating tasks from videos:', err);
    }
  };

  // Formatting helpers
  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const openEditModal = (video: YouTubeVideo) => {
    setEditingVideo(video);
    setEditTitle(video.custom_title || '');
    setEditReward(video.custom_reward_cents ? String(video.custom_reward_cents) : '');
    setEditInstructions(video.custom_instructions || '');
    setEditIsHidden(video.is_hidden);
    setShowEditModal(true);
  };

  // Filter & Search Logic
  const filteredVideos = videos.filter(video => {
    const matchesSearch = 
      video.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      video.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (video.custom_title && video.custom_title.toLowerCase().includes(searchQuery.toLowerCase())) ||
      video.video_id.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesType = typeFilter === 'all' || video.video_type === typeFilter;
    const matchesStatus = 
      statusFilter === 'all' || 
      (statusFilter === 'hidden' && video.is_hidden) ||
      (statusFilter === 'visible' && !video.is_hidden) ||
      (statusFilter === 'unavailable' && video.status === 'unavailable');

    const channelName = video.channel_title || (video.channel_id === 'imported' ? 'Direct / Custom Imports' : video.channel_id) || 'Uncategorized Channel';
    const matchesChannel = channelFilter === 'all' || channelName === channelFilter;

    return matchesSearch && matchesType && matchesStatus && matchesChannel;
  });

  // Channel Grouping Logic
  const channelGroups = React.useMemo(() => {
    const groups: Record<string, { channelName: string; channelId: string; videos: YouTubeVideo[] }> = {};
    filteredVideos.forEach(v => {
      const name = v.channel_title || (v.channel_id === 'imported' ? 'Direct / Custom Imports' : v.channel_id) || 'Uncategorized Channel';
      if (!groups[name]) {
        groups[name] = {
          channelName: name,
          channelId: v.channel_id || 'N/A',
          videos: []
        };
      }
      groups[name].videos.push(v);
    });
    return groups;
  }, [filteredVideos]);

  // Pagination Logic
  const totalItems = filteredVideos.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentVideos = filteredVideos.slice(indexOfFirstItem, indexOfLastItem);

  // Paginated Channel Grouping Logic for 15 rows per page
  const paginatedChannelGroups = React.useMemo(() => {
    const groups: Record<string, { channelName: string; channelId: string; videos: YouTubeVideo[] }> = {};
    currentVideos.forEach(v => {
      const name = v.channel_title || (v.channel_id === 'imported' ? 'Direct / Custom Imports' : v.channel_id) || 'Uncategorized Channel';
      if (!groups[name]) {
        groups[name] = {
          channelName: name,
          channelId: v.channel_id || 'N/A',
          videos: []
        };
      }
      groups[name].videos.push(v);
    });
    return groups;
  }, [currentVideos]);

  const handleSelectAll = () => {
    if (selectedVideoIds.length === currentVideos.length) {
      setSelectedVideoIds([]);
    } else {
      setSelectedVideoIds(currentVideos.map(v => v.id));
    }
  };

  const handleSelectOne = (id: string) => {
    if (selectedVideoIds.includes(id)) {
      setSelectedVideoIds(selectedVideoIds.filter(item => item !== id));
    } else {
      setSelectedVideoIds([...selectedVideoIds, id]);
    }
  };

  return (
    <div className="space-y-3" id="youtube-library-root">
      {/* Single Ultra-Sleek Icon-Only Toolbar Chrome */}
      <div className="bg-white dark:bg-gray-900 p-2 rounded-xl border border-gray-200 dark:border-gray-800 shadow-xs flex flex-wrap items-center justify-between gap-2" id="youtube-compact-toolbar">
        {/* Left Side: Search + Sync Input & Trigger + Filters */}
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          {/* Compact Search Input */}
          <div className="relative flex-1 min-w-[130px] max-w-xs">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-gray-400" />
            <input
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              className="w-full pl-8 pr-2 py-1 border border-gray-200 dark:border-gray-700 dark:bg-gray-800 rounded-lg text-xs focus:ring-1 focus:ring-red-500 focus:outline-none"
            />
          </div>

          {/* Compact Sync Action Input & Button */}
          <div className="flex items-center gap-1 flex-1 min-w-[150px] max-w-sm">
            <input
              type="text"
              value={syncInput}
              onChange={(e) => setSyncInput(e.target.value)}
              placeholder="Sync URL or @Handle..."
              className="w-full px-2.5 py-1 border border-gray-200 dark:border-gray-700 dark:bg-gray-800 rounded-lg text-xs focus:ring-1 focus:ring-red-500 focus:outline-none"
            />
            <button
              onClick={handleSync}
              disabled={syncing || !syncInput.trim()}
              className="p-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg transition disabled:opacity-50 shrink-0"
              title="Sync YouTube URL or Channel"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Channel Dropdown Filter */}
          <div className="relative shrink-0">
            <Youtube className="absolute left-2 top-2 h-3.5 w-3.5 text-red-500 pointer-events-none" />
            <select
              value={channelFilter}
              onChange={(e) => { setChannelFilter(e.target.value); setCurrentPage(1); }}
              className="pl-7 pr-6 py-1 border border-gray-200 dark:border-gray-700 rounded-lg text-xs bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-red-500 font-medium cursor-pointer appearance-none max-w-[150px] truncate"
            >
              <option value="all">All Channels ({videos.length})</option>
              {uniqueChannels.map((ch) => (
                <option key={ch.name} value={ch.name}>
                  {ch.name} ({ch.count})
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2 top-2.5 h-3 w-3 text-gray-400 pointer-events-none" />
          </div>

          {/* Type Filter */}
          <div className="relative shrink-0">
            <Filter className="absolute left-2 top-2 h-3.5 w-3.5 text-gray-500 pointer-events-none" />
            <select
              value={typeFilter}
              onChange={(e) => { setTypeFilter(e.target.value); setCurrentPage(1); }}
              className="pl-7 pr-6 py-1 border border-gray-200 dark:border-gray-700 rounded-lg text-xs bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-red-500 font-medium cursor-pointer appearance-none"
            >
              <option value="all">All Types</option>
              <option value="video">Standard Video</option>
              <option value="short">Shorts</option>
              <option value="live">Live</option>
              <option value="replay">Replays</option>
            </select>
            <ChevronDown className="absolute right-2 top-2.5 h-3 w-3 text-gray-400 pointer-events-none" />
          </div>

          {/* Visibility Filter */}
          <div className="relative shrink-0">
            <Eye className="absolute left-2 top-2 h-3.5 w-3.5 text-gray-500 pointer-events-none" />
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
              className="pl-7 pr-6 py-1 border border-gray-200 dark:border-gray-700 rounded-lg text-xs bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-red-500 font-medium cursor-pointer appearance-none"
            >
              <option value="all">All Visibilities</option>
              <option value="visible">Visible</option>
              <option value="hidden">Hidden</option>
            </select>
            <ChevronDown className="absolute right-2 top-2.5 h-3 w-3 text-gray-400 pointer-events-none" />
          </div>
        </div>

        {/* Right Side: Selection Actions + View Mode Switcher + Modal Button */}
        <div className="flex items-center space-x-1.5 shrink-0 ml-auto">
          {/* Selection Actions */}
          {selectedVideoIds.length > 0 && (
            <div className="flex items-center space-x-1 bg-red-50 dark:bg-red-950/40 px-2 py-0.5 rounded-lg border border-red-200 dark:border-red-800">
              <span className="text-[11px] font-bold text-red-700 dark:text-red-300 font-mono px-0.5">{selectedVideoIds.length}</span>
              <button
                onClick={() => setShowBulkAssignModal(true)}
                className="p-1 rounded-md bg-white dark:bg-gray-800 hover:bg-gray-100 text-gray-700 dark:text-gray-200"
                title="Bulk Assign Farms/Campaigns"
              >
                <PlusCircle className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setShowCreateTaskModal(true)}
                className="p-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white"
                title="Create Tasks"
              >
                <CheckCircle className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => handleBulkToggleVisibility(true)}
                className="p-1 rounded-md bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200"
                title="Bulk Hide"
              >
                <EyeOff className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => handleBulkToggleVisibility(false)}
                className="p-1 rounded-md bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200"
                title="Bulk Unhide"
              >
                <Eye className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => handleBulkDelete()}
                className="p-1 rounded-md bg-red-600 hover:bg-red-700 text-white"
                title="Bulk Delete"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* View Mode Icon Switcher (No Text Labels) */}
          <div className="flex items-center bg-gray-100 dark:bg-gray-800 p-0.5 rounded-lg border border-gray-200 dark:border-gray-700">
            <button
              onClick={() => setViewMode('playlist')}
              className={`p-1.5 rounded-md text-xs font-bold transition ${
                viewMode === 'playlist'
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
              }`}
              title="Playlist View"
            >
              <Youtube className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-md text-xs font-bold transition ${
                viewMode === 'table'
                  ? 'bg-gray-800 dark:bg-gray-200 text-white dark:text-gray-900 shadow-xs'
                  : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
              }`}
              title="Table View"
            >
              <List className="h-4 w-4" />
            </button>
          </div>

          {/* Modal Popup Button (Icon Only) */}
          <button
            onClick={() => {
              const targetList = selectedVideoIds.length > 0 
                ? filteredVideos.filter(v => selectedVideoIds.includes(v.id))
                : filteredVideos;
              setWebViewVideos(targetList);
              setWebViewTitle(channelFilter !== 'all' ? channelFilter : 'YouTube Media Feed');
              setWebViewChannel(channelFilter !== 'all' ? channelFilter : 'Reward Farm Sync');
              setShowWebViewModal(true);
            }}
            className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 shrink-0"
            title="Open Playlist Modal"
          >
            <Play className="h-4 w-4 fill-current" />
          </button>
        </div>
      </div>

      {/* Main Container: Renders Inline YouTube Playlist Drawer OR Admin Table based on viewMode */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 overflow-hidden shadow-sm" id="videos-table-container">
        {loading ? (
          <div className="py-24 text-center text-xs text-gray-500 space-y-2">
            <RefreshCw className="h-8 w-8 animate-spin text-red-500 mx-auto" />
            <span>Reading YouTube library archive from Firestore...</span>
          </div>
        ) : filteredVideos.length === 0 ? (
          <div className="py-24 text-center max-w-md mx-auto space-y-3">
            <div className="h-12 w-12 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto text-xl">🌾</div>
            <h3 className="text-sm font-bold text-gray-800 dark:text-gray-200">No videos found</h3>
            <p className="text-xs text-gray-500 leading-normal">
              There are no imported public uploads in your library that match the filter criteria. Trigger a synchronization to fetch latest.
            </p>
            <button
              onClick={handleSync}
              className="inline-flex items-center space-x-1 px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs font-semibold hover:bg-red-700 transition"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Force Channel Sync</span>
            </button>
          </div>
        ) : viewMode === 'playlist' ? (
          /* Exact Native YouTube Playlist Drawer View */
          <YouTubePlaylistWebView
            videos={filteredVideos.map(v => ({
              id: v.id,
              video_id: v.video_id,
              title: v.custom_title || v.title,
              channel_title: v.channel_title,
              duration_seconds: v.duration_seconds,
              canonical_url: v.canonical_url,
              custom_title: v.custom_title,
              custom_reward_cents: v.custom_reward_cents,
              attached_campaign_ids: v.attached_campaign_ids,
              attached_farm_ids: v.attached_farm_ids,
              is_hidden: v.is_hidden,
              thumbnails: v.thumbnails
            }))}
            playlistTitle={channelFilter !== 'all' ? channelFilter : 'Trading Tutorial For Beginners'}
            channelName={channelFilter !== 'all' ? channelFilter : 'Thomas Wade'}
            selectedVideoIds={selectedVideoIds}
            onToggleSelectVideo={handleSelectOne}
            onSelectAll={handleSelectAll}
            onEditVideo={(video) => {
              const fullVid = filteredVideos.find(v => v.id === video.id);
              if (fullVid) openEditModal(fullVid);
            }}
            onCreateTask={(video) => {
              setSelectedVideoIds([video.id]);
              setShowCreateTaskModal(true);
            }}
            onAssign={(video) => {
              const fullVid = filteredVideos.find(v => v.id === video.id);
              if (fullVid) {
                setSelectedVideoIds([fullVid.id]);
                setShowBulkAssignModal(true);
              }
            }}
            onToggleVisibility={(video) => {
              const fullVid = filteredVideos.find(v => v.id === video.id);
              if (fullVid) handleToggleHide(fullVid);
            }}
            onDeleteVideo={(video) => {
              handleDeleteVideo(video.id);
            }}
            isModal={false}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50/70 border-b border-gray-100 text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  <th className="py-3 px-4 w-12 text-center">
                    <button
                      onClick={handleSelectAll}
                      className="p-1 text-gray-400 hover:text-gray-600 focus:outline-none"
                    >
                      {selectedVideoIds.length === currentVideos.length ? (
                        <CheckSquare className="h-4 w-4 text-red-600" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>
                  </th>
                  <th className="py-3 px-4 w-60">Media Details</th>
                  <th className="py-3 px-4">Metadata Override</th>
                  <th className="py-3 px-4">Placements</th>
                  <th className="py-3 px-4 text-center w-24">Type</th>
                  <th className="py-3 px-4 text-center w-28">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs text-gray-700">
                {(Object.entries(paginatedChannelGroups) as [string, { channelName: string; channelId: string; videos: YouTubeVideo[] }][]).map(([channelKey, group]) => {
                  const isCollapsed = collapsedChannels[channelKey];
                  return (
                    <React.Fragment key={`group-${channelKey}`}>
                      {/* Collapsible Sub-Row Header per Source Channel */}
                      <tr className="bg-gray-100/90 border-y border-gray-200">
                        <td colSpan={6} className="py-2.5 px-4">
                          <div className="flex items-center justify-between">
                            <div 
                              className="flex items-center space-x-2.5 cursor-pointer select-none"
                              onClick={() => toggleChannelCollapse(channelKey)}
                            >
                              <span className="p-1 rounded-md bg-red-100 text-red-600">
                                <Youtube className="h-4 w-4" />
                              </span>
                              <span className="font-bold text-xs text-gray-900">{channelKey}</span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-200 text-gray-700">
                                {group.videos.length} {group.videos.length === 1 ? 'Video' : 'Videos'} on this page
                              </span>
                              {group.channelId && group.channelId !== 'N/A' && (
                                <span className="text-[10px] text-gray-500 font-mono hidden sm:inline">
                                  (ID: {group.channelId})
                                </span>
                              )}
                            </div>

                            <div className="flex items-center space-x-2">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setWebViewVideos(group.videos);
                                  setWebViewTitle(channelKey);
                                  setWebViewChannel(channelKey);
                                  setShowWebViewModal(true);
                                }}
                                className="text-[10px] font-bold px-2 py-1 rounded bg-red-600 hover:bg-red-700 text-white transition flex items-center space-x-1"
                                title="Open Playlist WebView for this channel"
                              >
                                <Play className="h-2.5 w-2.5 fill-white text-white" />
                                <span>Playlist WebView</span>
                              </button>

                              <button
                                onClick={() => {
                                  const groupIds = group.videos.map(v => v.id);
                                  const allSelected = groupIds.length > 0 && groupIds.every(id => selectedVideoIds.includes(id));
                                  if (allSelected) {
                                    setSelectedVideoIds(selectedVideoIds.filter(id => !groupIds.includes(id)));
                                  } else {
                                    setSelectedVideoIds(Array.from(new Set([...selectedVideoIds, ...groupIds])));
                                  }
                                }}
                                className="text-[10px] font-semibold px-2 py-1 rounded bg-white hover:bg-gray-50 text-gray-600 border border-gray-200 transition"
                                title="Toggle selection for all videos in this channel"
                              >
                                {group.videos.length > 0 && group.videos.every(v => selectedVideoIds.includes(v.id)) ? 'Deselect Channel' : 'Select Channel'}
                              </button>

                              {/* Down / Up Arrow to collapse/expand subrow */}
                              <button
                                onClick={() => toggleChannelCollapse(channelKey)}
                                className="p-1 rounded bg-white hover:bg-gray-200 text-gray-700 border border-gray-200 transition flex items-center"
                                title={isCollapsed ? "Expand channel subrow" : "Collapse channel subrow"}
                              >
                                {isCollapsed ? (
                                  <ChevronDown className="h-4 w-4 text-gray-600" />
                                ) : (
                                  <ChevronUp className="h-4 w-4 text-gray-600" />
                                )}
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>

                      {/* Video Rows when channel is expanded */}
                      {!isCollapsed && group.videos.map(video => (
                        <tr key={video.id} className={`hover:bg-gray-50/50 transition-colors ${video.is_hidden ? 'opacity-65 bg-gray-50/30' : ''}`}>
                          <td className="py-4 px-4 text-center">
                            <button
                              onClick={() => handleSelectOne(video.id)}
                              className="p-1 text-gray-400 hover:text-gray-600 focus:outline-none"
                            >
                              {selectedVideoIds.includes(video.id) ? (
                                <CheckSquare className="h-4 w-4 text-red-600" />
                              ) : (
                                <Square className="h-4 w-4" />
                              )}
                            </button>
                          </td>

                          <td className="py-4 px-4">
                            <div className="flex space-x-3 items-start">
                              <div className="relative w-20 h-12 bg-gray-100 rounded-lg overflow-hidden border border-gray-200 flex-shrink-0">
                                {video.thumbnails?.medium?.url ? (
                                  <img
                                    src={video.thumbnails.medium.url}
                                    alt={video.title}
                                    className="w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                  />
                                ) : (
                                  <div className="w-full h-full bg-red-100 text-red-600 flex items-center justify-center font-bold">YT</div>
                                )}
                                <span className="absolute bottom-1 right-1 bg-black/75 px-1 rounded text-[9px] font-mono text-white font-bold">
                                  {formatDuration(video.duration_seconds)}
                                </span>
                              </div>
                              <div className="space-y-1 min-w-0">
                                <h4 className="font-bold text-gray-900 truncate leading-tight" title={video.title}>
                                  {video.title}
                                </h4>
                                <div className="flex items-center space-x-2 text-[10px] text-gray-400">
                                  <span>ID: {video.video_id}</span>
                                  <span>•</span>
                                  <span>{formatDate(video.published_at)}</span>
                                </div>
                                <div className="flex items-center space-x-3 text-[10px] text-gray-500 pt-0.5 font-mono">
                                  <span className="flex items-center space-x-1"><Clock className="h-3 w-3" /> <span>{video.view_count.toLocaleString()}</span></span>
                                  <span className="flex items-center space-x-1"><ThumbsUp className="h-3 w-3" /> <span>{video.like_count.toLocaleString()}</span></span>
                                  <span className="flex items-center space-x-1"><MessageSquare className="h-3 w-3" /> <span>{video.comment_count.toLocaleString()}</span></span>
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-4 px-4">
                            {video.custom_title || video.custom_reward_cents || video.custom_instructions ? (
                              <div className="space-y-1">
                                {video.custom_title && (
                                  <p className="text-[11px] font-bold text-indigo-700 italic truncate" title={video.custom_title}>
                                    "{video.custom_title}"
                                  </p>
                                )}
                                <div className="flex flex-wrap gap-1">
                                  {video.custom_reward_cents && (
                                    <span className="inline-flex px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-100 text-indigo-700 font-mono text-[9px] font-bold">
                                      {formatGemAmount(video.custom_reward_cents)} Override
                                    </span>
                                  )}
                                  {video.custom_instructions && (
                                    <span className="inline-flex px-1.5 py-0.5 rounded bg-gray-50 border border-gray-200 text-gray-600 text-[9px]">
                                      Custom guide
                                    </span>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <span className="text-gray-400 italic text-[10px]">No overrides set</span>
                            )}
                          </td>

                          <td className="py-4 px-4">
                            <div className="flex flex-wrap gap-1 max-w-[200px]">
                              {video.attached_campaign_ids && video.attached_campaign_ids.map(cId => {
                                const name = campaigns.find(c => c.id === cId)?.title || cId;
                                return (
                                  <span key={cId} className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[9px] border border-emerald-100">
                                    <MapPin className="h-2 w-2 mr-0.5" /> {name}
                                  </span>
                                );
                              })}
                              {video.attached_farm_ids && video.attached_farm_ids.map(fId => {
                                const name = farms.find(f => f.id === fId)?.title || fId;
                                return (
                                  <span key={fId} className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 text-[9px] border border-amber-100">
                                    <Sprout className="h-2 w-2 mr-0.5" /> {name}
                                  </span>
                                );
                              })}
                              {(!video.attached_campaign_ids?.length && !video.attached_farm_ids?.length) && (
                                <span className="text-gray-400 italic text-[10px]">Unassigned</span>
                              )}
                            </div>
                          </td>

                          <td className="py-4 px-4 text-center">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${
                              video.video_type === 'short' ? 'bg-indigo-50 text-indigo-700 border-indigo-100' :
                              video.video_type === 'live' ? 'bg-red-50 text-red-700 border-red-100 animate-pulse' :
                              video.video_type === 'replay' ? 'bg-purple-50 text-purple-700 border-purple-100' :
                              'bg-gray-50 text-gray-700 border-gray-100'
                            }`}>
                              {video.video_type}
                            </span>
                            {video.status === 'unavailable' && (
                              <div className="mt-1 text-[9px] font-bold text-red-600 uppercase tracking-tight">Unavailable</div>
                            )}
                          </td>

                          <td className="py-4 px-4 text-center space-x-1">
                            <button
                              onClick={() => openEditModal(video)}
                              className="p-1 rounded bg-gray-50 hover:bg-gray-100 text-gray-600 border border-gray-200 inline-flex"
                              title="Edit Metadata & Status"
                            >
                              <Edit3 className="h-3 w-3" />
                            </button>
                            <button
                              onClick={() => handleToggleHide(video)}
                              className={`p-1 rounded inline-flex border ${
                                video.is_hidden 
                                  ? 'bg-amber-50 text-amber-600 border-amber-200 hover:bg-amber-100' 
                                  : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                              }`}
                              title={video.is_hidden ? "Unhide video" : "Hide video"}
                            >
                              {video.is_hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                            </button>
                            <button
                              onClick={() => handleResyncSingle(video.id)}
                              className="p-1 rounded bg-gray-50 hover:bg-gray-100 text-gray-600 border border-gray-200 inline-flex"
                              title="Resync video stats"
                            >
                              <RefreshCw className="h-3 w-3" />
                            </button>
                            <a
                              href={video.canonical_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1 rounded bg-red-50 hover:bg-red-100 text-red-600 border border-red-100 inline-flex"
                              title="Open on YouTube"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </a>
                            <button
                              onClick={() => handleDeleteVideo(video.id)}
                              className="p-1 rounded bg-red-50 hover:bg-red-100 text-red-600 border border-red-100 inline-flex"
                              title="Delete video"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer with Quick Navigation Page Number Function on Bottom Right */}
        {totalItems > 0 && (
          <div className="bg-gray-50 border-t border-gray-100 px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
            <div className="flex items-center space-x-2">
              <span>
                Showing <strong className="text-gray-800">{indexOfFirstItem + 1}</strong> to <strong className="text-gray-800">{Math.min(indexOfLastItem, totalItems)}</strong> of <strong className="text-gray-800">{totalItems}</strong> videos
              </span>
              {channelFilter !== 'all' && (
                <span className="px-2 py-0.5 rounded bg-red-50 text-red-600 font-bold text-[10px]">
                  Filtered: {channelFilter}
                </span>
              )}
            </div>

            {/* Quick Navigation Page Number Function */}
            <div className="flex items-center space-x-2 self-end sm:self-auto">
              <button
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="p-1.5 border border-gray-200 bg-white rounded-lg hover:bg-gray-50 transition disabled:opacity-40"
                title="Previous Page"
              >
                <ChevronLeft className="h-4 w-4 text-gray-600" />
              </button>

              {/* Page Number Buttons */}
              <div className="flex items-center space-x-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter(p => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 2)
                  .reduce<(number | string)[]>((acc, p, idx, arr) => {
                    if (idx > 0 && ((p as number) - (arr[idx - 1] as number)) > 1) {
                      acc.push('...');
                    }
                    acc.push(p);
                    return acc;
                  }, [])
                  .map((item, idx) => (
                    item === '...' ? (
                      <span key={`dots-${idx}`} className="px-1 text-gray-400 font-mono text-[10px]">...</span>
                    ) : (
                      <button
                        key={`page-btn-${item}`}
                        onClick={() => setCurrentPage(Number(item))}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                          currentPage === item
                            ? 'bg-red-600 text-white shadow-sm font-bold'
                            : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        {item}
                      </button>
                    )
                  ))}
              </div>

              {/* Quick Jump Dropdown */}
              {totalPages > 1 && (
                <div className="flex items-center space-x-1.5 pl-2 border-l border-gray-200">
                  <span className="text-[11px] text-gray-400">Page:</span>
                  <select
                    value={currentPage}
                    onChange={(e) => setCurrentPage(Number(e.target.value))}
                    className="px-2 py-1 border border-gray-200 bg-white rounded-lg text-xs font-medium text-gray-800 focus:outline-none focus:ring-1 focus:ring-red-500"
                  >
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                      <option key={`jump-${p}`} value={p}>
                        {p} / {totalPages}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="p-1.5 border border-gray-200 bg-white rounded-lg hover:bg-gray-50 transition disabled:opacity-40"
                title="Next Page"
              >
                <ChevronRight className="h-4 w-4 text-gray-600" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Edit Video Metadata Modal */}
      {showEditModal && editingVideo && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xl max-w-lg w-full overflow-hidden">
            <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex justify-between items-center">
              <div className="flex items-center space-x-2 text-red-600">
                <Youtube className="h-5 w-5" />
                <h3 className="font-bold text-gray-900 text-sm">Edit YouTube Metadata Override</h3>
              </div>
              <button onClick={() => setShowEditModal(false)} className="text-gray-400 hover:text-gray-600 font-bold text-sm">✕</button>
            </div>

            <form onSubmit={handleSaveVideoMetadata} className="p-6 space-y-4">
              <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded-lg border border-gray-100 space-y-1">
                <p className="font-bold text-gray-700">Original YouTube Metadata:</p>
                <p><strong>Title:</strong> {editingVideo.title}</p>
                <p><strong>Type:</strong> <span className="uppercase">{editingVideo.video_type}</span></p>
                <p><strong>Original URL:</strong> <a href={editingVideo.canonical_url} target="_blank" rel="noopener" className="text-indigo-600 underline">{editingVideo.canonical_url}</a></p>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-gray-700">Custom Reward Farm Title Override</label>
                <input
                  type="text"
                  placeholder="Leave blank to use original YouTube title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-gray-700">Custom Reward (GEM CENTS)</label>
                  <input
                    type="number"
                    placeholder="e.g. 500 = 5.00 GEM"
                    value={editReward}
                    onChange={(e) => setEditReward(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center space-x-2 text-xs text-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editIsHidden}
                      onChange={(e) => setEditIsHidden(e.target.checked)}
                      className="rounded border-gray-300 text-red-600 focus:ring-red-500"
                    />
                    <span className="font-bold">Hide / Archive in App</span>
                  </label>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-gray-700">Custom Task Instructions</label>
                <textarea
                  rows={3}
                  placeholder="Custom directions or requirements for completing tasks associated with this video..."
                  value={editInstructions}
                  onChange={(e) => setEditInstructions(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 border border-gray-200 text-gray-700 rounded-xl text-xs font-semibold hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow transition"
                >
                  Save Override Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Assign Modal */}
      {showBulkAssignModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xl max-w-md w-full overflow-hidden">
            <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex justify-between items-center">
              <h3 className="font-bold text-gray-900 text-sm">Bulk Assign Selected Videos ({selectedVideoIds.length})</h3>
              <button onClick={() => setShowBulkAssignModal(false)} className="text-gray-400 hover:text-gray-600 font-bold text-sm">✕</button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-gray-500">
                Assign the {selectedVideoIds.length} selected videos to campaigns (Campaign Cities) or farms catalog items.
              </p>

              {/* Campaigns select */}
              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider">Campaign Cities</label>
                <div className="border border-gray-150 rounded-xl p-3 max-h-36 overflow-y-auto space-y-2">
                  {campaigns.map(c => (
                    <label key={c.id} className="flex items-center space-x-2 text-xs text-gray-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={assignCampaigns.includes(c.id)}
                        onChange={(e) => {
                          if (e.target.checked) setAssignCampaigns([...assignCampaigns, c.id]);
                          else setAssignCampaigns(assignCampaigns.filter(id => id !== c.id));
                        }}
                        className="rounded text-red-600 focus:ring-red-500"
                      />
                      <span>{c.title}</span>
                    </label>
                  ))}
                  {campaigns.length === 0 && <span className="text-gray-400 italic">No campaigns exist. Create one first!</span>}
                </div>
              </div>

              {/* Farms select */}
              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider">Farms Catalog</label>
                <div className="border border-gray-150 rounded-xl p-3 max-h-36 overflow-y-auto space-y-2">
                  {farms.map(f => (
                    <label key={f.id} className="flex items-center space-x-2 text-xs text-gray-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={assignFarms.includes(f.id)}
                        onChange={(e) => {
                          if (e.target.checked) setAssignFarms([...assignFarms, f.id]);
                          else setAssignFarms(assignFarms.filter(id => id !== f.id));
                        }}
                        className="rounded text-red-600 focus:ring-red-500"
                      />
                      <span>{f.title}</span>
                    </label>
                  ))}
                  {farms.length === 0 && <span className="text-gray-400 italic">No farms exist. Create one first!</span>}
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-gray-100">
                <button
                  onClick={() => setShowBulkAssignModal(false)}
                  className="px-4 py-2 border border-gray-200 text-gray-700 rounded-xl text-xs font-semibold hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
                <button
                  onClick={handleBulkAssign}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow transition"
                >
                  Apply Assignments
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Task Modal */}
      {showCreateTaskModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xl max-w-lg w-full overflow-hidden">
            <div className="bg-emerald-50 px-6 py-4 border-b border-emerald-100 flex justify-between items-center">
              <div className="flex items-center space-x-2 text-emerald-800">
                <PlusCircle className="h-5 w-5" />
                <h3 className="font-bold text-sm">Create Interactive Tasks from Selected Videos ({selectedVideoIds.length})</h3>
              </div>
              <button onClick={() => setShowCreateTaskModal(false)} className="text-gray-400 hover:text-gray-600 font-bold text-sm">✕</button>
            </div>

            <form onSubmit={handleCreateTasks} className="p-6 space-y-4">
              <p className="text-xs text-gray-500">
                This will automatically create separate, fully verified interactive watch tasks inside the selected Campaign City & Farm using the selected YouTube video(s).
              </p>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-gray-700 uppercase">Target Campaign City</label>
                  <select
                    required
                    value={taskCampaign}
                    onChange={(e) => setTaskCampaign(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    <option value="">-- Choose Campaign --</option>
                    {campaigns.map(c => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-gray-700 uppercase">Target Farm Unit</label>
                  <select
                    required
                    value={taskFarm}
                    onChange={(e) => setTaskFarm(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    <option value="">-- Choose Farm --</option>
                    {farms.map(f => (
                      <option key={f.id} value={f.id}>{f.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-gray-700">Task Reward (GEM CENTS)</label>
                <input
                  type="number"
                  required
                  placeholder="e.g. 500 = 5.00 GEM"
                  value={taskReward}
                  onChange={(e) => setTaskReward(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-gray-700">Custom Task Instructions</label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Learn the calming scripture quotes. Watch for at least 45 seconds to secure verification..."
                  value={taskInstructions}
                  onChange={(e) => setTaskInstructions(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowCreateTaskModal(false)}
                  className="px-4 py-2 border border-gray-200 text-gray-700 rounded-xl text-xs font-semibold hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow transition"
                >
                  Create verified task(s)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* YouTube Playlist WebView Modal (Exact Mobile WebView Replica) */}
      {showWebViewModal && (
        <YouTubePlaylistWebView
          videos={webViewVideos.map(v => ({
            id: v.id,
            video_id: v.video_id,
            title: v.custom_title || v.title,
            channel_title: v.channel_title,
            duration_seconds: v.duration_seconds,
            canonical_url: v.canonical_url,
            thumbnails: v.thumbnails
          }))}
          playlistTitle={webViewTitle}
          channelName={webViewChannel}
          onClose={() => setShowWebViewModal(false)}
          isModal={true}
        />
      )}
    </div>
  );
}
