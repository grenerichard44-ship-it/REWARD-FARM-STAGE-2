import React, { useState } from 'react';
import { db } from '../firebase';
import { collection, doc, addDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { Farm, Campaign, Task } from '../types';
import TaskEditModal from './TaskEditModal';
import { formatGemAmount } from '../utils/formatters';
import {
  Sprout, Plus, MapPin, Edit2, Trash2, X, Circle, CheckSquare, Coins, Users,
  Layers, Unlink, Eye, Search, Filter, ArrowLeft, Building2, Check
} from 'lucide-react';

interface FarmsViewProps {
  farms: Farm[];
  campaigns: Campaign[];
  tasks: Task[];
  onRefresh: () => void;
  adminId: string;
  adminEmail: string;
}

export default function FarmsView({
  farms,
  campaigns,
  tasks,
  onRefresh,
  adminId,
  adminEmail
}: FarmsViewProps) {
  const [showModal, setShowModal] = useState(false);
  const [editingFarm, setEditingFarm] = useState<Farm | null>(null);
  const [activeFarmDetail, setActiveFarmDetail] = useState<Farm | null>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'pricing' | 'placement' | 'tasks' | 'owners' | 'results' | 'activity' | 'settings'>('overview');

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [showPlacementPicker, setShowPlacementPicker] = useState(false);
  const [citySearch, setCitySearch] = useState('');

  // Form states (with updated labels)
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [gemPrice, setGemPrice] = useState(1000); // in CENTS (10.00 GEM)
  const [capacityLimit, setCapacityLimit] = useState(100);
  const [supplyLimit, setSupplyLimit] = useState(500);
  const [expectedActivityLevel, setExpectedActivityLevel] = useState<'low' | 'medium' | 'high'>('medium');
  const [attachedCampaignIds, setAttachedCampaignIds] = useState<string[]>([]);

  // Task Edit Modal
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<Task | null>(null);

  const openAddModal = () => {
    setTitle('');
    setDescription('');
    setGemPrice(1000);
    setCapacityLimit(100);
    setSupplyLimit(500);
    setExpectedActivityLevel('medium');
    setAttachedCampaignIds([]);
    setEditingFarm(null);
    setShowModal(true);
  };

  const openEditModal = (farm: Farm) => {
    setEditingFarm(farm);
    setTitle(farm.title);
    setDescription(farm.description);
    setGemPrice(farm.gem_price);
    setCapacityLimit(farm.capacity_limit);
    setSupplyLimit(farm.supply_limit);
    setExpectedActivityLevel(farm.expected_activity_level);
    setAttachedCampaignIds(farm.attached_campaign_ids || []);
    setShowModal(true);
  };

  const handleCampaignToggle = (id: string) => {
    if (attachedCampaignIds.includes(id)) {
      setAttachedCampaignIds(attachedCampaignIds.filter(cId => cId !== id));
    } else {
      setAttachedCampaignIds([...attachedCampaignIds, id]);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      const data = {
        title,
        description,
        gem_price: Number(gemPrice),
        capacity_limit: Number(capacityLimit),
        supply_limit: Number(supplyLimit),
        expected_activity_level: expectedActivityLevel,
        attached_campaign_ids: attachedCampaignIds,
        updated_at: new Date().toISOString()
      };

      if (editingFarm) {
        const ref = doc(db, 'farms', editingFarm.id);
        await updateDoc(ref, data);

        await addDoc(collection(db, 'audit_log'), {
          actor_id: adminId,
          actor_email: adminEmail,
          action: 'farm.edit',
          target_table: 'farms',
          target_id: editingFarm.id,
          before_state: { title: editingFarm.title, gem_price: editingFarm.gem_price },
          after_state: data,
          created_at: new Date().toISOString()
        });
      } else {
        const newFarm = {
          ...data,
          status: 'published' as const,
          ownership_count: 0,
          created_at: new Date().toISOString()
        };
        const ref = await addDoc(collection(db, 'farms'), newFarm);

        await addDoc(collection(db, 'audit_log'), {
          actor_id: adminId,
          actor_email: adminEmail,
          action: 'farm.create',
          target_table: 'farms',
          target_id: ref.id,
          before_state: null,
          after_state: newFarm,
          created_at: new Date().toISOString()
        });
      }

      setShowModal(false);
      onRefresh();
    } catch (err) {
      console.error('Error saving farm:', err);
    }
  };

  const handleDelete = async (farm: Farm) => {
    if (!window.confirm(`Are you sure you want to retire farm "${farm.title}"?`)) return;
    try {
      await deleteDoc(doc(db, 'farms', farm.id));

      await addDoc(collection(db, 'audit_log'), {
        actor_id: adminId,
        actor_email: adminEmail,
        action: 'farm.delete',
        target_table: 'farms',
        target_id: farm.id,
        before_state: farm,
        after_state: null,
        created_at: new Date().toISOString()
      });

      onRefresh();
    } catch (err) {
      console.error('Error deleting farm:', err);
    }
  };

  const filteredFarms = farms.filter((f) =>
    f.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (f.description && f.description.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  // Render Farm Detail View if selected
  if (activeFarmDetail) {
    const farmTasks = tasks.filter((t) => t.farm_id === activeFarmDetail.id);
    const activePlacements = campaigns.filter((c) =>
      activeFarmDetail.attached_campaign_ids?.includes(c.id)
    );

    return (
      <div className="space-y-6 font-sans">
        {/* Breadcrumb & Navigation */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2 text-xs text-gray-500 dark:text-gray-400">
            <button
              onClick={() => setActiveFarmDetail(null)}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center space-x-1 font-medium transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Farms</span>
            </button>
            <span>/</span>
            <span className="text-gray-900 dark:text-gray-100 font-bold">{activeFarmDetail.title}</span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => openEditModal(activeFarmDetail)}
              className="px-3 py-1.5 bg-emerald-800 text-white rounded-lg hover:bg-emerald-900 text-xs font-semibold flex items-center space-x-1 transition-colors"
            >
              <Edit2 className="h-3.5 w-3.5" />
              <span>Edit Specs</span>
            </button>
          </div>
        </div>

        {/* Farm Header Card */}
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center space-x-3">
                <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100">{activeFarmDetail.title}</h1>
                <span className="px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  {formatGemAmount(activeFarmDetail.gem_price)}
                </span>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{activeFarmDetail.description || 'No description provided.'}</p>
            </div>

            <div className="flex items-center gap-6 bg-gray-50 dark:bg-gray-900/80 p-4 rounded-xl border border-gray-100 dark:border-gray-800">
              <div>
                <span className="text-[10px] uppercase tracking-wider font-bold text-gray-400 block">Cities</span>
                <p className="text-lg font-black text-gray-900 dark:text-gray-100">{activePlacements.length}</p>
              </div>
              <div className="w-px h-8 bg-gray-200 dark:bg-gray-700" />
              <div>
                <span className="text-[10px] uppercase tracking-wider font-bold text-gray-400 block">Stocked Tasks</span>
                <p className="text-lg font-black text-gray-900 dark:text-gray-100">{farmTasks.length}</p>
              </div>
              <div className="w-px h-8 bg-gray-200 dark:bg-gray-700" />
              <div>
                <span className="text-[10px] uppercase tracking-wider font-bold text-gray-400 block">Owners</span>
                <p className="text-lg font-black text-emerald-600 dark:text-emerald-400">{activeFarmDetail.ownership_count || 0}</p>
              </div>
            </div>
          </div>

          {/* Farm Detail Tabs */}
          <div className="flex items-center space-x-1 border-b border-gray-200 dark:border-gray-700 pt-2 overflow-x-auto">
            {(['overview', 'pricing', 'placement', 'tasks', 'owners', 'results', 'activity', 'settings'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setDetailTab(tab)}
                className={`px-3.5 py-2 text-xs font-bold border-b-2 capitalize transition-colors shrink-0 ${
                  detailTab === tab
                    ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                    : 'border-transparent text-gray-500 hover:text-gray-800 dark:text-gray-400'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Detail Panes */}
        {detailTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 space-y-3">
              <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">Product Specification</h3>
              <div className="text-xs space-y-2 text-gray-600 dark:text-gray-300">
                <div className="flex justify-between py-1 border-b border-gray-100 dark:border-gray-700">
                  <span>Price</span>
                  <span className="font-mono font-bold text-emerald-600">{formatGemAmount(activeFarmDetail.gem_price)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-gray-100 dark:border-gray-700">
                  <span>Limit per User</span>
                  <span className="font-mono font-semibold">{activeFarmDetail.capacity_limit || 'Unlimited'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-gray-100 dark:border-gray-700">
                  <span>Total Available</span>
                  <span className="font-mono font-semibold">{activeFarmDetail.supply_limit || 'Unlimited'}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span>Activity Level</span>
                  <span className="font-semibold uppercase text-amber-600">{activeFarmDetail.expected_activity_level || 'Medium'}</span>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 space-y-3">
              <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">Available in Cities</h3>
              {activePlacements.length === 0 ? (
                <p className="text-xs text-gray-400">Not currently placed in any cities.</p>
              ) : (
                <div className="space-y-2">
                  {activePlacements.map((p) => (
                    <div key={p.id} className="flex items-center justify-between text-xs p-2 bg-gray-50 dark:bg-gray-900 rounded-lg">
                      <span className="font-bold text-gray-900 dark:text-gray-100">{p.title}</span>
                      <span className="text-emerald-600 font-semibold">Active</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {detailTab === 'pricing' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 space-y-4">
            <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">Pricing & Capacity Settings</h3>
            <div className="grid grid-cols-3 gap-4 text-xs">
              <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-xl">
                <span className="text-gray-400 block text-[10px] uppercase font-bold">Price</span>
                <span className="font-bold font-mono text-emerald-600 text-base">{formatGemAmount(activeFarmDetail.gem_price)}</span>
              </div>
              <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-xl">
                <span className="text-gray-400 block text-[10px] uppercase font-bold">Limit per User</span>
                <span className="font-bold text-base text-gray-800 dark:text-gray-200">{activeFarmDetail.capacity_limit || 'Unlimited'}</span>
              </div>
              <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-xl">
                <span className="text-gray-400 block text-[10px] uppercase font-bold">Total Available</span>
                <span className="font-bold text-base text-gray-800 dark:text-gray-200">{activeFarmDetail.supply_limit || 'Unlimited'}</span>
              </div>
            </div>
          </div>
        )}

        {detailTab === 'placement' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">Available in Cities Placement</h3>
              <button
                onClick={() => setShowPlacementPicker(true)}
                className="px-3 py-1.5 bg-emerald-800 text-white rounded-lg text-xs font-bold hover:bg-emerald-900"
              >
                Manage Placements
              </button>
            </div>
            <div className="space-y-2">
              {activePlacements.map((p) => (
                <div key={p.id} className="p-3 border border-gray-200 dark:border-gray-700 rounded-xl flex items-center justify-between text-xs">
                  <span className="font-bold text-gray-900 dark:text-gray-100">{p.title}</span>
                  <span className="text-emerald-600 font-semibold">Attached</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {detailTab === 'tasks' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 space-y-4">
            <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">Stocked Tasks</h3>
            {farmTasks.map((t) => (
              <div key={t.id} className="p-3 border border-gray-200 dark:border-gray-700 rounded-xl flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-gray-900 dark:text-gray-100">{t.title}</span>
                  <p className="text-gray-500 text-[11px]">{t.instructions}</p>
                </div>
                <span className="font-mono font-bold text-emerald-600">{formatGemAmount(t.reward_cents)}</span>
              </div>
            ))}
          </div>
        )}

        {detailTab === 'owners' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5">
            <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100 mb-2">Registered Buyers & Owners</h3>
            <p className="text-xs text-gray-500">Total owner acquisitions recorded: {activeFarmDetail.ownership_count || 0}</p>
          </div>
        )}

        {detailTab === 'results' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5">
            <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100 mb-2">Performance Analytics</h3>
            <p className="text-xs text-gray-500">Track task completion velocity and total reward payouts generated by this farm.</p>
          </div>
        )}

        {detailTab === 'activity' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5">
            <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100 mb-2">Audit History</h3>
            <p className="text-xs text-gray-500">Detailed change records for price modifications and city placement updates.</p>
          </div>
        )}

        {detailTab === 'settings' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 space-y-3">
            <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">Product Status & Maintenance</h3>
            <button
              onClick={() => handleDelete(activeFarmDetail)}
              className="px-3 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-bold hover:bg-rose-700"
            >
              Retire Farm Product
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight flex items-center space-x-2">
            <Sprout className="text-amber-600 h-6 w-6" />
            <span>Farms Catalog</span>
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Author and price reusable Farm templates. Place them across multiple Campaign Cities without duplication.
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="inline-flex items-center space-x-2 px-4 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs rounded-xl shadow-xs transition self-start sm:self-auto cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add Farm</span>
        </button>
      </div>

      {/* Reusability Banner */}
      <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-800 rounded-xl p-3.5 text-xs text-emerald-950 dark:text-emerald-200 flex items-center space-x-2">
        <span className="font-bold">ℹ️ Reusability Note:</span>
        <span>Farms are created once in the Farm catalog and can be added to one or more Campaign Cities without duplication.</span>
      </div>

      {/* Search & Controls */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-3 shadow-xs flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-gray-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search farm products..."
            className="w-full pl-9 pr-3 py-1.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-xs font-medium text-gray-900 dark:text-gray-100 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Clean Table View on Desktop */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 dark:bg-gray-900/60 border-b border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="p-3.5">Farm</th>
                <th className="p-3.5">Price</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Cities</th>
                <th className="p-3.5 text-center">Tasks</th>
                <th className="p-3.5 text-center">Owners</th>
                <th className="p-3.5">Supply</th>
                <th className="p-3.5">Updated</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y border-gray-100 dark:divide-gray-700/60">
              {filteredFarms.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-gray-400 text-xs">
                    No farm products match your search.
                  </td>
                </tr>
              ) : (
                filteredFarms.map((farm) => {
                  const farmTasks = tasks.filter((t) => t.farm_id === farm.id);
                  const activePlacements = campaigns.filter((c) =>
                    farm.attached_campaign_ids?.includes(c.id)
                  );

                  return (
                    <tr
                      key={farm.id}
                      onClick={() => setActiveFarmDetail(farm)}
                      className="hover:bg-gray-50/80 dark:hover:bg-gray-700/40 transition-colors cursor-pointer"
                    >
                      <td className="p-3.5 font-bold text-gray-900 dark:text-gray-100">
                        {farm.title}
                        <span className="block text-[11px] font-normal text-gray-500 line-clamp-1">{farm.description || 'No description'}</span>
                      </td>
                      <td className="p-3.5 font-bold font-mono text-emerald-600 dark:text-emerald-400">
                        {formatGemAmount(farm.gem_price)}
                      </td>
                      <td className="p-3.5">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          Live
                        </span>
                      </td>
                      <td className="p-3.5 text-gray-600 dark:text-gray-300 font-semibold">
                        {activePlacements.length} Cities
                      </td>
                      <td className="p-3.5 text-center font-bold font-mono text-gray-800 dark:text-gray-200">
                        {farmTasks.length}
                      </td>
                      <td className="p-3.5 text-center font-bold font-mono text-gray-800 dark:text-gray-200">
                        {farm.ownership_count || 0}
                      </td>
                      <td className="p-3.5 text-gray-500 font-mono text-[11px]">
                        Cap: {farm.capacity_limit || '∞'} / Total: {farm.supply_limit || '∞'}
                      </td>
                      <td className="p-3.5 text-gray-400 text-[10px] font-mono">
                        {farm.updated_at ? new Date(farm.updated_at).toLocaleDateString() : 'N/A'}
                      </td>
                      <td className="p-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end space-x-1">
                          <button
                            onClick={() => setActiveFarmDetail(farm)}
                            className="p-1.5 text-gray-500 hover:text-emerald-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                            title="Open Detail View"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => openEditModal(farm)}
                            className="p-1.5 text-gray-500 hover:text-blue-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                            title="Edit Specs"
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

      {/* Edit / Stock Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl w-full max-w-xl overflow-hidden flex flex-col font-sans my-8">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">{editingFarm ? 'Update Farm Specs' : 'Add Farm'}</h3>
                <p className="text-xs text-emerald-300">Saves directly to active Google Firestore cluster.</p>
              </div>
              <button onClick={() => setShowModal(false)} className="text-emerald-200 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 overflow-y-auto">
              <div>
                <label className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase">Farm Name / Product Label</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Neon Hydroponic Dome"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-medium text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase">Description / Features</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detail the properties of this reusable agricultural unit..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-medium text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-900 focus:outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase">Price (GEM Cents)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={gemPrice}
                    onChange={(e) => setGemPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-mono font-medium text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-900"
                  />
                  <p className="text-[10px] text-gray-400 mt-0.5">100 Cents = 1 GEM COIN</p>
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase">Activity Level</label>
                  <select
                    value={expectedActivityLevel}
                    onChange={(e) => setExpectedActivityLevel(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-medium text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-900"
                  >
                    <option value="low">Low Intensity</option>
                    <option value="medium">Medium Intensity</option>
                    <option value="high">High Intensity</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase">Limit per User</label>
                  <input
                    type="number"
                    min={0}
                    value={capacityLimit}
                    onChange={(e) => setCapacityLimit(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-medium text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-900"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase">Total Available</label>
                  <input
                    type="number"
                    min={0}
                    value={supplyLimit}
                    onChange={(e) => setSupplyLimit(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-medium text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-900"
                  />
                </div>
              </div>

              <div className="space-y-2 border-t border-gray-100 dark:border-gray-700 pt-3">
                <label className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase flex items-center space-x-1">
                  <MapPin className="h-3.5 w-3.5 text-emerald-700" />
                  <span>Available in Cities</span>
                </label>

                <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto">
                  {campaigns.map((camp) => {
                    const isChecked = attachedCampaignIds.includes(camp.id);
                    return (
                      <button
                        key={camp.id}
                        type="button"
                        onClick={() => handleCampaignToggle(camp.id)}
                        className={`flex items-center space-x-2 p-2 rounded-xl border text-left text-xs ${
                          isChecked
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200 font-bold'
                            : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300'
                        }`}
                      >
                        {isChecked ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Circle className="h-3.5 w-3.5 text-gray-300" />}
                        <span className="truncate">{camp.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100 dark:border-gray-700 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-3 py-2 rounded-xl border border-gray-200 text-gray-700 dark:text-gray-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold hover:bg-emerald-900"
                >
                  Save Specs
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Task Modal Integration */}
      <TaskEditModal
        isOpen={showTaskModal}
        onClose={() => {
          setShowTaskModal(false);
          setTaskToEdit(null);
        }}
        task={taskToEdit}
        farms={farms}
        campaigns={campaigns}
        defaultFarmId={editingFarm?.id}
        onRefresh={onRefresh}
        adminId={adminId}
        adminEmail={adminEmail}
      />
    </div>
  );
}
