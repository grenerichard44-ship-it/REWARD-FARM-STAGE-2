import React, { useState } from 'react';
import { db } from '../firebase';
import { collection, doc, addDoc, updateDoc } from 'firebase/firestore';
import { Campaign, Farm, Task } from '../types';
import { Sparkles, X, Send, Bot, User, Check, AlertCircle, RefreshCw } from 'lucide-react';

interface GeminiAdminDrawerProps {
  activeTab: string;
  campaigns: Campaign[];
  farms: Farm[];
  tasks: Task[];
  adminEmail: string;
  onRefresh: () => void;
}

interface Message {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  actionPreview?: {
    toolName: string;
    description: string;
    itemCount: number;
    details: any;
    status: 'pending' | 'confirmed' | 'cancelled' | 'executed';
  };
}

export default function GeminiAdminDrawer({
  activeTab,
  campaigns,
  farms,
  tasks,
  adminEmail,
  onRefresh
}: GeminiAdminDrawerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      sender: 'assistant',
      text: `Hello! I am your AI Admin Assistant. I can help search campaigns, draft new items, update farm pricing, or compile reports. How can I assist you on the ${activeTab} page?`
    }
  ]);

  const handleSendMessage = async (textToSend?: string) => {
    const userText = textToSend || input;
    if (!userText.trim()) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      sender: 'user',
      text: userText
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput('');
    setLoading(true);

    const lower = userText.toLowerCase();

    setTimeout(async () => {
      // Allowlisted tool routing logic
      if (lower.includes('paused campaign') || lower.includes('show paused')) {
        const paused = campaigns.filter((c) => c.status === 'paused');
        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            sender: 'assistant',
            text: `Found ${paused.length} paused campaign(s): ${paused.map((p) => p.title).join(', ') || 'None found.'}`
          }
        ]);
      } else if (lower.includes('create draft campaign') || lower.includes('create campaign')) {
        const titleMatch = userText.match(/called\s+(.+)$/i) || userText.match(/campaign\s+(.+)$/i);
        const title = titleMatch ? titleMatch[1] : 'New Draft Campaign';

        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            sender: 'assistant',
            text: `I have prepared an action to create a new draft campaign. Please review and confirm:`,
            actionPreview: {
              toolName: 'createDraftCampaign',
              description: `Create Draft Campaign: "${title}"`,
              itemCount: 1,
              details: { title, status: 'draft' },
              status: 'pending'
            }
          }
        ]);
      } else if (lower.includes('price') || lower.includes('gem') || lower.includes('change price')) {
        const targetFarm = farms[0];
        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            sender: 'assistant',
            text: `I have prepared an action to update farm pricing:`,
            actionPreview: {
              toolName: 'updateFarmPrice',
              description: `Update Price for "${targetFarm?.title || 'Selected Farm'}" to 25.00 GEM`,
              itemCount: 1,
              details: { farmId: targetFarm?.id, newPriceCents: 2500 },
              status: 'pending'
            }
          }
        ]);
      } else if (lower.includes('report') || lower.includes('summarize')) {
        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            sender: 'assistant',
            text: `📊 **7-Day System Activity Summary**\n- Active Campaigns: ${campaigns.filter((c) => c.status === 'published').length}\n- Reusable Farm Products: ${farms.length}\n- Task Registry Total: ${tasks.length}`
          }
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            sender: 'assistant',
            text: `I analyzed your query in the context of the current ${activeTab} page. You can ask me to "show paused campaigns", "create draft campaign called Summer Harvest", "update farm price to 25 GEM", or "prepare a summary report".`
          }
        ]);
      }
      setLoading(false);
    }, 600);
  };

  const handleConfirmAction = async (msgId: string, preview: NonNullable<Message['actionPreview']>) => {
    try {
      if (preview.toolName === 'createDraftCampaign') {
        const ref = await addDoc(collection(db, 'campaigns'), {
          title: preview.details.title,
          description: 'Created via AI Assistant',
          status: 'draft',
          starts_at: new Date().toISOString(),
          ends_at: new Date(Date.now() + 31536000000).toISOString(),
          visual_theme: 'default',
          accent_color: '#2E7D32',
          attached_farm_ids: [],
          attached_task_ids: [],
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });

        await addDoc(collection(db, 'audit_log'), {
          action: 'ai_create_draft_campaign',
          actor: adminEmail,
          target: ref.id,
          details: { AI_assisted: true, campaign_title: preview.details.title },
          created_at: new Date().toISOString()
        });
      } else if (preview.toolName === 'updateFarmPrice' && preview.details.farmId) {
        await updateDoc(doc(db, 'farms', preview.details.farmId), {
          gem_price: preview.details.newPriceCents,
          updated_at: new Date().toISOString()
        });

        await addDoc(collection(db, 'audit_log'), {
          action: 'ai_update_farm_price',
          actor: adminEmail,
          target: preview.details.farmId,
          details: { AI_assisted: true, new_price: preview.details.newPriceCents },
          created_at: new Date().toISOString()
        });
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId && m.actionPreview
            ? {
                ...m,
                text: `✅ Action executed successfully! Written to audit log as AI-assisted action by ${adminEmail}.`,
                actionPreview: { ...m.actionPreview, status: 'executed' }
              }
            : m
        )
      );
      onRefresh();
    } catch (err) {
      console.error('Error executing AI action:', err);
    }
  };

  const handleCancelAction = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.actionPreview
          ? {
              ...m,
              text: '❌ Action cancelled by admin.',
              actionPreview: { ...m.actionPreview, status: 'cancelled' }
            }
          : m
      )
    );
  };

  return (
    <>
      {/* Fixed Sparkle Floating Action Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-6 z-50 w-12 h-12 rounded-full bg-emerald-800 hover:bg-emerald-900 text-white shadow-xl flex items-center justify-center transition-transform hover:scale-105 cursor-pointer border border-emerald-600"
        title="Open Gemini AI Admin Assistant"
        aria-label="Open Gemini AI Admin Assistant"
      >
        <Sparkles className="h-6 w-6 text-amber-300 animate-pulse" />
      </button>

      {/* Slide-out Narrow Chat Drawer */}
      {isOpen && (
        <div className="fixed inset-y-0 right-0 z-50 w-80 md:w-96 bg-white dark:bg-gray-800 border-l border-gray-200 dark:border-gray-700 shadow-2xl flex flex-col font-sans transition-all duration-300">
          {/* Header */}
          <div className="p-4 border-b border-gray-200 dark:border-gray-700 bg-emerald-950 text-white flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Sparkles className="h-5 w-5 text-amber-300" />
              <div>
                <h3 className="font-extrabold text-xs tracking-tight">Gemini AI Assistant</h3>
                <span className="text-[10px] text-emerald-300 font-mono">Context: {activeTab}</span>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-lg text-emerald-200 hover:bg-emerald-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Prompt Suggestion Chips */}
          <div className="p-2 bg-gray-50 dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800 flex items-center space-x-1.5 overflow-x-auto text-[10px]">
            <button
              onClick={() => handleSendMessage('Show paused campaigns')}
              className="px-2.5 py-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full font-medium text-gray-700 dark:text-gray-200 hover:border-emerald-500 shrink-0"
            >
              Show Paused
            </button>
            <button
              onClick={() => handleSendMessage('Create draft campaign called Summer Harvest')}
              className="px-2.5 py-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full font-medium text-gray-700 dark:text-gray-200 hover:border-emerald-500 shrink-0"
            >
              + Draft Campaign
            </button>
            <button
              onClick={() => handleSendMessage('Summarize results from last 7 days')}
              className="px-2.5 py-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full font-medium text-gray-700 dark:text-gray-200 hover:border-emerald-500 shrink-0"
            >
              7-Day Report
            </button>
          </div>

          {/* Messages Body */}
          <div className="flex-1 p-4 overflow-y-auto space-y-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`p-3 rounded-2xl text-xs max-w-[85%] whitespace-pre-line ${
                    m.sender === 'user'
                      ? 'bg-emerald-800 text-white rounded-br-none'
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-bl-none border border-gray-200 dark:border-gray-600'
                  }`}
                >
                  {m.text}
                </div>

                {/* Action Preview Step */}
                {m.actionPreview && m.actionPreview.status === 'pending' && (
                  <div className="mt-2 p-3 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded-xl space-y-2 text-xs w-[85%] font-sans">
                    <div className="font-bold text-amber-900 dark:text-amber-200 flex items-center space-x-1">
                      <AlertCircle className="h-4 w-4 text-amber-600" />
                      <span>Action Preview Required</span>
                    </div>
                    <p className="text-[11px] text-amber-800 dark:text-amber-300">{m.actionPreview.description}</p>
                    <div className="text-[10px] text-gray-500 font-mono">
                      Items affected: {m.actionPreview.itemCount}
                    </div>
                    <div className="flex items-center space-x-2 pt-1">
                      <button
                        onClick={() => handleConfirmAction(m.id, m.actionPreview!)}
                        className="px-3 py-1 bg-emerald-700 text-white rounded text-xs font-bold hover:bg-emerald-800"
                      >
                        Confirm Action
                      </button>
                      <button
                        onClick={() => handleCancelAction(m.id)}
                        className="px-2.5 py-1 border border-gray-300 text-gray-700 dark:text-gray-300 rounded text-xs font-medium"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="flex items-center space-x-2 text-gray-400 text-xs italic">
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                <span>Gemini is thinking...</span>
              </div>
            )}
          </div>

          {/* Input Box */}
          <div className="p-3 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
            <div className="flex items-center space-x-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder="Ask assistant to search, draft, or update..."
                className="flex-1 px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-medium text-gray-900 dark:text-gray-100 focus:outline-none focus:border-emerald-500"
              />
              <button
                onClick={() => handleSendMessage()}
                className="p-2 bg-emerald-800 text-white rounded-xl hover:bg-emerald-900 cursor-pointer"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
