import React, { useState } from 'react';
import { db } from '../firebase';
import { collection, doc, addDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { Farm, Campaign, Task } from '../types';
import { Sprout, Plus, MapPin, Edit2, Trash2, X, Circle, CheckSquare, Coins, Users, Layers } from 'lucide-react';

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

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [gemPrice, setGemPrice] = useState(1000); // in CENTS (so 10.00 GEM)
  const [capacityLimit, setCapacityLimit] = useState(100);
  const [supplyLimit, setSupplyLimit] = useState(500);
  const [expectedActivityLevel, setExpectedActivityLevel] = useState<'low' | 'medium' | 'high'>('medium');
  const [attachedCampaignIds, setAttachedCampaignIds] = useState<string[]>([]);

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

        // Audit Log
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

        // Audit Log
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

      // Audit log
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

  return (
    <div className="space-y-8 p-1 font-sans" id="farms-view-container">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4" id="farms-header">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight flex items-center space-x-2">
            <Sprout className="text-amber-600 h-6 w-6" />
            <span>Farms Catalog</span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Author and price reusable Farm templates. Place them across multiple Campaign Cities without duplication.
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="inline-flex items-center space-x-2 px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm rounded-xl shadow-sm transition self-start sm:self-auto"
          id="add-farm-btn"
        >
          <Plus className="h-4 w-4" />
          <span>Add New Farm Product</span>
        </button>
      </div>

      {/* Picture 4 Features Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5" id="farm-blueprint-specs">
        <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm space-y-2" id="farm-spec-pricing">
          <div className="flex items-center space-x-2 text-amber-800 font-bold text-sm">
            <Coins className="h-4 w-4" />
            <span>Pricing & Caps</span>
          </div>
          <p className="text-xs text-gray-500 leading-relaxed">
            Configure acquisition pricing in internal GEM CENTS. Enforce structural buyer capacities or absolute token supply ceilings.
          </p>
        </div>

        <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm space-y-2" id="farm-spec-placements">
          <div className="flex items-center space-x-2 text-amber-800 font-bold text-sm">
            <Layers className="h-4 w-4" />
            <span>Placements & Reusability</span>
          </div>
          <p className="text-xs text-gray-500 leading-relaxed">
            Farms exist independently of cities. Attach one Farm template to one or more Campaign Cities. Removing a placement never deletes downstream completion history.
          </p>
        </div>

        <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm space-y-2" id="farm-spec-performance">
          <div className="flex items-center space-x-2 text-amber-800 font-bold text-sm">
            <Users className="h-4 w-4" />
            <span>Ownership Tracking</span>
          </div>
          <p className="text-xs text-gray-500 leading-relaxed">
            Monitors real-time customer ownership metrics, active users, task load configurations, and overall completion performance rates.
          </p>
        </div>
      </div>

      {/* Reusability Lavender Box */}
      <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 text-xs text-indigo-950 flex items-start space-x-3" id="reusability-disclaimer">
        <span className="p-1.5 rounded-lg bg-indigo-100 text-indigo-800 font-bold text-sm">ℹ️</span>
        <p className="leading-relaxed">
          <strong>Catalog Placement Note:</strong> Farms are created once in the Farm catalog and can be added to one or more Campaign Cities without duplication. Removing a Farm from a City never deletes task history.
        </p>
      </div>

      {/* Catalog Grid */}
      <div className="space-y-4" id="farms-catalog-section">
        <div className="flex items-center justify-between" id="table-header">
          <h3 className="font-bold text-gray-800 text-base">Registered Farm Inventory</h3>
          <span className="text-xs text-gray-400 font-mono">{farms.length} Farm products cataloged</span>
        </div>

        {farms.length === 0 ? (
          <div className="bg-white border border-gray-150 rounded-2xl p-12 text-center text-gray-400 text-sm shadow-sm" id="empty-farms-msg">
            No Farm products are currently cataloged. Use the button above to add farm templates.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" id="farms-cards-grid">
            {farms.map((farm) => {
              const farmTasks = tasks.filter((t) => t.farm_id === farm.id);
              const activePlacements = campaigns.filter((c) =>
                farm.attached_campaign_ids?.includes(c.id)
              );
              return (
                <div key={farm.id} className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm space-y-4 hover:shadow-md transition flex flex-col justify-between" id={`card-${farm.id}`}>
                  <div className="space-y-2">
                    {/* Title & Price */}
                    <div className="flex justify-between items-start">
                      <div className="font-bold text-gray-950 text-base leading-tight">{farm.title}</div>
                      <span className="text-sm font-bold text-emerald-800 font-mono bg-emerald-50/50 border border-emerald-100 px-2 py-0.5 rounded-lg flex-shrink-0">
                        {(farm.gem_price / 100).toFixed(2)} GEM
                      </span>
                    </div>
                    {/* Description */}
                    <p className="text-xs text-gray-500 leading-relaxed line-clamp-2">
                      {farm.description || 'No description provided.'}
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-gray-50">
                    {/* Stats & limits */}
                    <div className="grid grid-cols-2 gap-2 text-[11px]" id="farm-stats">
                      <div className="bg-gray-50/60 p-2 rounded-xl border border-gray-100/50">
                        <span className="text-gray-400 font-mono block uppercase">Tasks Assigned</span>
                        <span className="font-bold text-gray-800 block mt-0.5">{farmTasks.length} Tasks</span>
                      </div>
                      <div className="bg-gray-50/60 p-2 rounded-xl border border-gray-100/50">
                        <span className="text-gray-400 font-mono block uppercase">Total Buyers</span>
                        <span className="font-bold text-gray-800 block mt-0.5">{farm.ownership_count || 0}</span>
                      </div>
                    </div>

                    {/* Caps information */}
                    <div className="text-[10px] text-gray-500 font-mono" id="farm-limits">
                      Limit per buyer: <span className="font-bold text-gray-700">{farm.capacity_limit || '∞'}</span> · Max overall supply: <span className="font-bold text-gray-700">{farm.supply_limit || '∞'}</span>
                    </div>

                    {/* Placements */}
                    <div className="space-y-1" id="placements-block">
                      <span className="text-[10px] text-gray-400 font-mono tracking-wider uppercase block">Campaign Placements</span>
                      {activePlacements.length === 0 ? (
                        <span className="inline-block text-[10px] text-gray-400 bg-gray-50 px-2 py-0.5 rounded border border-gray-100 font-medium">Draft (Unplaced)</span>
                      ) : (
                        <div className="flex flex-wrap gap-1" id="placement-badges">
                          {activePlacements.map((p) => (
                            <span
                              key={p.id}
                              className="inline-flex items-center px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-100 text-[10px] font-medium"
                            >
                              {p.title}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-end space-x-2 pt-3 border-t border-gray-50" id="card-actions">
                    <button
                      onClick={() => openEditModal(farm)}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 bg-gray-50 text-gray-600 hover:bg-gray-100 rounded-lg text-xs font-semibold transition border border-gray-200"
                      title="Edit specs"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => handleDelete(farm)}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-lg text-xs font-semibold transition border border-rose-100"
                      title="Delete Farm"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Retire</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 overflow-y-auto" id="farm-modal">
          <div className="bg-white rounded-3xl shadow-xl w-full max-w-xl overflow-hidden flex flex-col my-8" id="modal-content">
            <div className="px-6 py-5 bg-amber-950 text-white flex items-center justify-between" id="modal-header">
              <div>
                <h3 className="font-bold text-lg">{editingFarm ? 'Update Farm Specs' : 'Stock New Farm Product'}</h3>
                <p className="text-xs text-amber-300 mt-0.5">Saves directly to active Google Firestore cluster.</p>
              </div>
              <button onClick={() => setShowModal(false)} className="text-amber-100 hover:text-white" id="close-modal-btn">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-5 overflow-y-auto" id="modal-form">
              {/* Title */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700 uppercase">Farm Name / Product Label</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Neon Hydroponic Dome"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                  id="form-title"
                />
              </div>

              {/* Description */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700 uppercase">Description / Features</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detail the properties of this reusable agricultural unit..."
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-amber-500 outline-none resize-none"
                  id="form-description"
                />
              </div>

              {/* Price & expected activity level */}
              <div className="grid grid-cols-2 gap-4" id="form-specs-grid-1">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase">Purchase Price (GEM CENTS)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={gemPrice}
                    onChange={(e) => setGemPrice(Number(e.target.value))}
                    placeholder="e.g., 2500 for 25.00 GEM"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-amber-500 outline-none font-mono"
                    id="form-gem-price"
                  />
                  <p className="text-[10px] text-gray-400">100 Cents = 1 GEM COIN</p>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase">Expected User Activity</label>
                  <select
                    value={expectedActivityLevel}
                    onChange={(e) => setExpectedActivityLevel(e.target.value as any)}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:ring-2 focus:ring-amber-500 outline-none"
                    id="form-activity-level"
                  >
                    <option value="low">Low Intensity</option>
                    <option value="medium">Medium Intensity</option>
                    <option value="high">High Intensity</option>
                  </select>
                </div>
              </div>

              {/* Capacity and supply limits */}
              <div className="grid grid-cols-2 gap-4" id="form-specs-grid-2">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase">Buyer Capacity Limit</label>
                  <input
                    type="number"
                    min={0}
                    value={capacityLimit}
                    onChange={(e) => setCapacityLimit(Number(e.target.value))}
                    placeholder="e.g., 100"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                    id="form-capacity-limit"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase">Total Supply Limits</label>
                  <input
                    type="number"
                    min={0}
                    value={supplyLimit}
                    onChange={(e) => setSupplyLimit(Number(e.target.value))}
                    placeholder="e.g., 500"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                    id="form-supply-limit"
                  />
                </div>
              </div>

              {/* Placing in Campaign Cities (Checkbox list) */}
              <div className="space-y-2 border-t border-gray-100 pt-4" id="form-placements">
                <label className="text-xs font-bold text-gray-700 uppercase flex items-center space-x-1">
                  <MapPin className="h-3.5 w-3.5 text-amber-700" />
                  <span>Attach to Campaign Cities</span>
                </label>
                <p className="text-[10px] text-gray-400">Place this reusable product inside one or more active map zones.</p>

                {campaigns.length === 0 ? (
                  <p className="text-xs text-rose-600 font-medium italic">Create at least one Campaign City first to enable placements.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2" id="placements-checkbox-list">
                    {campaigns.map((camp) => {
                      const isChecked = attachedCampaignIds.includes(camp.id);
                      return (
                        <button
                          key={camp.id}
                          type="button"
                          onClick={() => handleCampaignToggle(camp.id)}
                          className={`flex items-center space-x-3 p-3 rounded-xl border text-left transition ${
                            isChecked
                              ? 'border-amber-500 bg-amber-50/50 text-amber-950 font-bold'
                              : 'border-gray-100 bg-gray-50/40 text-gray-700'
                          }`}
                          id={`camp-select-${camp.id}`}
                        >
                          {isChecked ? (
                            <CheckSquare className="h-4 w-4 text-amber-700 flex-shrink-0" />
                          ) : (
                            <Circle className="h-4 w-4 text-gray-300 flex-shrink-0" />
                          )}
                          <span className="text-xs truncate">{camp.title}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-gray-100 flex items-center justify-end space-x-3" id="form-actions">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50 transition"
                  id="cancel-btn"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 transition shadow-sm"
                  id="save-btn"
                >
                  {editingFarm ? 'Save Specs' : 'Initialize Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
