import React, { useState, useEffect } from 'react';
import {
  Sliders,
  Building2,
  Clock,
  UserCheck,
  Save,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { dbService } from '../../services/dbService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ConfirmModal } from '../common/ConfirmModal';
import { DEFAULT_SYSTEM_SETTINGS } from '../../firebase/seed';
import type { SystemSettings } from '../../types';

export const SystemSettingsPage: React.FC = () => {
  const { currentUser } = useAuth();
  const { addToast } = useToast();

  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SYSTEM_SETTINGS);
  const [collegeName, setCollegeName] = useState(DEFAULT_SYSTEM_SETTINGS.collegeName);
  const [slaHours, setSlaHours] = useState(DEFAULT_SYSTEM_SETTINGS.slaHours);
  const [escalationContact, setEscalationContact] = useState(DEFAULT_SYSTEM_SETTINGS.escalationContact);
  const [demoModeEnabled, setDemoModeEnabled] = useState(DEFAULT_SYSTEM_SETTINGS.demoModeEnabled);
  const [communityChatEnabled, setCommunityChatEnabled] = useState(DEFAULT_SYSTEM_SETTINGS.communityChat !== false);

  const [isSaving, setIsSaving] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  useEffect(() => {
    const unsub = dbService.onDocSnapshot(
      'system_settings',
      DEFAULT_SYSTEM_SETTINGS.id,
      (doc: any) => {
        if (doc) {
          const s = doc as SystemSettings;
          setSettings(s);
          setCollegeName(s.collegeName || DEFAULT_SYSTEM_SETTINGS.collegeName);
          setSlaHours(s.slaHours || 24);
          setEscalationContact(s.escalationContact || DEFAULT_SYSTEM_SETTINGS.escalationContact);
          setDemoModeEnabled(Boolean(s.demoModeEnabled));
          setCommunityChatEnabled(s.communityChat !== false);
        }
      }
    );

    return () => unsub();
  }, []);

  const handleSaveClick = (e: React.FormEvent) => {
    e.preventDefault();
    if (!collegeName.trim() || !escalationContact.trim()) {
      addToast('warning', 'Validation', 'College name and escalation contact are required.');
      return;
    }
    setIsConfirmOpen(true);
  };

  const executeSave = async () => {
    if (!currentUser) return;
    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const updated: SystemSettings = {
        id: DEFAULT_SYSTEM_SETTINGS.id,
        collegeName: collegeName.trim(),
        slaHours: Number(slaHours) || 24,
        escalationContact: escalationContact.trim(),
        demoModeEnabled,
        communityChat: communityChatEnabled,
        createdAt: settings.createdAt || now,
        updatedAt: now,
      };

      await dbService.setDocument('system_settings', DEFAULT_SYSTEM_SETTINGS.id, updated);

      await dbService.logAudit(currentUser, 'UPDATE_SYSTEM_SETTINGS', 'system_settings', DEFAULT_SYSTEM_SETTINGS.id, {
        actor: currentUser.email,
        target: 'system_settings',
        before: {
          collegeName: settings.collegeName,
          slaHours: settings.slaHours,
          escalationContact: settings.escalationContact,
          demoModeEnabled: settings.demoModeEnabled,
          communityChat: settings.communityChat !== false,
        },
        after: {
          collegeName: updated.collegeName,
          slaHours: updated.slaHours,
          escalationContact: updated.escalationContact,
          demoModeEnabled: updated.demoModeEnabled,
          communityChat: updated.communityChat,
        },
        timestamp: now,
      });

      addToast('success', 'Settings Saved', 'Platform configuration updated across CampusMitra.');
    } catch (err: any) {
      addToast('error', 'Save Failed', err.message);
    } finally {
      setIsSaving(false);
      setIsConfirmOpen(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl">
      {/* Header bar */}
      <div className="pb-4 border-b border-slate-200">
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Sliders className="w-5 h-5 text-violet-600" />
          Platform System Settings
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Configure institution branding, SLA breach thresholds, escalation contacts, and demonstration flags. Write operations restricted strictly to Super Admin.
        </p>
      </div>

      <form onSubmit={handleSaveClick} className="bg-white rounded-2xl border border-slate-200 adaptive-card shadow-xs space-y-5 sm:space-y-6">
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
            <Building2 className="w-4 h-4 text-violet-600" />
            Institution & Branding
          </h3>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              College / Institution Name *
            </label>
            <input
              type="text"
              required
              value={collegeName}
              onChange={(e) => setCollegeName(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-violet-500 focus:outline-none"
              placeholder="e.g. CampusMitra Institute of Technology"
            />
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
            <Clock className="w-4 h-4 text-violet-600" />
            Complaints Service Level Agreement (SLA)
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                SLA Review Threshold (Hours) *
              </label>
              <input
                type="number"
                min="1"
                max="168"
                required
                value={slaHours}
                onChange={(e) => setSlaHours(Number(e.target.value))}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-violet-500 focus:outline-none"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Complaints unresolved beyond this duration automatically flag as "ESCALATED to Principal" (Default: 24h).
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Escalation Contact (Authority) *
              </label>
              <input
                type="text"
                required
                value={escalationContact}
                onChange={(e) => setEscalationContact(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-violet-500 focus:outline-none"
                placeholder="e.g. Dr. Rajesh Sharma (Dean / Principal) - principal@campusmitra.edu"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Displayed in escalation banners and out-of-domain rulebook safety replies.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
            <UserCheck className="w-4 h-4 text-violet-600" />
            Demonstration & Evaluation Flags
          </h3>

          <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200">
            <div>
              <div className="font-semibold text-xs text-slate-900">Prototype Demo Mode</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Enables fixed mock OTP engine (123456) and simulated reactive database fallback for local review.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDemoModeEnabled(!demoModeEnabled)}
              className="text-violet-600 p-1 min-h-[44px] min-w-[44px] inline-flex items-center justify-center"
            >
              {demoModeEnabled ? (
                <ToggleRight className="w-7 h-7 text-violet-600" />
              ) : (
                <ToggleLeft className="w-7 h-7 text-slate-400" />
              )}
            </button>
          </div>

          <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200">
            <div>
              <div className="font-semibold text-xs text-slate-900">Anonymous Community Chat (`communityChat`)</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Feature flag enabling anonymous student event-idea communities and private admin-alias threads.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCommunityChatEnabled(!communityChatEnabled)}
              className="text-violet-600 p-1 min-h-[44px] min-w-[44px] inline-flex items-center justify-center"
            >
              {communityChatEnabled ? (
                <ToggleRight className="w-7 h-7 text-violet-600" />
              ) : (
                <ToggleLeft className="w-7 h-7 text-slate-400" />
              )}
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="flex items-center gap-2 px-4 py-2.5 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Saving Changes...' : 'Save System Settings'}</span>
          </button>
        </div>
      </form>

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={isConfirmOpen}
        title="Confirm System Settings Update"
        message="Are you sure you want to update platform-wide system settings? This will immediately apply to all campus users and complaint escalation rules."
        confirmLabel="Apply Settings"
        isDestructive={false}
        onConfirm={executeSave}
        onCancel={() => setIsConfirmOpen(false)}
      />
    </div>
  );
};
