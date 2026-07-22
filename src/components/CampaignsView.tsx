import React, { useState } from 'react';
import { db } from '../firebase';
import { collection, doc, addDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { Campaign, Farm } from '../types';
import { MapPin, Plus, Calendar, Palette, CheckCircle, PauseCircle, Trash2, Edit2, X, AlertTriangle } from 'lucide-react';

interface CampaignsViewProps {
  campaigns: Campaign[];
  farms: Farm[];
  onRefresh: () => void;
  adminId: string;
  adminEmail: string;
}

export default function CampaignsView({
  campaigns,
  farms,
  onRefresh,
  adminId,
  adminEmail
}: CampaignsViewProps) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [visualTheme, setVisualTheme] = useState('default');
  const [accentColor, setAccentColor] = useState('#2E7D32');

  const openAddModal = () => {
    setTitle('');
    setDescription('');
    setStartsAt('');
    setEndsAt('');
    setVisualTheme('default');
    setAccentColor('#2E7D32');
    setEditingCampaign(null);
    setShowAddModal(true);
  };

  const openEditModal = (camp: Campaign) => {
    setEditingCampaign(camp);
    setTitle(camp.title);
    setDescription(camp.description);
    setStartsAt(camp.starts_at ? camp.starts_at.split('T')[0] : '');
    setEndsAt(camp.ends_at ? camp.ends_at.split('T')[0] : '');
    setVisualTheme(camp.visual_theme);
    setAccentColor(camp.accent_color);
    setShowAddModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      const data = {
        title,
        description,
        starts_at: startsAt ? new Date(startsAt).toISOString() : null,
        ends_at: endsAt ? new Date(endsAt).toISOString() : null,
        visual_theme: visualTheme,
        accent_color: accentColor,
        updated_at: new Date().toISOString()
      };

      if (editingCampaign) {
        const ref = doc(db, 'campaigns', editingCampaign.id);
        await updateDoc(ref, data);

        // Audit Log
        await addDoc(collection(db, 'audit_log'), {
          actor_id: adminId,
          actor_email: adminEmail,
          action: 'campaign.edit',
          target_table: 'campaigns',
          target_id: editingCampaign.id,
          before_state: { title: editingCampaign.title, status: editingCampaign.status },
          after_state: { title, ...data },
          created_at: new Date().toISOString()
        });
      } else {
        const newCamp = {
          ...data,
          status: 'draft' as const,
          created_by: adminId,
          created_at: new Date().toISOString()
        };
        const ref = await addDoc(collection(db, 'campaigns'), newCamp);

        // Audit Log
        await addDoc(collection(db, 'audit_log'), {
          actor_id: adminId,
          actor_email: adminEmail,
          action: 'campaign.create',
          target_table: 'campaigns',
          target_id: ref.id,
          before_state: null,
          after_state: newCamp,
          created_at: new Date().toISOString()
        });
      }

      setShowAddModal(false);
      onRefresh();
    } catch (err) {
      console.error('Error saving campaign:', err);
    }
  };

  const updateStatus = async (camp: Campaign, newStatus: 'draft' | 'published' | 'paused' | 'closed') => {
    try {
      const ref = doc(db, 'campaigns', camp.id);
      await updateDoc(ref, {
        status: newStatus,
        updated_at: new Date().toISOString()
      });

      // Audit Log
      await addDoc(collection(db, 'audit_log'), {
        actor_id: adminId,
        actor_email: adminEmail,
        action: `campaign.${newStatus}`,
        target_table: 'campaigns',
        target_id: camp.id,
        before_state: { status: camp.status },
        after_state: { status: newStatus },
        created_at: new Date().toISOString()
      });

      onRefresh();
    } catch (err) {
      console.error('Error updating campaign status:', err);
    }
  };

  const handleDelete = async (camp: Campaign) => {
    if (!window.confirm(`Are you sure you want to delete campaign "${camp.title}"?`)) return;
    try {
      await deleteDoc(doc(db, 'campaigns', camp.id));

      // Audit Log
      await addDoc(collection(db, 'audit_log'), {
        actor_id: adminId,
        actor_email: adminEmail,
        action: 'campaign.delete',
        target_table: 'campaigns',
        target_id: camp.id,
        before_state: camp,
        after_state: null,
        created_at: new Date().toISOString()
      });

      onRefresh();
    } catch (err) {
      console.error('Error deleting campaign:', err);
    }
  };

  return (
    <div className="space-y-8 p-1 font-sans" id="campaigns-view-container">
      {/* Top action header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4" id="campaigns-header-area">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight flex items-center space-x-2">
            <MapPin className="text-emerald-700 h-6 w-6" />
            <span>Campaign Cities</span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Configure destinations, scheduling criteria, and rendering skins for user-facing isometric worlds.
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="inline-flex items-center space-x-2 px-4 py-2.5 bg-emerald-800 text-white font-semibold text-sm rounded-xl hover:bg-emerald-900 shadow-sm transition self-start sm:self-auto"
          id="create-city-btn"
        >
          <Plus className="h-4 w-4" />
          <span>Configure New City</span>
        </button>
      </div>

      {/* Grid of details & layout summary matching Picture 3 description */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6" id="configuration-rules-and-lifecycle">
        {/* City Configuration Details */}
        <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-4 xl:col-span-1" id="city-config-details-card">
          <h3 className="font-bold text-gray-800 text-base border-b border-gray-50 pb-2">City Specifications</h3>
          <ul className="space-y-4 text-xs" id="city-config-list">
            <li className="flex items-start space-x-3">
              <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-800 mt-0.5">📂</span>
              <div>
                <p className="font-bold text-gray-800">Identity Details</p>
                <p className="text-gray-500 mt-0.5">Captures title, detailed mission descriptions, and rendering visual categories.</p>
              </div>
            </li>
            <li className="flex items-start space-x-3">
              <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-800 mt-0.5">📅</span>
              <div>
                <p className="font-bold text-gray-800">Schedule constraints</p>
                <p className="text-gray-500 mt-0.5">Open/close visibility calendar windows. Automatically expires when ends_at passes.</p>
              </div>
            </li>
            <li className="flex items-start space-x-3">
              <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-800 mt-0.5">⚙️</span>
              <div>
                <p className="font-bold text-gray-800">Theme Skin Configuration</p>
                <p className="text-gray-500 mt-0.5">Specifies thematic rendering skins (`cyberpunk`, `desert_oasis`) for the 3D client.</p>
              </div>
            </li>
          </ul>
        </div>

        {/* Lifecycle controls matching Picture 3 */}
        <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-4 xl:col-span-2" id="lifecycle-controls-card">
          <h3 className="font-bold text-gray-800 text-base border-b border-gray-50 pb-2">Lifecycle Management Controls</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4" id="lifecycle-lavender-boxes">
            <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 flex flex-col justify-between" id="stage-box-create">
              <div>
                <span className="text-indigo-800 font-bold text-sm">Create</span>
                <p className="text-[10.5px] text-indigo-950 mt-1.5 leading-relaxed">Name, configure visual styles, and stage in draft.</p>
              </div>
              <span className="text-xs text-indigo-400 font-mono mt-3">STATUS: DRAFT</span>
            </div>

            <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 flex flex-col justify-between" id="stage-box-publish">
              <div>
                <span className="text-indigo-800 font-bold text-sm">Publish</span>
                <p className="text-[10.5px] text-indigo-950 mt-1.5 leading-relaxed">Make live. Eligible users instantly see the town on their map.</p>
              </div>
              <span className="text-xs text-indigo-400 font-mono mt-3">STATUS: PUBLISHED</span>
            </div>

            <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 flex flex-col justify-between" id="stage-box-pause">
              <div>
                <span className="text-indigo-800 font-bold text-sm">Pause</span>
                <p className="text-[10.5px] text-indigo-950 mt-1.5 leading-relaxed">Temporarily suspend visibility and task completions.</p>
              </div>
              <span className="text-xs text-indigo-400 font-mono mt-3">STATUS: PAUSED</span>
            </div>

            <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 flex flex-col justify-between" id="stage-box-archive">
              <div>
                <span className="text-indigo-800 font-bold text-sm">Archive</span>
                <p className="text-[10.5px] text-indigo-950 mt-1.5 leading-relaxed">Retire campaign from maps while maintaining full completion logs.</p>
              </div>
              <span className="text-xs text-indigo-400 font-mono mt-3">STATUS: CLOSED</span>
            </div>
          </div>
        </div>
      </div>

      {/* Campaigns Grid */}
      <div className="space-y-4" id="campaigns-catalog-section">
        <div className="flex items-center justify-between" id="table-header">
          <h3 className="font-bold text-gray-800 text-base">Campaign Registry</h3>
          <span className="text-xs text-gray-400 font-mono">{campaigns.length} campaigns configured</span>
        </div>

        {campaigns.length === 0 ? (
          <div className="bg-white border border-gray-150 rounded-2xl p-12 text-center text-gray-400 text-sm shadow-sm" id="empty-campaigns-msg">
            No Campaign Cities are currently registered. Use the button above to seed or configure a new city.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" id="campaigns-cards-grid">
            {campaigns.map((camp) => {
              const linkedFarms = farms.filter((f) => f.attached_campaign_ids?.includes(camp.id));
              return (
                <div key={camp.id} className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm space-y-4 hover:shadow-md transition flex flex-col justify-between" id={`card-${camp.id}`}>
                  <div className="space-y-2">
                    {/* Title & Status */}
                    <div className="flex justify-between items-start">
                      <div className="font-bold text-gray-950 text-base leading-tight">{camp.title}</div>
                      <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold font-mono uppercase ${
                        camp.status === 'published' ? 'bg-emerald-50 text-emerald-800 border border-emerald-100' :
                        camp.status === 'paused' ? 'bg-amber-50 text-amber-800 border border-amber-100' :
                        camp.status === 'closed' ? 'bg-rose-50 text-rose-800 border border-rose-100' :
                        'bg-gray-50 text-gray-600 border border-gray-100'
                      }`}>
                        {camp.status}
                      </span>
                    </div>
                    {/* Description */}
                    <p className="text-xs text-gray-500 leading-relaxed line-clamp-2">
                      {camp.description || 'No description provided.'}
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-gray-50">
                    {/* Theme & Farms Attached */}
                    <div className="grid grid-cols-2 gap-2 text-[11px]" id="campaign-stats">
                      <div className="bg-gray-50/60 p-2 rounded-xl border border-gray-100/50">
                        <span className="text-gray-400 font-mono block uppercase">Theme Skin</span>
                        <div className="flex items-center space-x-1.5 mt-0.5 font-bold text-gray-800">
                          <span
                            className="inline-block h-3.5 w-3.5 rounded-full border border-gray-200"
                            style={{ backgroundColor: camp.accent_color }}
                          />
                          <span className="uppercase truncate">{camp.visual_theme}</span>
                        </div>
                      </div>
                      <div className="bg-gray-50/60 p-2 rounded-xl border border-gray-100/50">
                        <span className="text-gray-400 font-mono block uppercase">Farms Stocked</span>
                        <span className="font-bold text-gray-800 block mt-0.5">{linkedFarms.length} Farms</span>
                      </div>
                    </div>

                    {/* Schedule Dates */}
                    <div className="bg-gray-50/40 p-2.5 rounded-xl border border-gray-100/50 text-[10px] text-gray-600 font-mono space-y-0.5">
                      <div>Start: <span className="font-bold text-gray-800">{camp.starts_at ? new Date(camp.starts_at).toLocaleDateString() : 'N/A'}</span></div>
                      <div>End: <span className="font-bold text-gray-800">{camp.ends_at ? new Date(camp.ends_at).toLocaleDateString() : 'N/A'}</span></div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-between pt-3 border-t border-gray-50" id="card-actions">
                    {/* Status Toggle */}
                    <div>
                      {camp.status !== 'published' ? (
                        <button
                          onClick={() => updateStatus(camp, 'published')}
                          className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 rounded-lg text-xs font-bold transition border border-emerald-100"
                        >
                          <CheckCircle className="h-3.5 w-3.5" />
                          <span>Publish</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => updateStatus(camp, 'paused')}
                          className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-amber-50 text-amber-800 hover:bg-amber-100 rounded-lg text-xs font-bold transition border border-amber-100"
                        >
                          <PauseCircle className="h-3.5 w-3.5" />
                          <span>Pause</span>
                        </button>
                      )}
                    </div>

                    {/* Edit/Delete */}
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => openEditModal(camp)}
                        className="p-1.5 bg-gray-50 text-gray-600 hover:bg-gray-100 rounded-lg transition border border-gray-200"
                        title="Edit specifications"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(camp)}
                        className="p-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-lg transition border border-rose-100"
                        title="Remove City"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 overflow-y-auto" id="campaign-modal">
          <div className="bg-white rounded-3xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col my-8" id="modal-content">
            <div className="px-6 py-5 bg-emerald-950 text-white flex items-center justify-between" id="modal-header">
              <div>
                <h3 className="font-bold text-lg">{editingCampaign ? 'Modify City Specifications' : 'Configure Campaign City'}</h3>
                <p className="text-xs text-emerald-300 mt-0.5">Saves directly to active Google Firestore cluster.</p>
              </div>
              <button onClick={() => setShowAddModal(false)} className="text-emerald-100 hover:text-white" id="close-modal-btn">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-5 overflow-y-auto" id="modal-form">
              {/* Title */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700 uppercase">City Title / Destination Name</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Neon Tokyo Harvest"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                  id="form-title"
                />
              </div>

              {/* Description */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700 uppercase">Description / Lore</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Introduce the backstory or focus of this physical marketing destination..."
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-emerald-500 outline-none resize-none"
                  id="form-description"
                />
              </div>

              {/* Schedule Dates */}
              <div className="grid grid-cols-2 gap-4" id="form-dates-grid">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase flex items-center space-x-1">
                    <Calendar className="h-3 w-3 text-emerald-700" />
                    <span>Starts At</span>
                  </label>
                  <input
                    type="date"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                    id="form-starts-at"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase flex items-center space-x-1">
                    <Calendar className="h-3 w-3 text-emerald-700" />
                    <span>Ends At</span>
                  </label>
                  <input
                    type="date"
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                    id="form-ends-at"
                  />
                </div>
              </div>

              {/* Theme Settings */}
              <div className="grid grid-cols-2 gap-4" id="form-theme-grid">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase flex items-center space-x-1">
                    <Palette className="h-3 w-3 text-emerald-700" />
                    <span>Thematic Skin</span>
                  </label>
                  <select
                    value={visualTheme}
                    onChange={(e) => setVisualTheme(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:ring-2 focus:ring-emerald-500 outline-none"
                    id="form-visual-theme"
                  >
                    <option value="default">Default Meadow</option>
                    <option value="cyberpunk">Cyberpunk Neon</option>
                    <option value="desert_oasis">Desert Oasis</option>
                    <option value="alpine_meadow">Alpine Peak</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase">Accent Hex Color</label>
                  <div className="flex space-x-2" id="form-color-picker-container">
                    <input
                      type="color"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="h-10 w-12 rounded-xl border border-gray-200 cursor-pointer overflow-hidden p-0"
                      id="form-accent-color-picker"
                    />
                    <input
                      type="text"
                      maxLength={7}
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="flex-1 px-3 py-2 border border-gray-200 rounded-xl text-sm font-mono outline-none focus:ring-2 focus:ring-emerald-500"
                      id="form-accent-color-hex"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100 flex items-center justify-end space-x-3" id="form-actions">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50 transition"
                  id="cancel-modal-btn"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-800 text-white text-sm font-semibold hover:bg-emerald-900 transition shadow-sm"
                  id="save-campaign-btn"
                >
                  {editingCampaign ? 'Update City Settings' : 'Initialize Destination'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
