import React, { useState } from 'react';
import { 
  Play, Repeat, Shuffle, MoreVertical, X, ExternalLink, Youtube, Share2, 
  PlusCircle, Edit3, MapPin, Sprout, CheckCircle, Eye, EyeOff, Download, Trash2, Settings, Sparkles,
  CheckSquare, Square
} from 'lucide-react';

export interface WebViewVideoItem {
  id: string;
  video_id: string;
  title: string;
  channel_title: string;
  duration_seconds: number;
  canonical_url?: string;
  custom_title?: string;
  custom_reward_cents?: number;
  attached_campaign_ids?: string[];
  attached_farm_ids?: string[];
  is_hidden?: boolean;
  thumbnails?: {
    default?: { url: string };
    medium?: { url: string };
    high?: { url: string };
  };
}

interface YouTubePlaylistWebViewProps {
  videos: WebViewVideoItem[];
  playlistTitle?: string;
  channelName?: string;
  activeVideoId?: string;
  selectedVideoIds?: string[];
  onToggleSelectVideo?: (videoId: string) => void;
  onSelectAll?: () => void;
  onSelectVideo?: (video: WebViewVideoItem) => void;
  onEditVideo?: (video: WebViewVideoItem) => void;
  onCreateTask?: (video: WebViewVideoItem) => void;
  onAssign?: (video: WebViewVideoItem) => void;
  onToggleVisibility?: (video: WebViewVideoItem) => void;
  onDeleteVideo?: (video: WebViewVideoItem) => void;
  onDownloadMP4?: (video: WebViewVideoItem) => void;
  onClose?: () => void;
  isModal?: boolean;
}

