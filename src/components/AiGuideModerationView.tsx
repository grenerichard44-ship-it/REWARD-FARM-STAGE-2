import React, { useState, useRef, useEffect } from 'react';
import { db } from '../firebase';
import { collection, doc, addDoc, updateDoc } from 'firebase/firestore';
import { AiConversation, AiMessage, Profile } from '../types';
import { 
  MessageSquareCode, 
  Bot, 
  Sparkles, 
  Send, 
  Zap, 
  RotateCcw, 
  ToggleLeft, 
  ToggleRight, 
  Search, 
  Clock, 
  AlertTriangle,
  FileText,
  Loader2
} from 'lucide-react';

interface AiGuideModerationViewProps {
  conversations: AiConversation[];
  messages: AiMessage[];
  profiles: Profile[];
  onRefresh: () => void;
  adminId: string;
  adminEmail: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export default function AiGuideModerationView({
  conversations,
  messages,
  profiles,
  onRefresh,
  adminId,
  adminEmail
}: AiGuideModerationViewProps) {
  const [activeTab, setActiveTab] = useState<'chatbot' | 'analyzer' | 'moderation'>('chatbot');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedConv, setSelectedConv] = useState<AiConversation | null>(null);

  // Gemini Chatbot State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'init-1',
      role: 'assistant',
      content: 'Hello! I am your Reward Farm Gemini Assistant. How can I assist you with campaign setup, task automation, or participant moderation today?',
      timestamp: new Date().toLocaleTimeString()
    }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isLowLatency, setIsLowLatency] = useState(true);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Gemini Content Intelligence State
  const [analyzeTitle, setAnalyzeTitle] = useState('');
  const [analyzeUrl, setAnalyzeUrl] = useState('');
  const [analyzeDesc, setAnalyzeDesc] = useState('');
  const [analysisResult, setAnalysisResult] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Auto scroll chat
  useEffect(() => {
    if (activeTab === 'chatbot') {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, activeTab]);

  // Global Kill Switch state
  const isGlobalAiDisabled = profiles.every((p) => !p.ai_guide_enabled);

  const handleToggleGlobalAi = async () => {
    const nextState = isGlobalAiDisabled;
    if (!window.confirm(`Are you sure you want to ${nextState ? 'enable' : 'disable'} the AI Guide platform-wide?`)) return;

    try {
      for (const p of profiles) {
        const ref = doc(db, 'profiles', p.id);
        await updateDoc(ref, {
          ai_guide_enabled: nextState,
          updated_at: new Date().toISOString()
        });
      }

      await addDoc(collection(db, 'audit_log'), {
        actor_id: adminId,
        actor_email: adminEmail,
        action: nextState ? 'ai.enable_globally' : 'ai.disable_globally',
        target_table: 'profiles',
        target_id: 'all_users',
        before_state: { ai_enabled: !nextState },
        after_state: { ai_enabled: nextState },
        created_at: new Date().toISOString()
      });

      onRefresh();
    } catch (err) {
      console.error('Error toggling global AI:', err);
    }
  };

  const handleToggleUserAi = async (profile: Profile) => {
    try {
      const nextState = !profile.ai_guide_enabled;
      const ref = doc(db, 'profiles', profile.id);
      await updateDoc(ref, {
        ai_guide_enabled: nextState,
        updated_at: new Date().toISOString()
      });

      await addDoc(collection(db, 'audit_log'), {
        actor_id: adminId,
        actor_email: adminEmail,
        action: nextState ? 'ai.enable_user' : 'ai.disable_user',
        target_table: 'profiles',
        target_id: profile.id,
        before_state: { ai_enabled: !nextState },
        after_state: { ai_enabled: nextState },
        created_at: new Date().toISOString()
      });

      onRefresh();
    } catch (err) {
      console.error('Error toggling user AI:', err);
    }
  };

  const handleDismissFlag = async (messageId: string) => {
    try {
      const ref = doc(db, 'ai_messages', messageId);
      await updateDoc(ref, { flagged: false });
      onRefresh();
    } catch (err) {
      console.error('Error dismissing flag:', err);
    }
  };

  // Send message to Gemini API
  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isChatLoading) return;

    const userText = chatInput.trim();
    const newUserMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: userText,
      timestamp: new Date().toLocaleTimeString()
    };

    const updatedMessages = [...chatMessages, newUserMsg];
    setChatMessages(updatedMessages);
    setChatInput('');
    setIsChatLoading(true);

    try {
      const selectedModel = isLowLatency ? 'gemini-3.1-flash-lite' : 'gemini-3.6-flash';
      const apiPayload = updatedMessages.map(m => ({ role: m.role, content: m.content }));

      const res = await fetch('/api/v1/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: apiPayload,
          model: selectedModel,
          systemInstruction: 'You are the official Reward Farm AI Operations Assistant. Help users and admins optimize video tasks, compute reward points, manage campaigns, and answer questions clearly and politely.'
        })
      });

      const data = await res.json();
      if (res.ok && data.reply) {
        setChatMessages(prev => [
          ...prev,
          {
            id: `assistant-${Date.now()}`,
            role: 'assistant',
            content: data.reply,
            timestamp: new Date().toLocaleTimeString()
          }
        ]);
      } else {
        throw new Error(data.error || 'Failed to generate response');
      }
    } catch (err: any) {
      console.error('Chatbot error:', err);
      setChatMessages(prev => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: `⚠️ Error: ${err.message || 'Unable to connect to Gemini AI server.'}`,
          timestamp: new Date().toLocaleTimeString()
        }
      ]);
    } finally {
      setIsChatLoading(false);
    }
  };

  // Analyze Content with Gemini
  const handleRunAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!analyzeTitle && !analyzeUrl) || isAnalyzing) return;

    setIsAnalyzing(true);
    setAnalysisResult('');

    try {
      const res = await fetch('/api/v1/ai/analyze-content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: analyzeTitle,
          url: analyzeUrl,
          description: analyzeDesc
        })
      });

      const data = await res.json();
      if (res.ok && data.analysis) {
        setAnalysisResult(data.analysis);
      } else {
        throw new Error(data.error || 'Analysis failed');
      }
    } catch (err: any) {
      console.error('Analysis error:', err);
      setAnalysisResult(`⚠️ Error performing Gemini content analysis: ${err.message}`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Filter conversations for Moderation tab
  const filteredConvs = conversations.filter((conv) => {
    const email = conv.user_email || '';
    const id = conv.id;
    return email.toLowerCase().includes(searchTerm.toLowerCase()) || id.includes(searchTerm);
  });

  const getConvMessages = (convId: string) => {
    return messages
      .filter((msg) => msg.conversation_id === convId)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  };

  return (
    <div className="space-y-6 p-1 font-sans" id="ai-moderation-container">
      {/* Top Header & Navigation Tabs */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm" id="ai-header">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight flex items-center space-x-2.5">
            <Bot className="text-emerald-700 h-7 w-7" />
            <span>Gemini AI Assistant & Support Hub</span>
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Low-latency multi-turn Gemini chatbot, automated content intelligence, and participant moderation console.
          </p>
        </div>

        {/* Global Service Toggle */}
        <button
          onClick={handleToggleGlobalAi}
          className={`inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl font-bold text-xs transition border shadow-sm ${
            isGlobalAiDisabled
              ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
              : 'bg-emerald-800 border-emerald-950 text-white hover:bg-emerald-900'
          }`}
          id="global-kill-switch-btn"
        >
          {isGlobalAiDisabled ? (
            <>
              <ToggleLeft className="h-4 w-4" />
              <span>AI CHAT SERVICE PAUSED</span>
            </>
          ) : (
            <>
              <ToggleRight className="h-4 w-4 text-emerald-300" />
              <span>AI CHAT SERVICE ACTIVE</span>
            </>
          )}
        </button>
      </div>

      {/* Main Tabs Selection */}
      <div className="flex items-center space-x-2 border-b border-gray-200 pb-2">
        <button
          onClick={() => setActiveTab('chatbot')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === 'chatbot'
              ? 'bg-emerald-800 text-white shadow-sm'
              : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
          }`}
        >
          <Bot className="h-4 w-4" />
          <span>Gemini Chatbot</span>
        </button>

        <button
          onClick={() => setActiveTab('analyzer')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === 'analyzer'
              ? 'bg-emerald-800 text-white shadow-sm'
              : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
          }`}
        >
          <Sparkles className="h-4 w-4" />
          <span>Content Intelligence</span>
        </button>

        <button
          onClick={() => setActiveTab('moderation')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === 'moderation'
              ? 'bg-emerald-800 text-white shadow-sm'
              : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
          }`}
        >
          <MessageSquareCode className="h-4 w-4" />
          <span>Moderation Logs ({conversations.length})</span>
        </button>
      </div>

      {/* TAB 1: Multi-Turn Gemini Chatbot */}
      {activeTab === 'chatbot' && (
        <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm flex flex-col h-[580px] justify-between">
          {/* Chatbot Header */}
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <div className="flex items-center space-x-2">
              <span className="p-2 rounded-xl bg-emerald-50 text-emerald-800">
                <Bot className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-bold text-sm text-gray-900">Multi-Turn Gemini Assistant</h3>
                <p className="text-[11px] text-gray-400">Powered by server-side Gemini SDK</p>
              </div>
            </div>

            {/* Low Latency Mode Control */}
            <div className="flex items-center space-x-3 bg-gray-50 px-3 py-1.5 rounded-xl border border-gray-200">
              <span className="text-[11px] font-bold text-gray-600 flex items-center space-x-1">
                <Zap className={`h-3.5 w-3.5 ${isLowLatency ? 'text-amber-500 fill-amber-500' : 'text-gray-400'}`} />
                <span>Low-Latency Mode</span>
              </span>
              <button
                type="button"
                onClick={() => setIsLowLatency(!isLowLatency)}
                className={`px-2 py-0.5 rounded text-[10px] font-extrabold transition ${
                  isLowLatency ? 'bg-amber-500 text-white' : 'bg-gray-200 text-gray-700'
                }`}
              >
                {isLowLatency ? 'ON (gemini-3.1-flash-lite)' : 'OFF (gemini-3.6-flash)'}
              </button>
            </div>
          </div>

          {/* Scrollable Conversation Thread */}
          <div className="flex-1 overflow-y-auto space-y-4 my-4 pr-2">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col max-w-[80%] ${
                  msg.role === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'
                }`}
              >
                <span className="text-[10px] text-gray-400 font-mono mb-1">
                  {msg.role === 'user' ? 'You' : 'Gemini Assistant'} • {msg.timestamp}
                </span>
                <div
                  className={`p-4 rounded-2xl text-xs leading-relaxed border whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-emerald-800 text-white border-emerald-900'
                      : 'bg-gray-50 text-gray-800 border-gray-200'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {isChatLoading && (
              <div className="flex items-center space-x-2 text-xs text-gray-400 italic">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                <span>Gemini is generating response...</span>
              </div>
            )}
            <div ref={chatBottomRef} />
          </div>

          {/* Chat Input Form */}
          <form onSubmit={handleSendChatMessage} className="flex items-center space-x-2 border-t border-gray-100 pt-3">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask Gemini about campaign tasks, reward calculations, video engagement..."
              className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
              disabled={isChatLoading}
            />
            <button
              type="submit"
              disabled={isChatLoading || !chatInput.trim()}
              className="px-5 py-2.5 rounded-xl bg-emerald-800 text-white font-bold text-xs hover:bg-emerald-900 transition flex items-center space-x-1.5 disabled:opacity-50"
            >
              <span>Send</span>
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: Gemini Content Intelligence Analyzer */}
      {activeTab === 'analyzer' && (
        <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-6">
          <div className="border-b border-gray-100 pb-3">
            <h3 className="font-bold text-sm text-gray-900 flex items-center space-x-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              <span>AI Content & Task Reward Intelligence</span>
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Input a video title or URL to let Gemini automatically analyze video duration, compute recommended reward tokens, and draft task prompts.
            </p>
          </div>

          <form onSubmit={handleRunAnalysis} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Video Title / Topic</label>
                <input
                  type="text"
                  value={analyzeTitle}
                  onChange={(e) => setAnalyzeTitle(e.target.value)}
                  placeholder="e.g. Reward Farm Platform Walkthrough & Tutorial"
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">YouTube URL / Link</label>
                <input
                  type="text"
                  value={analyzeUrl}
                  onChange={(e) => setAnalyzeUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Optional Description / Notes</label>
              <textarea
                rows={3}
                value={analyzeDesc}
                onChange={(e) => setAnalyzeDesc(e.target.value)}
                placeholder="Briefly describe campaign goals or worker requirements..."
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={isAnalyzing || (!analyzeTitle && !analyzeUrl)}
              className="px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl transition flex items-center space-x-2 disabled:opacity-50"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analyzing with Gemini...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Run Content Analysis</span>
                </>
              )}
            </button>
          </form>

          {analysisResult && (
            <div className="p-5 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-2">
              <h4 className="font-bold text-xs text-amber-900 uppercase tracking-wider flex items-center space-x-1.5">
                <FileText className="h-4 w-4 text-amber-600" />
                <span>Gemini Analysis Recommendation</span>
              </h4>
              <div className="text-xs text-gray-800 leading-relaxed whitespace-pre-wrap font-sans">
                {analysisResult}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Participant Moderation & Thread Logs */}
      {activeTab === 'moderation' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="ai-grid">
          {/* Active threads lists */}
          <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-4" id="threads-card">
            <div className="flex justify-between items-center border-b border-gray-50 pb-3" id="threads-header">
              <h3 className="font-bold text-gray-800 text-sm">Participant Chats</h3>
              <span className="text-xs text-gray-400 font-mono">{filteredConvs.length} threads</span>
            </div>

            <div className="relative" id="search-threads-box">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search user email..."
                className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-xs outline-none focus:ring-1 focus:ring-emerald-500"
                id="search-threads"
              />
            </div>

            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1" id="threads-list">
              {filteredConvs.map((conv) => {
                const convMsgs = messages.filter((m) => m.conversation_id === conv.id);
                const hasFlagged = convMsgs.some((m) => m.flagged);

                return (
                  <div
                    key={conv.id}
                    onClick={() => setSelectedConv(conv)}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition ${
                      selectedConv?.id === conv.id
                        ? 'border-emerald-600 bg-emerald-50/20'
                        : 'border-gray-50 bg-white hover:bg-gray-50/30'
                    }`}
                    id={`thread-item-${conv.id}`}
                  >
                    <div className="flex justify-between items-start" id="thread-top">
                      <span className="font-bold text-gray-900 text-xs truncate max-w-[150px]">
                        {conv.user_email || 'participant@example.com'}
                      </span>
                      {hasFlagged && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[9px] font-extrabold animate-pulse">
                          ⚠️ FLAGGED
                        </span>
                      )}
                    </div>
                    <div className="flex justify-between items-center mt-2 text-[10px] text-gray-400" id="thread-bottom">
                      <span className="flex items-center space-x-1">
                        <Clock className="h-3 w-3" />
                        <span>{new Date(conv.last_message_at).toLocaleTimeString()}</span>
                      </span>
                      <span>{convMsgs.length} messages</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selected Chat Log pane */}
          <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm lg:col-span-2 flex flex-col justify-between min-h-[450px]" id="chat-pane">
            {selectedConv ? (
              <div className="flex flex-col h-full justify-between space-y-4" id="active-chat">
                <div className="flex items-center justify-between border-b border-gray-50 pb-3" id="chat-header">
                  {(() => {
                    const userProfile = profiles.find((p) => p.id === selectedConv.user_id);
                    return (
                      <div id="chat-user-meta">
                        <h4 className="font-bold text-gray-900 text-sm">Conversation with {userProfile?.display_name || 'Participant'}</h4>
                        <p className="text-xs text-gray-400 font-mono mt-0.5">{selectedConv.user_email}</p>
                      </div>
                    );
                  })()}

                  {(() => {
                    const userProfile = profiles.find((p) => p.id === selectedConv.user_id);
                    if (!userProfile) return null;
                    const isEnabled = userProfile.ai_guide_enabled;
                    return (
                      <button
                        onClick={() => handleToggleUserAi(userProfile)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                          isEnabled ? 'bg-rose-50 text-rose-700 hover:bg-rose-100' : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        }`}
                        id="toggle-user-ai-btn"
                      >
                        {isEnabled ? 'Suspend User Chat' : 'Restore User Chat'}
                      </button>
                    );
                  })()}
                </div>

                <div className="flex-1 overflow-y-auto space-y-4 max-h-[350px] p-2 bg-gray-50/50 rounded-2xl border border-gray-50/80" id="chat-stream">
                  {getConvMessages(selectedConv.id).map((msg) => {
                    const isUser = msg.role === 'user';
                    const isFlagged = msg.flagged;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col max-w-[85%] ${isUser ? 'ml-auto items-end' : 'mr-auto items-start'}`}
                        id={`msg-${msg.id}`}
                      >
                        <span className="text-[9px] text-gray-400 font-mono mb-1 capitalize">
                          {msg.role === 'user' ? 'Participant' : 'Support Assistant'}
                        </span>
                        <div className={`p-3.5 rounded-2xl text-xs leading-relaxed border ${
                          isFlagged
                            ? 'bg-rose-50 border-rose-100 text-rose-950 shadow-sm'
                            : isUser
                              ? 'bg-emerald-800 border-emerald-900 text-white'
                              : 'bg-white border-gray-100 text-gray-800'
                        }`} id="msg-body">
                          <p>{msg.content}</p>
                          {isFlagged && (
                            <div className="mt-3 pt-2 border-t border-rose-200/50 flex items-center justify-between" id="flagged-meta">
                              <span className="text-[10px] font-extrabold text-rose-700 font-mono flex items-center space-x-1">
                                <AlertTriangle className="h-3 w-3" />
                                <span>FILTER ALERT TRIGGERED</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDismissFlag(msg.id)}
                                className="px-2 py-0.5 rounded bg-white text-rose-700 hover:bg-rose-100 text-[10px] font-bold border border-rose-200 transition"
                                id="dismiss-flag-btn"
                              >
                                Dismiss Alert
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 text-gray-400 text-xs" id="no-chat-selection">
                <p className="mt-2 leading-relaxed">Select a conversation thread from the list to preview chat logs, audit real-time messages, or toggle participant security switches.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
