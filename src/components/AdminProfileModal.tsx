import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../App';
import {
  User, Mail, Phone, Calendar, Shield, Save, X, Plus, Trash2, Camera, Check,
  Sparkles, RefreshCw
} from 'lucide-react';

interface CustomInfoField {
  key: string;
  value: string;
}

interface AdminProfileData {
  id: string;
  email: string;
  display_name: string;
  photo_url: string;
  phone_number: string;
  birthday: string;
  bio: string;
  role: 'super_admin' | 'admin';
  custom_fields: CustomInfoField[];
  updated_at?: string;
}

interface AdminProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  adminEmail: string;
  adminName: string;
  adminRole: 'super_admin' | 'admin';
  onProfileUpdated?: (updatedName: string, updatedPhoto: string) => void;
}

export default function AdminProfileModal({
  isOpen,
  onClose,
  adminEmail,
  adminName,
  adminRole,
  onProfileUpdated
}: AdminProfileModalProps) {
  const user = auth.currentUser;
  const uid = user?.uid || 'current_admin_user';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const [displayName, setDisplayName] = useState(adminName || user?.displayName || 'Admin');
  const [email, setEmail] = useState(adminEmail || user?.email || '');
  const [photoUrl, setPhotoUrl] = useState(user?.photoURL || '');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [birthday, setBirthday] = useState('');
  const [bio, setBio] = useState('Administrator managing Reward Farm platform operations.');
  const [customFields, setCustomFields] = useState<CustomInfoField[]>([
    { key: 'Department', value: 'Operations & Platform Growth' },
    { key: 'Timezone', value: 'UTC-5 (EST)' }
  ]);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setLoading(true);

    async function loadAdminProfile() {
      try {
        if (user?.uid) {
          const ref = doc(db, 'admin_users', user.uid);
          const snap = await getDoc(ref);
          if (snap.exists() && isMounted) {
            const data = snap.data() as Partial<AdminProfileData>;
            if (data.display_name) setDisplayName(data.display_name);
            if (data.email) setEmail(data.email);
            if (data.photo_url) setPhotoUrl(data.photo_url);
            if (data.phone_number) setPhoneNumber(data.phone_number);
            if (data.birthday) setBirthday(data.birthday);
            if (data.bio) setBio(data.bio);
            if (data.custom_fields && Array.isArray(data.custom_fields)) {
              setCustomFields(data.custom_fields);
            }
          } else if (user) {
            // Default from Google Auth
            setDisplayName(user.displayName || adminName);
            setEmail(user.email || adminEmail);
            setPhotoUrl(user.photoURL || '');
          }
        }
      } catch (err) {
        console.error('Error loading admin profile:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadAdminProfile();
    return () => {
      isMounted = false;
    };
  }, [isOpen, user, adminName, adminEmail]);

  if (!isOpen) return null;

  const handleAddCustomField = () => {
    setCustomFields((prev) => [...prev, { key: '', value: '' }]);
  };

  const handleUpdateCustomField = (index: number, key: string, value: string) => {
    setCustomFields((prev) => {
      const copy = [...prev];
      copy[index] = { key, value };
      return copy;
    });
  };

  const handleRemoveCustomField = (index: number) => {
    setCustomFields((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(false);

    try {
      const targetUid = user?.uid || uid;
      const profilePayload: AdminProfileData = {
        id: targetUid,
        email: email.trim(),
        display_name: displayName.trim(),
        photo_url: photoUrl.trim(),
        phone_number: phoneNumber.trim(),
        birthday,
        bio: bio.trim(),
        role: adminRole,
        custom_fields: customFields.filter((f) => f.key.trim() !== ''),
        updated_at: new Date().toISOString()
      };

      const ref = doc(db, 'admin_users', targetUid);
      try {
        await setDoc(ref, profilePayload, { merge: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `admin_users/${targetUid}`);
      }

      setSavedSuccess(true);
      if (onProfileUpdated) {
        onProfileUpdated(displayName, photoUrl);
      }

      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      console.error('Error saving admin profile:', err);
      alert('Failed to save admin profile: ' + (err.message || err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/65 flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-white dark:bg-gray-900 rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col border border-gray-200 dark:border-gray-800 text-xs">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-emerald-900 via-teal-900 to-indigo-950 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-emerald-500/20 rounded-xl border border-emerald-400/30">
              <User className="h-5 w-5 text-emerald-300" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-white">Admin Account & Full Profile</h3>
              <p className="text-[10px] text-emerald-200 font-mono">
                Synced with Google Auth & 'admin_users' collection
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-300 hover:text-white p-1 rounded-lg hover:bg-white/10 cursor-pointer transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {loading ? (
          <div className="py-16 text-center space-y-2 text-gray-500">
            <RefreshCw className="h-6 w-6 animate-spin text-emerald-600 mx-auto" />
            <span>Loading admin profile data...</span>
          </div>
        ) : (
          <form onSubmit={handleSaveProfile} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
            {/* Top Profile Card Banner */}
            <div className="p-4 bg-emerald-50/60 dark:bg-emerald-950/30 rounded-2xl border border-emerald-200/80 dark:border-emerald-800 flex flex-col sm:flex-row items-center space-y-3 sm:space-y-0 sm:space-x-4">
              <div className="relative shrink-0">
                <div className="w-16 h-16 rounded-full border-2 border-emerald-500 overflow-hidden bg-gray-200 dark:bg-gray-800 flex items-center justify-center shadow-md">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt={displayName}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                      onError={() => setPhotoUrl('')}
                    />
                  ) : (
                    <span className="font-extrabold text-xl text-emerald-700 dark:text-emerald-300">
                      {(displayName || 'A').charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="absolute -bottom-1 -right-1 p-1 bg-emerald-600 text-white rounded-full shadow-xs">
                  <Shield className="h-3 w-3" />
                </div>
              </div>

              <div className="text-center sm:text-left space-y-1 min-w-0 flex-1">
                <div className="flex items-center justify-center sm:justify-start space-x-2">
                  <h4 className="font-extrabold text-sm text-gray-900 dark:text-gray-100">{displayName}</h4>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200 uppercase font-mono border border-emerald-300 dark:border-emerald-700">
                    {adminRole}
                  </span>
                </div>
                <p className="text-xs text-gray-600 dark:text-gray-300 font-mono truncate">{email}</p>
                <p className="text-[10px] text-gray-400 dark:text-gray-500">Google Account Connected</p>
              </div>
            </div>

            {/* Core Fields Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-gray-300 flex items-center space-x-1">
                  <User className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Display Name / Admin Name</span>
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full px-3 py-1.5 border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-gray-800 font-medium outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-gray-300 flex items-center space-x-1">
                  <Mail className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Email Address</span>
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@rewardfarm.com"
                  className="w-full px-3 py-1.5 border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-gray-800 font-mono text-xs outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-gray-300 flex items-center space-x-1">
                  <Phone className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Phone Number</span>
                </label>
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+1 (555) 019-2834"
                  className="w-full px-3 py-1.5 border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-gray-800 font-mono outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-gray-300 flex items-center space-x-1">
                  <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Birthday</span>
                </label>
                <input
                  type="date"
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                  className="w-full px-3 py-1.5 border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-gray-800 font-mono outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>

            {/* Profile Avatar Photo URL */}
            <div className="space-y-1">
              <label className="font-bold text-gray-700 dark:text-gray-300 flex items-center space-x-1">
                <Camera className="h-3.5 w-3.5 text-emerald-600" />
                <span>Google Avatar / Profile Picture URL</span>
              </label>
              <input
                type="text"
                value={photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                placeholder="https://lh3.googleusercontent.com/a/..."
                className="w-full px-3 py-1.5 border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-gray-800 font-mono text-xs outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            {/* Admin Bio / Internal Notes */}
            <div className="space-y-1">
              <label className="font-bold text-gray-700 dark:text-gray-300">Admin Bio & Role Scope</label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Describe role responsibilities, team notes, or admin credentials..."
                className="w-full px-3 py-1.5 border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-gray-800 outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            {/* Fully Customizable Admin Info Fields */}
            <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-gray-800">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-extrabold text-xs text-gray-800 dark:text-gray-200 uppercase tracking-wider flex items-center space-x-1">
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                    <span>Custom Profile Attributes ({customFields.length})</span>
                  </h4>
                  <p className="text-[10px] text-gray-400">Add any additional information required for admin records.</p>
                </div>
                <button
                  type="button"
                  onClick={handleAddCustomField}
                  className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg font-bold border border-emerald-200 transition flex items-center space-x-1 cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  <span>Add Attribute</span>
                </button>
              </div>

              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {customFields.map((field, idx) => (
                  <div key={idx} className="flex items-center space-x-2">
                    <input
                      type="text"
                      placeholder="Attribute Name (e.g., Skype, Telegram)"
                      value={field.key}
                      onChange={(e) => handleUpdateCustomField(idx, e.target.value, field.value)}
                      className="w-1/3 px-2.5 py-1 border border-gray-200 dark:border-gray-700 rounded-lg dark:bg-gray-800 font-semibold outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Value"
                      value={field.value}
                      onChange={(e) => handleUpdateCustomField(idx, field.key, e.target.value)}
                      className="flex-1 px-2.5 py-1 border border-gray-200 dark:border-gray-700 rounded-lg dark:bg-gray-800 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveCustomField(idx)}
                      className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                      title="Delete Field"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <div>
                {savedSuccess && (
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center space-x-1">
                    <Check className="h-4 w-4" />
                    <span>Profile saved to Firestore!</span>
                  </span>
                )}
              </div>

              <div className="flex space-x-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-xl font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  {saving ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  <span>Save Full Profile</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
