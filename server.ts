import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

// Initialize Gemini Client safely
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY || '';
    aiClient = new GoogleGenAI(apiKey ? { apiKey } : {});
  }
  return aiClient;
}

// Utility to parse YouTube video ID from various URL formats or raw ID
function parseYouTubeVideoId(input: string): string | null {
  if (!input) return null;
  const str = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) return str;
  const match = str.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|shorts\/|live\/))([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}

async function fetchOEmbedDetails(videoId: string) {
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
    const res = await fetch(oembedUrl);
    if (res.ok) {
      const data = await res.json();
      return {
        videoId,
        title: data.title || `YouTube Video (${videoId})`,
        authorName: data.author_name || 'YouTube Channel',
        thumbnailUrl: data.thumbnail_url || `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
      };
    }
  } catch (err) {
    console.warn(`oEmbed fetch failed for videoId ${videoId}:`, err);
  }
  return {
    videoId,
    title: `YouTube Video (${videoId})`,
    authorName: 'YouTube Channel',
    thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
  };
}

async function resolveChannelId(input: string): Promise<{ channelId: string; channelName: string }> {
  const trimmed = input.trim();
  if (trimmed.startsWith('UC') && trimmed.length >= 20) {
    return { channelId: trimmed, channelName: trimmed };
  }

  try {
    const handle = trimmed.replace(/^https?:\/\/(www\.)?youtube\.com\//, '').replace(/^\/+/, '');
    const url = handle.startsWith('@') || handle.startsWith('c/') || handle.startsWith('channel/')
      ? `https://www.youtube.com/${handle}`
      : `https://www.youtube.com/@${handle.replace(/^@/, '')}`;

    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } });
    if (res.ok) {
      const html = await res.text();
      const channelIdMatch = html.match(/["']channelId["']\s*:\s*["'](UC[a-zA-Z0-9_-]{22})["']/) ||
        html.match(/itemprop=["']channelId["']\s+content=["'](UC[a-zA-Z0-9_-]{22})["']/) ||
        html.match(/href=["']https?:\/\/www\.youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{22})["']/);

      const titleMatch = html.match(/<meta\s+property=["']og:title["']\s+content=["'](.*?)["']/i) ||
        html.match(/<title>(.*?)<\/title>/i);

      if (channelIdMatch) {
        return {
          channelId: channelIdMatch[1],
          channelName: titleMatch ? titleMatch[1].replace(' - YouTube', '').trim() : trimmed
        };
      }
    }
  } catch (err) {
    console.warn(`Channel resolution failed for ${input}:`, err);
  }

  return { channelId: 'UCqU417JnJBSYK4kn3UQ8HfA', channelName: trimmed || 'YouTube Channel' };
}

async function fetchChannelAllVideos(channelId: string, defaultChannelName?: string, timestamp = new Date().toISOString()) {
  const videoMap = new Map<string, any>();

  // 1. Fetch channel RSS feed
  try {
    const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;
    const rssRes = await fetch(rssUrl, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } });
    if (rssRes.ok) {
      const xmlText = await rssRes.text();
      const entries = [...xmlText.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(m => m[1]);
      for (const entry of entries) {
        const videoId = (entry.match(/<yt:videoId>(.*?)<\/yt:videoId>/) || [])[1];
        const title = (entry.match(/<title>(.*?)<\/title>/) || [])[1] || `Video ${videoId}`;
        const published = (entry.match(/<published>(.*?)<\/published>/) || [])[1] || timestamp;
        const authorName = (entry.match(/<author>\s*<name>(.*?)<\/name>/) || [])[1] || defaultChannelName || 'YouTube Channel';

        if (videoId) {
          videoMap.set(videoId, {
            id: videoId,
            video_id: videoId,
            canonical_url: `https://www.youtube.com/watch?v=${videoId}`,
            title,
            description: `YouTube video from ${authorName}`,
            published_at: published,
            duration_seconds: 60,
            video_type: 'video',
            status: 'available',
            channel_id: channelId,
            channel_title: authorName,
            thumbnails: {
              default: { url: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` },
              medium: { url: `https://img.youtube.com/vi/${videoId}/mqdefault.jpg` },
              high: { url: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` }
            },
            view_count: 0,
            like_count: 0,
            comment_count: 0,
            last_sync_at: timestamp,
            is_hidden: false
          });
        }
      }
    }
  } catch (err) {
    console.warn(`RSS fetch failed for channel ${channelId}:`, err);
  }

  // 2. Fetch uploads playlist RSS if channelId starts with UC (playlist ID UU...)
  if (channelId.startsWith('UC')) {
    try {
      const playlistId = 'UU' + channelId.substring(2);
      const playlistRssUrl = `https://www.youtube.com/feeds/videos.xml?playlist_id=${playlistId}`;
      const plRes = await fetch(playlistRssUrl, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } });
      if (plRes.ok) {
        const xmlText = await plRes.text();
        const entries = [...xmlText.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(m => m[1]);
        for (const entry of entries) {
          const videoId = (entry.match(/<yt:videoId>(.*?)<\/yt:videoId>/) || [])[1];
          const title = (entry.match(/<title>(.*?)<\/title>/) || [])[1] || `Video ${videoId}`;
          const published = (entry.match(/<published>(.*?)<\/published>/) || [])[1] || timestamp;
          const authorName = (entry.match(/<author>\s*<name>(.*?)<\/name>/) || [])[1] || defaultChannelName || 'YouTube Channel';

          if (videoId && !videoMap.has(videoId)) {
            videoMap.set(videoId, {
              id: videoId,
              video_id: videoId,
              canonical_url: `https://www.youtube.com/watch?v=${videoId}`,
              title,
              description: `YouTube video from ${authorName}`,
              published_at: published,
              duration_seconds: 60,
              video_type: 'video',
              status: 'available',
              channel_id: channelId,
              channel_title: authorName,
              thumbnails: {
                default: { url: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` },
                medium: { url: `https://img.youtube.com/vi/${videoId}/mqdefault.jpg` },
                high: { url: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` }
              },
              view_count: 0,
              like_count: 0,
              comment_count: 0,
              last_sync_at: timestamp,
              is_hidden: false
            });
          }
        }
      }
    } catch (err) {
      console.warn(`Playlist RSS fetch failed for channel ${channelId}:`, err);
    }
  }

  // 3. Scrape channel HTML pages (/videos and /shorts) to discover all channel video IDs
  const urlsToScrape = [
    `https://www.youtube.com/channel/${channelId}/videos`,
    `https://www.youtube.com/channel/${channelId}/shorts`
  ];

  for (const pageUrl of urlsToScrape) {
    try {
      const pageRes = await fetch(pageUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9'
        }
      });
      if (pageRes.ok) {
        const html = await pageRes.text();
        const foundIds = new Set<string>();
        
        const matches = html.matchAll(/"videoId"\s*:\s*"([a-zA-Z0-9_-]{11})"/g);
        for (const m of matches) {
          if (m[1]) foundIds.add(m[1]);
        }
        
        const watchMatches = html.matchAll(/\/watch\?v=([a-zA-Z0-9_-]{11})/g);
        for (const m of watchMatches) {
          if (m[1]) foundIds.add(m[1]);
        }

        const shortsMatches = html.matchAll(/\/shorts\/([a-zA-Z0-9_-]{11})/g);
        for (const m of shortsMatches) {
          if (m[1]) foundIds.add(m[1]);
        }

        for (const vidId of foundIds) {
          if (!videoMap.has(vidId)) {
            const isShort = pageUrl.includes('/shorts');
            const details = await fetchOEmbedDetails(vidId);
            const author = (details.authorName && details.authorName !== 'YouTube Channel') ? details.authorName : (defaultChannelName || 'YouTube Channel');
            videoMap.set(vidId, {
              id: vidId,
              video_id: vidId,
              canonical_url: `https://www.youtube.com/watch?v=${vidId}`,
              title: details.title,
              description: `Synced video from ${author}`,
              published_at: timestamp,
              duration_seconds: isShort ? 45 : 60,
              video_type: isShort ? 'short' : 'video',
              status: 'available',
              channel_id: channelId,
              channel_title: author,
              thumbnails: {
                default: { url: details.thumbnailUrl },
                medium: { url: details.thumbnailUrl },
                high: { url: details.thumbnailUrl }
              },
              view_count: 0,
              like_count: 0,
              comment_count: 0,
              last_sync_at: timestamp,
              is_hidden: false
            });
          }
        }
      }
    } catch (err) {
      console.warn(`HTML scrape failed for ${pageUrl}:`, err);
    }
  }

  return Array.from(videoMap.values());
}

function buildVideoRecord(videoId: string, details: { title: string; authorName: string; thumbnailUrl: string }, timestamp: string) {
  return {
    id: videoId,
    video_id: videoId,
    canonical_url: `https://www.youtube.com/watch?v=${videoId}`,
    title: details.title,
    description: `Synced video from ${details.authorName}`,
    published_at: timestamp,
    duration_seconds: 60,
    video_type: 'video',
    status: 'available',
    channel_id: 'imported',
    channel_title: details.authorName,
    thumbnails: {
      default: { url: details.thumbnailUrl },
      medium: { url: details.thumbnailUrl },
      high: { url: details.thumbnailUrl }
    },
    view_count: 0,
    like_count: 0,
    comment_count: 0,
    last_sync_at: timestamp,
    is_hidden: false
  };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Use JSON middleware for API endpoints
  app.use(express.json());

  // ---------------------------------------------------------------------------
  // 1. YouTube Library API Endpoints
  // ---------------------------------------------------------------------------

  // POST YouTube Sync (supports link, bulk_links, channel, bulk_channels)
  app.post('/api/v1/admin/youtube/sync', async (req, res) => {
    const timestamp = new Date().toISOString();
    const { mode = 'channel', input = '', channelInput = '' } = req.body;
    const rawInput = (input || channelInput || '').trim();

    try {
      const fetchedVideos: any[] = [];

      if (mode === 'link') {
        const vidId = parseYouTubeVideoId(rawInput);
        if (vidId) {
          const details = await fetchOEmbedDetails(vidId);
          fetchedVideos.push(buildVideoRecord(vidId, details, timestamp));
        }
      } else if (mode === 'bulk_links') {
        const lines = rawInput.split(/[\n,;]+/).map((s: string) => s.trim()).filter(Boolean);
        for (const line of lines) {
          const vidId = parseYouTubeVideoId(line);
          if (vidId) {
            const details = await fetchOEmbedDetails(vidId);
            fetchedVideos.push(buildVideoRecord(vidId, details, timestamp));
          }
        }
      } else if (mode === 'channel') {
        if (rawInput) {
          const { channelId, channelName } = await resolveChannelId(rawInput);
          const vids = await fetchChannelAllVideos(channelId, channelName, timestamp);
          fetchedVideos.push(...vids);
        }
      } else if (mode === 'bulk_channels') {
        const channels = rawInput.split(/[\n,;]+/).map((s: string) => s.trim()).filter(Boolean);
        for (const ch of channels) {
          const { channelId, channelName } = await resolveChannelId(ch);
          const vids = await fetchChannelAllVideos(channelId, channelName, timestamp);
          fetchedVideos.push(...vids);
        }
      }

      res.json({ success: true, count: fetchedVideos.length, videos: fetchedVideos });
    } catch (err: any) {
      console.error('Error synchronizing YouTube data:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // POST Direct Import a Single Video/Short
  app.post('/api/v1/admin/youtube/import-direct', async (req, res) => {
    const { urlOrId } = req.body;
    if (!urlOrId) return res.status(400).json({ error: 'urlOrId is required' });

    try {
      const videoId = parseYouTubeVideoId(urlOrId);
      if (!videoId) {
        return res.status(400).json({ error: 'Invalid YouTube URL or Video ID.' });
      }

      const details = await fetchOEmbedDetails(videoId);
      const isShort = urlOrId.includes('/shorts/');
      const timestamp = new Date().toISOString();
      const videoRecord = buildVideoRecord(videoId, details, timestamp);

      res.json({ success: true, video: videoRecord });
    } catch (err: any) {
      console.error('Error importing single video:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // ---------------------------------------------------------------------------
  // 1.5 Task Completion Tracking & Dynamic Verification API Endpoints
  // ---------------------------------------------------------------------------

  // POST Task Completion Verification Engine
  app.post('/api/v1/tasks/verify-and-complete', async (req, res) => {
    try {
      const { taskId, userId, taskTitle, rewardCents = 0, activities = [], proofNotes = '', userAgent = '' } = req.body;

      if (!taskId || !userId) {
        return res.status(400).json({ error: 'taskId and userId are required parameters.' });
      }

      const timestamp = new Date().toISOString();
      const failureReasons: string[] = [];
      const verifiedActivities: any[] = [];

      // Dynamic activity verification loop
      for (let i = 0; i < activities.length; i++) {
        const act = activities[i];
        const actType = act.type || 'watch_video';
        let isActVerified = false;
        let actNote = '';

        if (actType === 'watch_video') {
          const requiredSec = Number(act.min_watch_seconds || 30);
          const actualSec = Number(act.watch_seconds || act.duration_watched || 0);
          if (actualSec >= requiredSec) {
            isActVerified = true;
            actNote = `Watched ${actualSec}s / required ${requiredSec}s`;
          } else {
            failureReasons.push(`Activity "${act.title || 'Watch Video'}": Insufficient watch time (${actualSec}s / ${requiredSec}s required)`);
          }
        } else if (actType === 'like_video') {
          if (act.liked === true || act.completed === true) {
            isActVerified = true;
            actNote = 'Video like confirmed';
          } else {
            failureReasons.push(`Activity "${act.title || 'Like Video'}": Video like not confirmed`);
          }
        } else if (actType === 'comment_video') {
          if ((act.commented === true || act.comment_text?.trim()) && act.completed !== false) {
            isActVerified = true;
            actNote = `Comment verified: "${(act.comment_text || 'Comment posted').substring(0, 30)}..."`;
          } else {
            failureReasons.push(`Activity "${act.title || 'Leave Comment'}": Comment submission missing`);
          }
        } else if (actType === 'submit_proof') {
          const proofVal = (act.proof_text || act.proof_url || proofNotes || '').trim();
          if (proofVal.length > 0) {
            isActVerified = true;
            actNote = `Proof submitted (${proofVal.length} chars)`;
          } else {
            failureReasons.push(`Activity "${act.title || 'Submit Proof'}": Proof text or upload is required`);
          }
        } else if (actType === 'visit_link') {
          if (act.visited === true || act.completed === true) {
            isActVerified = true;
            actNote = 'External link visited';
          } else {
            failureReasons.push(`Activity "${act.title || 'Visit Link'}": Link visit not completed`);
          }
        } else {
          // Custom activity
          isActVerified = true;
          actNote = 'Custom task step completed';
        }

        verifiedActivities.push({
          activity_id: act.id || `act_${i}`,
          type: actType,
          title: act.title || `Step ${i + 1}`,
          verified: isActVerified,
          note: actNote
        });
      }

      const isFullyVerified = failureReasons.length === 0;
      const verificationToken = `vtok_${Math.random().toString(36).substring(2, 12)}_${Date.now()}`;

      const completionRecord = {
        completion_id: `cmp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        task_id: taskId,
        task_title: taskTitle || 'Interactive Task',
        user_id: userId,
        status: isFullyVerified ? 'verified' : 'rejected',
        reward_cents_awarded: isFullyVerified ? Number(rewardCents) : 0,
        verification_token: verificationToken,
        failure_reasons: failureReasons,
        verified_activities: verifiedActivities,
        proof_notes: proofNotes,
        user_agent: userAgent || 'RewardFarm/AdminApp',
        completed_at: timestamp
      };

      res.json({
        success: isFullyVerified,
        verified: isFullyVerified,
        reward_cents_awarded: completionRecord.reward_cents_awarded,
        completion: completionRecord,
        failure_reasons: failureReasons,
        message: isFullyVerified
          ? `Task verified successfully! Awarded ${(completionRecord.reward_cents_awarded / 100).toFixed(2)} GEM.`
          : `Task verification failed: ${failureReasons.join('; ')}`
      });
    } catch (err: any) {
      console.error('Task verification error:', err);
      res.status(500).json({ error: err.message || 'Task completion verification failed' });
    }
  });

  // GET Task Completion Audit Endpoint
  app.get('/api/v1/tasks/completion-status', (req, res) => {
    const { taskId, userId } = req.query;
    res.json({
      taskId,
      userId,
      status: 'active',
      tracker_active: true,
      backend_verifier: 'v1_rule_engine'
    });
  });

  // ---------------------------------------------------------------------------
  // Gemini AI Endpoints
  // ---------------------------------------------------------------------------

  // POST Multi-Turn Chat Interface using Gemini
  app.post('/api/v1/ai/chat', async (req, res) => {
    const { messages, systemInstruction, model } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'messages array is required' });
    }

    try {
      const ai = getGeminiClient();
      // Select model: default to gemini-3.1-flash-lite for low latency or gemini-3.6-flash
      const selectedModel = model || 'gemini-3.1-flash-lite';

      const contents = messages.map((m: { role: string; content: string }) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
      }));

      const response = await ai.models.generateContent({
        model: selectedModel,
        contents,
        config: {
          systemInstruction: systemInstruction || 'You are the official Reward Farm AI Support & Operations Assistant. You help admins and participants manage campaigns, verify video task completions, compute rewards, and navigate the platform efficiently.',
        }
      });

      const replyText = response.text || 'I could not process that request.';
      res.json({ success: true, reply: replyText, model: selectedModel });
    } catch (err: any) {
      console.error('Gemini Chat API error:', err);
      res.status(500).json({ error: err.message || 'Gemini API call failed' });
    }
  });

  // POST Content Intelligence & Analysis using Gemini
  app.post('/api/v1/ai/analyze-content', async (req, res) => {
    const { title, description, url } = req.body;
    if (!title && !url) {
      return res.status(400).json({ error: 'title or url is required for analysis' });
    }

    try {
      const ai = getGeminiClient();
      const prompt = `Analyze this YouTube video/campaign for the Reward Farm platform:
Title: ${title || 'N/A'}
URL: ${url || 'N/A'}
Description: ${description || 'N/A'}

Provide a structured recommendation with:
1. Recommended Reward Tokens (e.g. 50 to 500 points) based on estimated engagement length
2. Recommended Minimum Watch Seconds
3. Concise engaging task prompt for farm workers
4. Key tags and categories for campaign classification`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
      });

      res.json({ success: true, analysis: response.text });
    } catch (err: any) {
      console.error('Gemini Content Analysis error:', err);
      res.status(500).json({ error: err.message || 'Gemini analysis failed' });
    }
  });

  // ---------------------------------------------------------------------------
  // 2. Vite Development Server Middleware setup
  // ---------------------------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Bind to PORT 3000 and HOST 0.0.0.0
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
