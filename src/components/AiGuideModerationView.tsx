import React, { useState } from 'react';
import { db } from '../firebase';
import { collection, doc, addDoc, updateDoc } from 'firebase/firestore';
import { AiConversation, AiMessage, Profile } from '../types';
import { MessageSquareCode, ShieldAlert, Check, ToggleLeft, ToggleRight, Search, Clock, Trash, AlertTriangle, EyeOff } from 'lucide-react';

interface AiGuideModerationViewProps {
  conversations: AiConversation[];
  messages: AiMessage[];
  profiles: Profile[];
  onRefresh: () => void;
  adminId: string;
  adminEmail: string;
}

export default function AiGuideModerationView({
  conversations,
  messages,
  profiles,
  onRefresh,
  adminId,
  adminEmail
}: AiGuideModerationViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedConv, setSelectedConv] = useState<AiConversation | null>(null);

  // Global Kill Switch state (we'll simulate or read from first active profiles/metadata)
  const isGlobalAiDisabled = profiles.every((p) => !p.ai_guide_enabled);

  const handleToggleGlobalAi = async () => {
    const nextState = isGlobalAiDisabled; // true if turning on, false if turning off
    if (!window.confirm(`Are you sure you want to ${nextState ? 'enable' : 'disable'} the AI Guide platform-wide?`)) return;

    try {
      // Set all user profiles' ai_guide_enabled to nextState
      for (const p of profiles) {
        const ref = doc(db, 'profiles', p.id);
        await updateDoc(ref, {
          ai_guide_enabled: nextState,
          updated_at: new Date().toISOString()
        });
      }

      // Audit Log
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

      // Audit Log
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
      await updateDoc(ref, {
        flagged: false
      });

      onRefresh();
    } catch (err) {
      console.error('Error dismissing flag:', err);
    }
  };

  // Filter conversations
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
    <div className="space-y-8 p-1 font-sans" id="ai-moderation-container">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4" id="ai-header">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight flex items-center space-x-2">
            <MessageSquareCode className="text-emerald-800 h-6 w-6" />
            <span>Support Chats Moderator</span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Monitor participant chats, review automated alerts, or pause chat services globally.
          </p>
        </div>

        {/* Global Kill Switch matching Picture 9 description */}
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
              <span>CHAT SERVICE IS PAUSED GLOBALLY (Click to resume)</span>
            </>
          ) : (
            <>
              <ToggleRight className="h-4 w-4 text-emerald-300" />
              <span>CHAT SERVICE ACTIVE (Click to suspend all)</span>
            </>
          )}
        </button>
      </div>

      {/* Main Grid split */}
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
              const userProfile = profiles.find((p) => p.id === conv.user_id);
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
                      {conv.user_email || 'akira.tanaka@gmail.com'}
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
              {/* Header meta */}
              <div className="flex items-center justify-between border-b border-gray-50 pb-3" id="chat-header">
                {(() => {
                  const userProfile = profiles.find((p) => p.id === selectedConv.user_id);
                  return (
                    <div id="chat-user-meta">
                      <h4 className="font-bold text-gray-900 text-sm">Conversation with {userProfile?.display_name || 'Akira Tanaka'}</h4>
                      <p className="text-xs text-gray-400 font-mono mt-0.5">{selectedConv.user_email}</p>
                    </div>
                  );
                })()}

                {/* User Kill switch */}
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

              {/* Chat messages stream */}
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
              <span>💬</span>
              <p className="mt-2 leading-relaxed">Select a conversation thread from the list to preview chat logs, audit real-time messages, or toggle participant security switches.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
