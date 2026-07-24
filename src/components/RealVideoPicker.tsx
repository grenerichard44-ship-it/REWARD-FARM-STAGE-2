import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, onSnapshot } from 'firebase/firestore';
import { Youtube, Search, Check, X, RefreshCw, Film, Clock, Filter, Play } from 'lucide-react';
import YouTubePlaylistWebView from './YouTubePlaylistWebView';

export interface SyncedVideoItem {
  id: string;
  video_id: string;
  canonical_url: string;
  title: string;
  channel_title: string;
  channel_id: string;
  duration_seconds: number;
  thumbnails?: {
    medium?: { url: string };
    default?: { url: string };
  };
}

interface RealVideoPickerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectVideos: (videos: SyncedVideoItem[]) => void;
  multiSelect?: boolean;
  title?: string;
  initialChannelFilter?: string;
}

export default function RealVideoPicker({
  isOpen,
  onClose,
  onSelectVideos,
  multiSelect = false,
  title = 'Select Real Channel Video(s)',
  initialChannelFilter = 'all'
}: RealVideoPickerProps) {
  const [videos, setVideos] = useState<SyncedVideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState(initialChannelFilter);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showWebView, setShowWebView] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialChannelFilter) {
      setChannelFilter(initialChannelFilter);
    }
    setLoading(true);
    const unsub = onSnapshot(collection(db, 'youtube_videos'), (snap) => {
      const list: SyncedVideoItem[] = [];
      snap.docs.forEach((d) => {
        const data = d.data();
        if (!data.is_hidden && data.status !== 'unavailable') {
          list.push({
            id: d.id,
            video_id: data.video_id || d.id,
            canonical_url: data.canonical_url || `https://www.youtube.com/watch?v=${data.video_id || d.id}`,
            title: data.custom_title || data.title || 'Untitled Video',
            channel_title: data.channel_title || 'Uncategorized Channel',
            channel_id: data.channel_id || '',
            duration_seconds: data.duration_seconds || 30,
            thumbnails: data.thumbnails
          });
        }
      });
      setVideos(list);
      setLoading(false);
    }, (err) => {
      console.error('Error fetching youtube videos for picker:', err);
      setLoading(false);
    });

    return () => unsub();
  }, [isOpen]);

  if (!isOpen) return null;

  // Channels
  const channels = Array.from(new Set(videos.map((v) => v.channel_title))).filter(Boolean);

  // Filtered
  const filtered = videos.filter((v) => {
    const matchesSearch = v.title.toLowerCase().includes(search.toLowerCase()) || v.video_id.toLowerCase().includes(search.toLowerCase());
    const matchesChannel = channelFilter === 'all' || v.channel_title === channelFilter;
    return matchesSearch && matchesChannel;
  });

  const toggleSelect = (id: string) => {
    if (multiSelect) {
      setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
    } else {
      setSelectedIds([id]);
    }
  };

  const handleConfirm = () => {
    const selected = videos.filter((v) => selectedIds.includes(v.id));
    onSelectVideos(selected);
    setSelectedIds([]);
    onClose();
  };

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh] border border-gray-200 dark:border-gray-800">
        {/* Header */}
        <div className="px-5 py-3.5 bg-red-600 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2">
            <Youtube className="h-5 w-5" />
            <h3 className="font-bold text-sm">{title}</h3>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setShowWebView(true)}
              className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-xs font-bold transition flex items-center space-x-1"
              title="Preview in YouTube Playlist WebView"
            >
              <Play className="h-3 w-3 fill-white text-white" />
              <span>Playlist WebView</span>
            </button>
            <button onClick={onClose} className="text-white/80 hover:text-white cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="p-3 bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-800 grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-gray-400" />
            <input
              type="text"
              placeholder="Search synced video title or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 border border-gray-200 dark:border-gray-700 dark:bg-gray-900 rounded-xl text-xs outline-none focus:ring-1 focus:ring-red-500"
            />
          </div>
          <div className="relative">
            <Filter className="absolute left-3 top-2.5 h-3.5 w-3.5 text-gray-400" />
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 border border-gray-200 dark:border-gray-700 dark:bg-gray-900 rounded-xl text-xs outline-none bg-white font-medium"
            >
              <option value="all">All Channels ({videos.length} videos)</option>
              {channels.map((ch) => (
                <option key={ch} value={ch}>
                  {ch}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Video List Grid */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {loading ? (
            <div className="py-12 text-center text-xs text-gray-400 space-y-2">
              <RefreshCw className="h-6 w-6 animate-spin text-red-500 mx-auto" />
              <span>Fetching synced channel library...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-xs text-gray-400">
              No synced videos found matching filter.
            </div>
          ) : (
            filtered.map((v) => {
              const isSelected = selectedIds.includes(v.id);
              const thumb = v.thumbnails?.medium?.url || v.thumbnails?.default?.url;
              return (
                <div
                  key={v.id}
                  onClick={() => toggleSelect(v.id)}
                  className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition ${
                    isSelected
                      ? 'bg-red-50 border-red-300 dark:bg-red-950/40 dark:border-red-800'
                      : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0 pr-2">
                    <div className="relative w-16 h-10 bg-gray-100 dark:bg-gray-900 rounded-lg overflow-hidden shrink-0">
                      {thumb ? (
                        <img src={thumb} alt={v.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-red-600 font-bold">YT</div>
                      )}
                      <span className="absolute bottom-0.5 right-0.5 bg-black/80 text-[8px] font-mono text-white px-1 rounded">
                        {formatDuration(v.duration_seconds)}
                      </span>
                    </div>

                    <div className="min-w-0 space-y-0.5">
                      <h4 className="font-bold text-gray-900 dark:text-gray-100 truncate">{v.title}</h4>
                      <p className="text-[10px] text-gray-500 dark:text-gray-400 truncate">
                        {v.channel_title} • ID: {v.video_id}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0">
                    <div
                      className={`h-5 w-5 rounded-md border flex items-center justify-center transition ${
                        isSelected
                          ? 'bg-red-600 border-red-600 text-white'
                          : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900'
                      }`}
                    >
                      {isSelected && <Check className="h-3.5 w-3.5" />}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-3 bg-gray-50 dark:bg-gray-800/50 border-t border-gray-200 dark:border-gray-800 flex items-center justify-between">
          <span className="text-xs text-gray-500 font-medium">
            {selectedIds.length} video{selectedIds.length === 1 ? '' : 's'} selected
          </span>
          <div className="flex space-x-2">
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={selectedIds.length === 0}
              className="px-4 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition disabled:opacity-40 cursor-pointer"
            >
              Confirm Selection
            </button>
          </div>
        </div>
      </div>

      {/* YouTube Playlist WebView Modal */}
      {showWebView && (
        <YouTubePlaylistWebView
          videos={(selectedIds.length > 0 ? videos.filter(v => selectedIds.includes(v.id)) : filtered).map(v => ({
            id: v.id,
            video_id: v.video_id,
            title: v.title,
            channel_title: v.channel_title,
            duration_seconds: v.duration_seconds,
            canonical_url: v.canonical_url,
            thumbnails: v.thumbnails
          }))}
          playlistTitle={channelFilter !== 'all' ? channelFilter : 'Trading Tutorial For Beginners'}
          channelName={channelFilter !== 'all' ? channelFilter : 'Thomas Wade'}
          onClose={() => setShowWebView(false)}
          isModal={true}
        />
      )}
    </div>
  );
}
