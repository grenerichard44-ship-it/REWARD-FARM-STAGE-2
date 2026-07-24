import React, { useState } from 'react';
import { db } from '../firebase';
import { collection, doc, addDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { Campaign, Farm, Task } from '../types';
import { formatGemAmount } from '../utils/formatters';
import {
  Layers, Plus, Search, Filter, Calendar, Edit2, Trash2, Copy, CheckCircle,
  PauseCircle, ArrowRight, Eye, ChevronRight, X, ArrowLeft, Check, Building2, Sprout, Video, MapPin
} from 'lucide-react';

const AVAILABLE_CITIES = [
  { id: 'global', name: 'Global Program', region: 'All Member Districts & Cities' },
  { id: 'city_nyc', name: 'New York City', region: 'North America (US-EAST)' },
  { id: 'city_london', name: 'London', region: 'Europe (UK-WEST)' },
  { id: 'city_tokyo', name: 'Tokyo', region: 'Asia Pacific (JP-EAST)' },
  { id: 'city_paris', name: 'Paris', region: 'Europe (EU-WEST)' },
  { id: 'city_sf', name: 'San Francisco', region: 'North America (US-WEST)' },
  { id: 'city_nairobi', name: 'Nairobi', region: 'Africa (KE-CENTRAL)' },
  { id: 'city_singapore', name: 'Singapore', region: 'Asia Pacific (SG-CENTRAL)' },
  { id: 'city_sydney', name: 'Sydney', region: 'Oceania (AU-EAST)' },
  { id: 'city_berlin', name: 'Berlin', region: 'Europe (DE-CENTRAL)' },
  { id: 'city_toronto', name: 'Toronto', region: 'North America (CA-CENTRAL)' }
];

interface GlobalCampaignsViewProps {
  campaigns: Campaign[];
  farms: Farm[];
  tasks: Task[];
  onRefresh: () => void;
  adminId: string;
  adminEmail: string;
}

export default function GlobalCampaignsView({
  campaigns,
  farms,
  tasks,
  onRefresh,
  adminId,
  adminEmail
}: GlobalCampaignsViewProps) {
  const [searchTerm, setSearchType] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedCampaignIds, setSelectedCampaignIds] = useState<string[]>([]);
  const [activeCampaignDetail, setActiveCampaignDetail] = useState<Campaign | null>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'tasks' | 'farms' | 'results' | 'activity' | 'settings'>('overview');

  // Guided Builder State
  const [showBuilder, setShowBuilder] = useState(false);
  const [builderStep, setBuilderStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [builderTitle, setBuilderTitle] = useState('');
  const [builderDesc, setBuilderDescription] = useState('');
  const [builderStatus, setBuilderStatus] = useState<'draft' | 'published' | 'paused' | 'closed'>('draft');
  const [builderStartsAt, setBuilderStartsAt] = useState('');
  const [builderEndsAt, setBuilderEndsAt] = useState('');
  const [builderSelectedCities, setBuilderSelectedCities] = useState<string[]>([]);
  const [builderSelectedFarmIds, setBuilderSelectedFarmIds] = useState<string[]>([]);
  const [builderSelectedTaskIds, setBuilderSelectedTaskIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const filteredCampaigns = campaigns.filter((c) => {
    const matchesSearch = c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.description && c.description.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedCampaignIds(filteredCampaigns.map((c) => c.id));
    } else {
      setSelectedCampaignIds([]);
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedCampaignIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleBulkStatusChange = async (newStatus: 'published' | 'paused' | 'closed') => {
    if (selectedCampaignIds.length === 0) return;
    setSaving(true);
    try {
      for (const id of selectedCampaignIds) {
        await updateDoc(doc(db, 'campaigns', id), {
          status: newStatus,
          updated_at: new Date().toISOString()
        });
        await addDoc(collection(db, 'audit_log'), {
          action: `bulk_campaign_status_${newStatus}`,
          actor: adminEmail,
          target: id,
          created_at: new Date().toISOString()
        });
      }
      setSelectedCampaignIds([]);
      onRefresh();
    } catch (err) {
      console.error('Error updating bulk campaign status:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleOpenBuilder = (camp?: Campaign) => {
    if (camp) {
      setBuilderTitle(camp.title);
      setBuilderDescription(camp.description || '');
      setBuilderStatus(camp.status);
      setBuilderStartsAt(camp.starts_at ? camp.starts_at.split('T')[0] : '');
      setBuilderEndsAt(camp.ends_at ? camp.ends_at.split('T')[0] : '');
      setBuilderSelectedCities((camp as any).target_cities || ['global']);
      setBuilderSelectedFarmIds(camp.attached_farm_ids || []);
      setBuilderSelectedTaskIds(camp.attached_task_ids || []);
    } else {
      setBuilderTitle('');
      setBuilderDescription('');
      setBuilderStatus('draft');
      setBuilderStartsAt('');
      setBuilderEndsAt('');
      setBuilderSelectedCities(['global']);
      setBuilderSelectedFarmIds([]);
      setBuilderSelectedTaskIds([]);
    }
    setBuilderStep(1);
    setShowBuilder(true);
  };

  const handleSaveCampaign = async (statusOverride?: 'published' | 'draft') => {
    if (!builderTitle.trim()) return;
    setSaving(true);
    try {
      const payload = {
        title: builderTitle.trim(),
        description: builderDesc.trim(),
        status: statusOverride || builderStatus,
        starts_at: builderStartsAt ? new Date(builderStartsAt).toISOString() : new Date().toISOString(),
        ends_at: builderEndsAt ? new Date(builderEndsAt).toISOString() : new Date(Date.now() + 31536000000).toISOString(),
        visual_theme: 'default',
        accent_color: '#2E7D32',
        attached_farm_ids: builderSelectedFarmIds,
        attached_task_ids: builderSelectedTaskIds,
        target_cities: builderSelectedCities.length > 0 ? builderSelectedCities : ['global'],
        updated_at: new Date().toISOString()
      };

      const ref = await addDoc(collection(db, 'campaigns'), {
        ...payload,
        created_at: new Date().toISOString()
      });

      await addDoc(collection(db, 'audit_log'), {
        action: 'create_global_campaign',
        actor: adminEmail,
        target: ref.id,
        created_at: new Date().toISOString()
      });

      setShowBuilder(false);
      onRefresh();
    } catch (err) {
      console.error('Error saving campaign:', err);
    } finally {
      setSaving(false);
    }
  };

  // Render Full Campaign Detail View if selected
  if (activeCampaignDetail) {
    const linkedFarms = farms.filter((f) => f.attached_campaign_ids?.includes(activeCampaignDetail.id) || activeCampaignDetail.attached_farm_ids?.includes(f.id));
    const linkedTasks = tasks.filter((t) => t.campaign_id === activeCampaignDetail.id || activeCampaignDetail.attached_task_ids?.includes(t.id));
    const totalPossibleGemCents = linkedTasks.reduce((acc, t) => acc + (t.reward_cents || 0), 0);

    return (
      <div className="space-y-6 font-sans">
        {/* Breadcrumb & Navigation */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2 text-xs text-gray-500 dark:text-gray-400">
            <button
              onClick={() => setActiveCampaignDetail(null)}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center space-x-1 font-medium transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Campaigns</span>
            </button>
            <span>/</span>
            <span className="text-gray-900 dark:text-gray-100 font-bold">{activeCampaignDetail.title}</span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => handleOpenBuilder(activeCampaignDetail)}
              className="px-3 py-1.5 bg-emerald-800 text-white rounded-lg hover:bg-emerald-900 text-xs font-semibold flex items-center space-x-1 transition-colors"
            >
              <Edit2 className="h-3.5 w-3.5" />
              <span>Edit Campaign</span>
            </button>
          </div>
        </div>

        {/* Campaign Header Card */}
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center space-x-3">
                <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100">{activeCampaignDetail.title}</h1>
                <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                  activeCampaignDetail.status === 'published' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' :
                  activeCampaignDetail.status === 'paused' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' :
                  'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
                }`}>
                  {activeCampaignDetail.status === 'published' ? 'Live' : activeCampaignDetail.status}
                </span>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{activeCampaignDetail.description || 'No campaign description set.'}</p>
            </div>

            {/* Quick Metrics Strip */}
            <div className="flex items-center gap-6 bg-gray-50 dark:bg-gray-900/80 p-4 rounded-xl border border-gray-100 dark:border-gray-800">
              <div>
                <span className="text-[10px] uppercase tracking-wider font-bold text-gray-400">Farms</span>
                <p className="text-lg font-black text-gray-900 dark:text-gray-100">{linkedFarms.length}</p>
              </div>
              <div className="w-px h-8 bg-gray-200 dark:bg-gray-700" />
              <div>
                <span className="text-[10px] uppercase tracking-wider font-bold text-gray-400">Tasks</span>
                <p className="text-lg font-black text-gray-900 dark:text-gray-100">{linkedTasks.length}</p>
              </div>
              <div className="w-px h-8 bg-gray-200 dark:bg-gray-700" />
              <div>
                <span className="text-[10px] uppercase tracking-wider font-bold text-gray-400">Total GEM Pool</span>
                <p className="text-lg font-black text-emerald-600 dark:text-emerald-400">{formatGemAmount(totalPossibleGemCents)}</p>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center space-x-1 border-b border-gray-200 dark:border-gray-700 pt-2">
            {(['overview', 'tasks', 'farms', 'results', 'activity', 'settings'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setDetailTab(tab)}
                className={`px-4 py-2 text-xs font-bold border-b-2 capitalize transition-colors ${
                  detailTab === tab
                    ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                    : 'border-transparent text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Content Panes */}
        {detailTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 space-y-3">
              <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">Schedule & Visibility</h3>
              <div className="text-xs space-y-2 text-gray-600 dark:text-gray-300">
                <div className="flex justify-between py-1 border-b border-gray-100 dark:border-gray-700">
                  <span>Start Date</span>
                  <span className="font-mono font-semibold">{activeCampaignDetail.starts_at ? new Date(activeCampaignDetail.starts_at).toLocaleDateString() : 'Immediate'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-gray-100 dark:border-gray-700">
                  <span>End Date</span>
                  <span className="font-mono font-semibold">{activeCampaignDetail.ends_at ? new Date(activeCampaignDetail.ends_at).toLocaleDateString() : 'Ongoing'}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span>Target Region / City</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">Global Program</span>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 space-y-3">
              <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">Attached Farms Overview</h3>
              {linkedFarms.length === 0 ? (
                <p className="text-xs text-gray-400">No farms attached to this campaign.</p>
              ) : (
                <div className="space-y-2">
                  {linkedFarms.map((f) => (
                    <div key={f.id} className="flex items-center justify-between text-xs p-2 bg-gray-50 dark:bg-gray-900 rounded-lg">
                      <span className="font-bold text-gray-900 dark:text-gray-100">{f.title}</span>
                      <span className="font-mono font-semibold text-emerald-600">{formatGemAmount(f.gem_price)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {detailTab === 'tasks' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 space-y-4">
            <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">Campaign Tasks</h3>
            {linkedTasks.length === 0 ? (
              <p className="text-xs text-gray-400">No tasks attached to this campaign.</p>
            ) : (
              <div className="space-y-2">
                {linkedTasks.map((t) => (
                  <div key={t.id} className="flex items-center justify-between p-3 border border-gray-100 dark:border-gray-700 rounded-xl text-xs">
                    <div>
                      <h4 className="font-bold text-gray-900 dark:text-gray-100">{t.title}</h4>
                      <p className="text-gray-500 text-[11px]">{t.instructions}</p>
                    </div>
                    <span className="font-mono font-bold text-emerald-600">{formatGemAmount(t.reward_cents)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {detailTab === 'farms' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 space-y-4">
            <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">Attached Farms</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {linkedFarms.map((f) => (
                <div key={f.id} className="p-4 border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-900 space-y-2">
                  <div className="font-bold text-sm text-gray-900 dark:text-gray-100">{f.title}</div>
                  <p className="text-xs text-gray-500 line-clamp-2">{f.description}</p>
                  <div className="pt-2 border-t border-gray-200 dark:border-gray-800 flex justify-between items-center text-xs">
                    <span className="text-gray-400">Price</span>
                    <span className="font-mono font-bold text-emerald-600">{formatGemAmount(f.gem_price)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {detailTab === 'results' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 space-y-4">
            <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">Campaign Analytics & Results</h3>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-100 dark:border-emerald-800">
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase">Starts</span>
                <p className="text-2xl font-black text-emerald-900 dark:text-emerald-100">0</p>
              </div>
              <div className="p-4 bg-blue-50 dark:bg-blue-950/40 rounded-xl border border-blue-100 dark:border-blue-800">
                <span className="text-xs font-bold text-blue-800 dark:text-blue-300 uppercase">Completions</span>
                <p className="text-2xl font-black text-blue-900 dark:text-blue-100">0</p>
              </div>
              <div className="p-4 bg-purple-50 dark:bg-purple-950/40 rounded-xl border border-purple-100 dark:border-purple-800">
                <span className="text-xs font-bold text-purple-800 dark:text-purple-300 uppercase">Total Rewards Distributed</span>
                <p className="text-2xl font-black text-purple-900 dark:text-purple-100">0 GEM</p>
              </div>
            </div>
          </div>
        )}

        {detailTab === 'activity' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5">
            <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100 mb-2">Audit History</h3>
            <p className="text-xs text-gray-500">Live operational events logged for this campaign appear in the main Audit Log.</p>
          </div>
        )}

        {detailTab === 'settings' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 space-y-4">
            <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">Campaign Configuration</h3>
            <button
              onClick={() => handleOpenBuilder(activeCampaignDetail)}
              className="px-4 py-2 bg-emerald-800 text-white rounded-lg text-xs font-semibold hover:bg-emerald-900"
            >
              Open Guided Form Editor
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 font-sans">
      {/* Header & Purpose Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight flex items-center space-x-2">
            <Layers className="text-emerald-700 dark:text-emerald-400 h-6 w-6" />
            <span>Campaigns Registry</span>
          </h1>
        </div>

        <button
          onClick={() => handleOpenBuilder()}
          className="px-4 py-2.5 bg-emerald-800 text-white font-bold text-xs rounded-xl hover:bg-emerald-900 shadow-sm transition-all flex items-center space-x-2 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Create New Campaign</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Total Campaigns</span>
          <p className="text-xl font-black text-gray-900 dark:text-gray-100 mt-1">{campaigns.length}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Live Campaigns</span>
          <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            {campaigns.filter((c) => c.status === 'published').length}
          </p>
        </div>
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Paused</span>
          <p className="text-xl font-black text-amber-600 dark:text-amber-400 mt-1">
            {campaigns.filter((c) => c.status === 'paused').length}
          </p>
        </div>
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Draft / Closed</span>
          <p className="text-xl font-black text-gray-700 dark:text-gray-300 mt-1">
            {campaigns.filter((c) => c.status === 'draft' || c.status === 'closed').length}
          </p>
        </div>
      </div>

      {/* Controls & Search Strip */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-3 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center space-x-2 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-gray-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchType(e.target.value)}
              placeholder="Search campaigns by title or description..."
              className="w-full pl-9 pr-3 py-1.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-xs font-medium text-gray-900 dark:text-gray-100 focus:outline-none focus:border-emerald-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-xs font-medium text-gray-700 dark:text-gray-300 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="published">Live</option>
            <option value="paused">Paused</option>
            <option value="draft">Draft</option>
            <option value="closed">Ended</option>
          </select>
        </div>

        {/* Bulk Action Controls */}
        {selectedCampaignIds.length > 0 && (
          <div className="flex items-center space-x-2 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-3 py-1 rounded-lg">
            <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
              {selectedCampaignIds.length} Selected
            </span>
            <button
              onClick={() => handleBulkStatusChange('published')}
              className="px-2 py-1 bg-emerald-700 text-white rounded text-[11px] font-semibold hover:bg-emerald-800"
            >
              Go Live
            </button>
            <button
              onClick={() => handleBulkStatusChange('paused')}
              className="px-2 py-1 bg-amber-600 text-white rounded text-[11px] font-semibold hover:bg-amber-700"
            >
              Pause
            </button>
            <button
              onClick={() => handleBulkStatusChange('closed')}
              className="px-2 py-1 bg-gray-700 text-white rounded text-[11px] font-semibold hover:bg-gray-800"
            >
              End
            </button>
          </div>
        )}
      </div>

      {/* Main Clean Table View */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 dark:bg-gray-900/60 border-b border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="p-3.5 w-8">
                  <input
                    type="checkbox"
                    onChange={handleSelectAll}
                    checked={selectedCampaignIds.length === filteredCampaigns.length && filteredCampaigns.length > 0}
                    className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                </th>
                <th className="p-3.5">Campaign</th>
                <th className="p-3.5">Region / City</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-center">Farms</th>
                <th className="p-3.5 text-center">Tasks</th>
                <th className="p-3.5">Reward Total</th>
                <th className="p-3.5">Schedule</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y border-gray-100 dark:divide-gray-700/60">
              {filteredCampaigns.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-gray-400 text-xs">
                    No campaigns match the current criteria. Click "Create New Campaign" to get started.
                  </td>
                </tr>
              ) : (
                filteredCampaigns.map((camp) => {
                  const linkedFarms = farms.filter((f) => f.attached_campaign_ids?.includes(camp.id) || camp.attached_farm_ids?.includes(f.id));
                  const linkedTasks = tasks.filter((t) => t.campaign_id === camp.id || camp.attached_task_ids?.includes(t.id));
                  const rewardTotalCents = linkedTasks.reduce((acc, t) => acc + (t.reward_cents || 0), 0);

                  return (
                    <tr
                      key={camp.id}
                      onClick={() => setActiveCampaignDetail(camp)}
                      className="hover:bg-gray-50/80 dark:hover:bg-gray-700/40 transition-colors cursor-pointer"
                    >
                      <td className="p-3.5" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedCampaignIds.includes(camp.id)}
                          onChange={() => handleToggleSelect(camp.id)}
                          className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                      </td>
                      <td className="p-3.5">
                        <div className="font-bold text-gray-900 dark:text-gray-100">{camp.title}</div>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 line-clamp-1">{camp.description || 'No description'}</p>
                      </td>
                      <td className="p-3.5">
                        <div className="flex flex-wrap gap-1">
                          {((camp as any).target_cities && (camp as any).target_cities.length > 0) ? (
                            (camp as any).target_cities.slice(0, 2).map((cityId: string) => {
                              const match = AVAILABLE_CITIES.find((c) => c.id === cityId);
                              return (
                                <span key={cityId} className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                  {match ? match.name : cityId}
                                </span>
                              );
                            })
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                              Global Program
                            </span>
                          )}
                          {(camp as any).target_cities && (camp as any).target_cities.length > 2 && (
                            <span className="text-[10px] text-gray-400 font-bold self-center">
                              +{(camp as any).target_cities.length - 2} more
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3.5">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          camp.status === 'published' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' :
                          camp.status === 'paused' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' :
                          'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
                        }`}>
                          {camp.status === 'published' ? 'Live' : camp.status}
                        </span>
                      </td>
                      <td className="p-3.5 text-center font-bold font-mono text-gray-800 dark:text-gray-200">
                        {linkedFarms.length}
                      </td>
                      <td className="p-3.5 text-center font-bold font-mono text-gray-800 dark:text-gray-200">
                        {linkedTasks.length}
                      </td>
                      <td className="p-3.5 font-bold font-mono text-emerald-600 dark:text-emerald-400">
                        {formatGemAmount(rewardTotalCents)}
                      </td>
                      <td className="p-3.5 text-gray-500 text-[11px] font-mono">
                        {camp.starts_at ? new Date(camp.starts_at).toLocaleDateString() : 'Active'}
                      </td>
                      <td className="p-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end space-x-1">
                          <button
                            onClick={() => setActiveCampaignDetail(camp)}
                            className="p-1.5 text-gray-500 hover:text-emerald-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                            title="Open Detail View"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleOpenBuilder(camp)}
                            className="p-1.5 text-gray-500 hover:text-blue-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                            title="Edit Campaign"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 8: Guided Full-Page Campaign Builder Drawer / Modal */}
      {showBuilder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden font-sans">
            {/* Header */}
            <div className="p-5 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-gray-900 dark:text-gray-100">Guided Campaign Builder</h2>
                <p className="text-xs text-gray-500">Step {builderStep} of 5 — {
                  builderStep === 1 ? 'Campaign Basics' :
                  builderStep === 2 ? 'Placement & Cities' :
                  builderStep === 3 ? 'Reusable Farms' :
                  builderStep === 4 ? 'Tasks & Milestones' :
                  'Review & Publish'
                }</p>
              </div>
              <button
                onClick={() => setShowBuilder(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Stepper Progress Bar */}
            <div className="flex border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
              {[1, 2, 3, 4, 5].map((step) => (
                <div
                  key={step}
                  onClick={() => setBuilderStep(step as any)}
                  className={`flex-1 py-2 text-center text-xs font-bold cursor-pointer transition-colors ${
                    builderStep === step
                      ? 'bg-emerald-800 text-white'
                      : step < builderStep
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'text-gray-400'
                  }`}
                >
                  Step {step}
                </div>
              ))}
            </div>

            {/* Step Body */}
            <div className="p-6 flex-1 overflow-y-auto space-y-4">
              {builderStep === 1 && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Campaign Title</label>
                    <input
                      type="text"
                      value={builderTitle}
                      onChange={(e) => setBuilderTitle(e.target.value)}
                      placeholder="e.g. Summer Harvest & Reflection Pass"
                      className="w-full px-3 py-2 border rounded-xl text-xs bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Short Description</label>
                    <textarea
                      value={builderDesc}
                      onChange={(e) => setBuilderDescription(e.target.value)}
                      rows={3}
                      placeholder="Describe the main objectives and rewards of this campaign..."
                      className="w-full px-3 py-2 border rounded-xl text-xs bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Start Date</label>
                      <input
                        type="date"
                        value={builderStartsAt}
                        onChange={(e) => setBuilderStartsAt(e.target.value)}
                        className="w-full px-3 py-2 border rounded-xl text-xs bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">End Date</label>
                      <input
                        type="date"
                        value={builderEndsAt}
                        onChange={(e) => setBuilderEndsAt(e.target.value)}
                        className="w-full px-3 py-2 border rounded-xl text-xs bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100"
                      />
                    </div>
                  </div>
                </div>
              )}

              {builderStep === 2 && (
                <div className="space-y-3 font-sans">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-xs text-gray-900 dark:text-gray-100">Select Target Cities / Regions</h3>
                      <p className="text-[11px] text-gray-500">Choose all locations where this campaign & reward distribution will be active.</p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => setBuilderSelectedCities(AVAILABLE_CITIES.map((c) => c.id))}
                        className="text-[11px] font-bold text-emerald-600 hover:underline"
                      >
                        Select All
                      </button>
                      <span className="text-gray-300">|</span>
                      <button
                        type="button"
                        onClick={() => setBuilderSelectedCities([])}
                        className="text-[11px] font-bold text-gray-500 hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 max-h-64 overflow-y-auto pr-1">
                    {AVAILABLE_CITIES.map((city) => {
                      const isChecked = builderSelectedCities.includes(city.id);
                      return (
                        <div
                          key={city.id}
                          onClick={() => {
                            setBuilderSelectedCities((prev) =>
                              prev.includes(city.id) ? prev.filter((c) => c !== city.id) : [...prev, city.id]
                            );
                          }}
                          className={`p-3 rounded-xl border flex items-center justify-between text-xs cursor-pointer transition-all ${
                            isChecked
                              ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 shadow-xs font-bold'
                              : 'border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-700 dark:text-gray-300 hover:border-gray-300'
                          }`}
                        >
                          <div className="flex items-center space-x-2.5">
                            {city.id === 'global' ? (
                              <Building2 className="h-4 w-4 text-emerald-600 shrink-0" />
                            ) : (
                              <MapPin className="h-4 w-4 text-emerald-600 shrink-0" />
                            )}
                            <div>
                              <span className="font-bold block text-xs">{city.name}</span>
                              <span className="text-[10px] text-gray-500 dark:text-gray-400 font-normal">{city.region}</span>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            {isChecked ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 dark:bg-emerald-900/80 text-emerald-800 dark:text-emerald-200">
                                <Check className="h-3 w-3 mr-0.5" /> Selected
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold text-gray-400">Click to add</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {builderStep === 3 && (
                <div className="space-y-3">
                  <h3 className="font-bold text-xs text-gray-900 dark:text-gray-100">Attach Reusable Farms</h3>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {farms.map((f) => {
                      const isChecked = builderSelectedFarmIds.includes(f.id);
                      return (
                        <div
                          key={f.id}
                          onClick={() => {
                            setBuilderSelectedFarmIds((prev) =>
                              prev.includes(f.id) ? prev.filter((i) => i !== f.id) : [...prev, f.id]
                            );
                          }}
                          className={`p-3 rounded-xl border flex items-center justify-between text-xs cursor-pointer ${
                            isChecked
                              ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40'
                              : 'border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900'
                          }`}
                        >
                          <div>
                            <span className="font-bold text-gray-900 dark:text-gray-100">{f.title}</span>
                            <span className="ml-2 font-mono text-emerald-600">{formatGemAmount(f.gem_price)}</span>
                          </div>
                          {isChecked && <Check className="h-4 w-4 text-emerald-600" />}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {builderStep === 4 && (
                <div className="space-y-3">
                  <h3 className="font-bold text-xs text-gray-900 dark:text-gray-100">Select Campaign Tasks</h3>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {tasks.map((t) => {
                      const isChecked = builderSelectedTaskIds.includes(t.id);
                      return (
                        <div
                          key={t.id}
                          onClick={() => {
                            setBuilderSelectedTaskIds((prev) =>
                              prev.includes(t.id) ? prev.filter((i) => i !== t.id) : [...prev, t.id]
                            );
                          }}
                          className={`p-3 rounded-xl border flex items-center justify-between text-xs cursor-pointer ${
                            isChecked
                              ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40'
                              : 'border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900'
                          }`}
                        >
                          <div>
                            <span className="font-bold text-gray-900 dark:text-gray-100">{t.title}</span>
                            <p className="text-[11px] text-gray-500">{t.instructions}</p>
                          </div>
                          {isChecked && <Check className="h-4 w-4 text-emerald-600" />}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {builderStep === 5 && (
                <div className="space-y-4">
                  <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 space-y-3">
                    <h4 className="font-bold text-xs text-gray-900 dark:text-gray-100">Summary Review</h4>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-gray-400 block">Title & Description</span>
                      <p className="text-xs text-gray-900 dark:text-gray-100 font-bold">{builderTitle || 'Untitled Campaign'}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{builderDesc || 'No description provided.'}</p>
                    </div>

                    <div className="pt-2 border-t border-gray-200 dark:border-gray-800 text-[11px] text-gray-500 space-y-1.5">
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-gray-600 dark:text-gray-400">Target Locations:</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {builderSelectedCities.length > 0
                            ? builderSelectedCities.map((id) => AVAILABLE_CITIES.find((c) => c.id === id)?.name || id).join(', ')
                            : 'Global Program'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-gray-600 dark:text-gray-400">Farms Attached:</span>
                        <span className="font-bold text-amber-600">{builderSelectedFarmIds.length} Farms</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-gray-600 dark:text-gray-400">Tasks Attached:</span>
                        <span className="font-bold text-indigo-600">{builderSelectedTaskIds.length} Tasks</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Actions */}
            <div className="p-4 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between bg-gray-50 dark:bg-gray-900">
              {builderStep > 1 ? (
                <button
                  onClick={() => setBuilderStep((prev) => (prev - 1) as any)}
                  className="px-3 py-1.5 border border-gray-300 dark:border-gray-600 rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-200"
                >
                  Back
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center space-x-2">
                {builderStep < 5 ? (
                  <button
                    onClick={() => setBuilderStep((prev) => (prev + 1) as any)}
                    className="px-4 py-2 bg-emerald-800 text-white rounded-lg text-xs font-bold hover:bg-emerald-900"
                  >
                    Next Step
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => handleSaveCampaign('draft')}
                      disabled={saving}
                      className="px-3 py-2 border border-gray-300 text-gray-700 dark:text-gray-200 rounded-lg text-xs font-semibold"
                    >
                      Save Draft
                    </button>
                    <button
                      onClick={() => handleSaveCampaign('published')}
                      disabled={saving}
                      className="px-4 py-2 bg-emerald-800 text-white rounded-lg text-xs font-bold hover:bg-emerald-900"
                    >
                      {saving ? 'Saving...' : 'Go Live'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
