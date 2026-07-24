import React, { useState } from 'react';
import { Settings as SettingsIcon, Sliders, Moon, Sun, Play, Save, Check } from 'lucide-react';

interface SettingsViewProps {
  adminEmail: string;
  adminRole: 'super_admin' | 'admin';
}

export default function SettingsView({ adminEmail, adminRole }: SettingsViewProps) {
  const [autoplayPreviews, setAutoplayPreviews] = useState<boolean>(() => {
    return localStorage.getItem('rf_autoplay_previews') !== 'false';
  });
  const [savedMessage, setSavedMessage] = useState(false);

  const handleToggleAutoplay = (enabled: boolean) => {
    setAutoplayPreviews(enabled);
    localStorage.setItem('rf_autoplay_previews', enabled ? 'true' : 'false');
  };

  const handleSave = () => {
    setSavedMessage(true);
    setTimeout(() => setSavedMessage(false), 3000);
  };

  return (
    <div className="space-y-6 font-sans max-w-4xl">
      <div>
        <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight flex items-center space-x-2">
          <SettingsIcon className="text-emerald-700 dark:text-emerald-400 h-6 w-6" />
          <span>App Settings & Preferences</span>
        </h1>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
          Configure Admin Console display preferences, player behavior, system limits, and integration defaults.
        </p>
      </div>

      {savedMessage && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center space-x-2">
          <Check className="h-4 w-4 text-emerald-600" />
          <span>Settings saved successfully.</span>
        </div>
      )}

      {/* Media Playback Preferences (Mandatory Directive) */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-6 shadow-xs space-y-4">
        <h3 className="font-extrabold text-sm text-gray-900 dark:text-gray-100 flex items-center space-x-2">
          <Play className="h-4 w-4 text-emerald-600" />
          <span>Live YouTube Media Preferences</span>
        </h3>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Control how inline video previews render in video lists and task cards.
        </p>

        <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-900/60 rounded-xl border border-gray-100 dark:border-gray-700">
          <div>
            <span className="font-bold text-xs text-gray-900 dark:text-gray-100 block">Autoplay Muted Previews</span>
            <span className="text-[11px] text-gray-500">
              When enabled, video previews start playback automatically in muted mode.
            </span>
          </div>
          <button
            onClick={() => handleToggleAutoplay(!autoplayPreviews)}
            className={`w-12 h-6 rounded-full p-1 transition-colors ${
              autoplayPreviews ? 'bg-emerald-600' : 'bg-gray-300 dark:bg-gray-600'
            }`}
          >
            <div className={`w-4 h-4 rounded-full bg-white transition-transform ${
              autoplayPreviews ? 'translate-x-6' : 'translate-x-0'
            }`} />
          </button>
        </div>
      </div>

      {/* System Identifiers & Access */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-6 shadow-xs space-y-4">
        <h3 className="font-extrabold text-sm text-gray-900 dark:text-gray-100 flex items-center space-x-2">
          <Sliders className="h-4 w-4 text-emerald-600" />
          <span>Admin Account & Access Level</span>
        </h3>

        <div className="grid grid-cols-2 gap-4 text-xs">
          <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700">
            <span className="text-[10px] uppercase font-bold text-gray-400 block">Signed-In Account</span>
            <span className="font-bold text-gray-900 dark:text-gray-100">{adminEmail}</span>
          </div>
          <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700">
            <span className="text-[10px] uppercase font-bold text-gray-400 block">Current Role</span>
            <span className="font-bold text-emerald-600 uppercase">{adminRole}</span>
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          onClick={handleSave}
          className="px-5 py-2.5 bg-emerald-800 text-white rounded-xl font-bold text-xs hover:bg-emerald-900 transition-colors flex items-center space-x-2 shadow-xs cursor-pointer"
        >
          <Save className="h-4 w-4" />
          <span>Save Preferences</span>
        </button>
      </div>
    </div>
  );
}