export default function YouTubePlaylistWebView({
  videos,
  playlistTitle = 'Trading Tutorial For Beginners',
  channelName = 'Thomas Wade',
  activeVideoId,
  selectedVideoIds = [],
  onToggleSelectVideo,
  onSelectAll,
  onSelectVideo,
  onEditVideo,
  onCreateTask,
  onAssign,
  onToggleVisibility,
  onDeleteVideo,
  onDownloadMP4,
  onClose,
  isModal = true,
}: YouTubePlaylistWebViewProps) {
  const [selectedId, setSelectedId] = useState<string>(
    activeVideoId || (videos.length > 0 ? videos[0].id : '')
  );
  const [isLooping, setIsLooping] = useState<boolean>(false);
  const [isShuffled, setIsShuffled] = useState<boolean>(false);
  const [showOptionsMenu, setShowOptionsMenu] = useState<boolean>(false);
  const [openItemMenuId, setOpenItemMenuId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  const activeIndex = videos.findIndex((v) => v.id === selectedId);
  const currentVideo = videos[activeIndex >= 0 ? activeIndex : 0];

  const formatDuration = (seconds: number) => {
    if (!seconds || isNaN(seconds)) return '00:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleVideoClick = (video: WebViewVideoItem) => {
    setSelectedId(video.id);
    if (onSelectVideo) {
      onSelectVideo(video);
    }
  };

  const handleTriggerMP4Download = (video: WebViewVideoItem) => {
    if (onDownloadMP4) {
      onDownloadMP4(video);
    } else {
      const downloadServiceUrl = `https://www.y2mate.com/youtube/${video.video_id}`;
      window.open(downloadServiceUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const displayPlaylistTitle = playlistTitle || currentVideo?.title || 'YouTube Video Playlist';
  const displayChannelName = channelName || currentVideo?.channel_title || 'Channel Feed';
  const itemCountText = `${displayChannelName} - ${activeIndex >= 0 ? activeIndex + 1 : 1} / ${videos.length}`;

  const allSelected = videos.length > 0 && selectedVideoIds.length === videos.length;

  const content = (
    <div className={`bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-xl overflow-hidden flex flex-col font-sans text-gray-900 dark:text-gray-100 select-none ${isModal ? 'w-full max-w-md mx-auto' : 'w-full'}`}>
      {/* Top Header Card */}
      <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 flex flex-col space-y-2">
        <div className="flex items-start justify-between">
          <div className="space-y-0.5 min-w-0 pr-2">
            <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-gray-100 leading-snug tracking-tight truncate">
              {displayPlaylistTitle}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-medium truncate">
              {itemCountText}
            </p>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1 rounded-full text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition cursor-pointer"
              title="Close Playlist WebView"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Action Controls Row (Select All Checkbox, Loop, Shuffle, Global Options Menu) */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center space-x-2">
            {/* Checkbox Select All Button */}
            {onSelectAll && (
              <button
                type="button"
                onClick={onSelectAll}
                className="flex items-center space-x-1 px-2 py-1 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition"
                title={allSelected ? "Deselect all clips" : "Select all clips"}
              >
                {allSelected ? (
                  <CheckSquare className="h-4 w-4 text-red-600 dark:text-red-500" />
                ) : (
                  <Square className="h-4 w-4 text-gray-400" />
                )}
                <span className="text-[11px]">{selectedVideoIds.length > 0 ? `${selectedVideoIds.length} Selected` : 'Select All'}</span>
              </button>
            )}

            <button
              onClick={() => setIsLooping(!isLooping)}
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                isLooping
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-slate-100 font-bold'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
              title={isLooping ? 'Loop Enabled' : 'Enable Loop'}
            >
              <Repeat className="h-4 w-4" />
            </button>

            <button
              onClick={() => setIsShuffled(!isShuffled)}
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                isShuffled
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-slate-100 font-bold'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
              title={isShuffled ? 'Shuffle Enabled' : 'Enable Shuffle'}
            >
              <Shuffle className="h-4 w-4" />
            </button>
          </div>

          <div className="relative">
            <button
              onClick={() => setShowOptionsMenu(!showOptionsMenu)}
              className="p-1.5 rounded-lg text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition cursor-pointer"
              title="Global Playlist Options"
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {/* Global Dropdown Menu */}
            {showOptionsMenu && (
              <div className="absolute right-0 mt-1 w-52 bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-gray-100 dark:border-gray-700 py-1.5 z-30 text-xs divide-y divide-gray-100 dark:divide-gray-700">
                <div className="py-1">
                  {currentVideo && (
                    <a
                      href={currentVideo.canonical_url || `https://www.youtube.com/watch?v=${currentVideo.video_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center space-x-2 px-3 py-2 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-red-600" />
                      <span>Watch on YouTube</span>
                    </a>
                  )}
                  {currentVideo && (
                    <button
                      onClick={() => {
                        handleTriggerMP4Download(currentVideo);
                        setShowOptionsMenu(false);
                      }}
                      className="w-full flex items-center space-x-2 px-3 py-2 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50 text-left"
                    >
                      <Download className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Download MP4 Video Asset</span>
                    </button>
                  )}
                  <button
                    onClick={() => {
                      if (currentVideo) {
                        const url = currentVideo.canonical_url || `https://www.youtube.com/watch?v=${currentVideo.video_id}`;
                        navigator.clipboard.writeText(url);
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 2000);
                      }
                      setShowOptionsMenu(false);
                    }}
                    className="w-full flex items-center space-x-2 px-3 py-2 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50 text-left"
                  >
                    <Share2 className="h-3.5 w-3.5 text-indigo-600" />
                    <span>{copiedLink ? 'Link Copied!' : 'Copy Video Link'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable Video Item List */}
      <div className={`flex-1 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-800 bg-white dark:bg-gray-900 p-1 ${isModal ? 'max-h-[600px]' : 'min-h-[500px]'}`}>
        {videos.map((video, idx) => {
          const isSelected = video.id === selectedId;
          const isItemChecked = selectedVideoIds.includes(video.id);
          const thumbnail = video.thumbnails?.medium?.url || video.thumbnails?.default?.url;
          const isMenuOpen = openItemMenuId === video.id;

          return (
            <div
              key={video.id}
              onClick={() => handleVideoClick(video)}
              className={`group relative flex items-start space-x-2 p-2 rounded-xl cursor-pointer transition ${
                isSelected
                  ? 'bg-slate-200/90 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium'
                  : 'hover:bg-gray-50 dark:hover:bg-gray-800/50 text-gray-800 dark:text-gray-200'
              } ${video.is_hidden ? 'opacity-60' : ''}`}
            >
              {/* Checkbox Selector & Play Indicator */}
              <div className="flex items-center space-x-1 shrink-0 pt-3">
                {onToggleSelectVideo && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSelectVideo(video.id);
                    }}
                    className="p-1 text-gray-400 hover:text-red-600 dark:hover:text-red-400 focus:outline-none"
                    title={isItemChecked ? "Deselect video" : "Select video for bulk admin actions"}
                  >
                    {isItemChecked ? (
                      <CheckSquare className="h-4 w-4 text-red-600 dark:text-red-500" />
                    ) : (
                      <Square className="h-4 w-4 text-gray-400 dark:text-gray-500" />
                    )}
                  </button>
                )}

                <div className="w-5 text-center flex justify-center">
                  {isSelected ? (
                    <Play className="h-3.5 w-3.5 fill-slate-900 text-slate-900 dark:fill-white dark:text-white" />
                  ) : (
                    <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                      {idx + 1}
                    </span>
                  )}
                </div>
              </div>

              {/* Thumbnail Container with Time Overlay Pill */}
              <div className="relative w-28 sm:w-32 h-16 sm:h-18 bg-gray-200 dark:bg-gray-800 rounded-lg overflow-hidden shrink-0 border border-gray-200 dark:border-gray-700">
                {thumbnail ? (
                  <img
                    src={thumbnail}
                    alt={video.title}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-red-100 text-red-600 font-bold text-xs">
                    <Youtube className="h-5 w-5" />
                  </div>
                )}
                {/* Timestamp Pill on Bottom Right */}
                <div className="absolute bottom-1 right-1 bg-black/80 px-1 py-0.2 rounded text-[10px] font-mono font-extrabold text-white tracking-tight">
                  {formatDuration(video.duration_seconds)}
                </div>
              </div>

              {/* Video Title and Author/Channel Info */}
              <div className="min-w-0 flex-1 space-y-1 pt-0.5 pr-2">
                <h4 className="font-semibold text-xs sm:text-sm text-gray-900 dark:text-gray-100 leading-snug line-clamp-2">
                  {video.title}
                </h4>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 font-medium truncate">
                  {video.channel_title || channelName}
                </p>

                {/* Badges for attachments / overrides */}
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {video.custom_title && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-800 font-bold truncate max-w-[120px]">
                      "{video.custom_title}"
                    </span>
                  )}
                  {video.attached_campaign_ids && video.attached_campaign_ids.length > 0 && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-800 font-semibold flex items-center gap-0.5">
                      <MapPin className="h-2.5 w-2.5" /> Campaign
                    </span>
                  )}
                  {video.attached_farm_ids && video.attached_farm_ids.length > 0 && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-100 dark:border-amber-800 font-semibold flex items-center gap-0.5">
                      <Sprout className="h-2.5 w-2.5" /> Farm
                    </span>
                  )}
                </div>
              </div>

              {/* Per-Clip Admin Power Options Menu */}
              <div className="relative pt-1 shrink-0">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenItemMenuId(isMenuOpen ? null : video.id);
                  }}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700 transition cursor-pointer"
                  title="Admin Power Options"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>

                {/* Per-Clip Power Dropdown Popover */}
                {isMenuOpen && (
                  <div 
                    onClick={(e) => e.stopPropagation()}
                    className="absolute right-0 top-8 w-52 bg-white dark:bg-gray-800 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 py-1 z-40 text-xs divide-y divide-gray-100 dark:divide-gray-700 font-sans"
                  >
                    <div className="py-1">
                      {onEditVideo && (
                        <button
                          onClick={() => {
                            setOpenItemMenuId(null);
                            onEditVideo(video);
                          }}
                          className="w-full flex items-center space-x-2 px-3 py-2 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50 text-left font-medium"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-indigo-600" />
                          <span>Edit Details & Rewards</span>
                        </button>
                      )}

                      {onCreateTask && (
                        <button
                          onClick={() => {
                            setOpenItemMenuId(null);
                            onCreateTask(video);
                          }}
                          className="w-full flex items-center space-x-2 px-3 py-2 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50 text-left font-medium"
                        >
                          <CheckCircle className="h-3.5 w-3.5 text-emerald-600" />
                          <span>Create Reward Task</span>
                        </button>
                      )}

                      {onAssign && (
                        <button
                          onClick={() => {
                            setOpenItemMenuId(null);
                            onAssign(video);
                          }}
                          className="w-full flex items-center space-x-2 px-3 py-2 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50 text-left font-medium"
                        >
                          <PlusCircle className="h-3.5 w-3.5 text-amber-600" />
                          <span>Attach Campaign / Farm</span>
                        </button>
                      )}

                      {onToggleVisibility && (
                        <button
                          onClick={() => {
                            setOpenItemMenuId(null);
                            onToggleVisibility(video);
                          }}
                          className="w-full flex items-center space-x-2 px-3 py-2 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50 text-left font-medium"
                        >
                          {video.is_hidden ? (
                            <>
                              <Eye className="h-3.5 w-3.5 text-blue-600" />
                              <span>Unhide Video</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3.5 w-3.5 text-gray-500" />
                              <span>Hide / Archive Video</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    <div className="py-1">
                      <button
                        onClick={() => {
                          setOpenItemMenuId(null);
                          handleTriggerMP4Download(video);
                        }}
                        className="w-full flex items-center space-x-2 px-3 py-2 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50 text-left font-medium"
                      >
                        <Download className="h-3.5 w-3.5 text-red-600" />
                        <span>Download MP4 Asset</span>
                      </button>

                      <a
                        href={video.canonical_url || `https://www.youtube.com/watch?v=${video.video_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center space-x-2 px-3 py-2 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50 font-medium"
                        onClick={() => setOpenItemMenuId(null)}
                      >
                        <ExternalLink className="h-3.5 w-3.5 text-gray-500" />
                        <span>Watch on YouTube</span>
                      </a>
                    </div>

                    {onDeleteVideo && (
                      <div className="py-1">
                        <button
                          onClick={() => {
                            setOpenItemMenuId(null);
                            onDeleteVideo(video);
                          }}
                          className="w-full flex items-center space-x-2 px-3 py-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 text-left font-semibold"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete from Library</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  if (!isModal) {
    return content;
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 animate-fade-in overflow-y-auto">
      {content}
    </div>
  );
}
