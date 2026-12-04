/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Upload,
  X,
  FileVideo,
  Image as ImageIcon,
  Youtube,
  Instagram,
  Music,
  Facebook,
  Plus,
  CheckCircle2,
  Check,
  Zap,
  Loader2,
  Calendar as CalendarIcon,
  Clock,
  Type,
  Recycle,
  Info,
  List,
} from 'lucide-react';
import type { ConnectedAccount, AccountGroup } from '../types';
import { SectionHeader, GlassCard, Badge } from '../components/ui/Cards';
import { cn } from '../lib/utils';
import { stableIdemKey } from '../lib/idempotency';
import { useStore } from '../store/useStore';
import { storageService } from '../services/storageService';
import { combineDateAndTime } from '../lib/dateUtils';
import { normalizeHashtags } from '../lib/utils';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'motion/react';

interface UploadFormData {
  title: string;
  description: string;
  hashtags: string;
  platforms: ('youtube' | 'tiktok' | 'instagram' | 'facebook_reels')[];
  scheduleDate: string;
  scheduleTime: string;
  visibility: 'public' | 'private' | 'unlisted';
  thumbnailUrl: string;
}

const initialForm: UploadFormData = {
  title: '',
  description: '',
  hashtags: '',
  platforms: [],
  scheduleDate: '',
  scheduleTime: '',
  visibility: 'public',
  thumbnailUrl: '',
};

// Repurpose payload shape passed through navigate(...).state. All fields
// optional/loose so we can survive a partial library row gracefully.
interface RepurposeState {
  source?: string;
  contentId?: string;
  title?: string;
  description?: string;
  // Loose typing on purpose: callers (Library) may hand us either an
  // already-normalized array or a raw legacy string. We re-normalize on
  // ingest below.
  hashtags?: unknown;
  thumbnailUrl?: string;
  existingVideoUrl?: string;
  videoUrl?: string;
  platforms?: ('youtube' | 'tiktok' | 'instagram' | 'facebook_reels')[];
  originalPublishedAt?: string;
  originalSourcePlatform?: string;
}

// Display-only file name for a stored media URL. Never render the raw
// URL: a Supabase signed URL carries a ?token= JWT, and printing it would
// hand anyone who sees the screen a working download link.
function fileNameFromUrl(url: string | null): string {
  if (!url) return 'Video file';
  let path = url;
  try {
    path = new URL(url).pathname;
  } catch {
    path = url.split(/[?#]/)[0];
  }
  const name = decodeURIComponent(path.split('/').filter(Boolean).pop() || '');
  return name || 'Video file';
}

// One connected-account row, Wahdx-clean: avatar, name + handle, platform
// badge, and a selection circle on the right. The avatar uses the account's
// own avatarUrl when the server sent one; otherwise a platform-colored
// initial block (never a hotlinked external image).
function AccountRow({
  account,
  platform,
  checked,
  onToggle,
}: {
  account: ConnectedAccount;
  platform: 'youtube' | 'tiktok' | 'instagram' | 'facebook_reels';
  checked: boolean;
  onToggle: () => void;
}) {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const badgeClass =
    platform === 'youtube'
      ? 'bg-red-600 text-white'
      : platform === 'tiktok'
      ? 'bg-black text-white'
      : platform === 'instagram'
      ? 'bg-purple-600 text-white'
      : 'bg-blue-600 text-white';
  const badgeLabel =
    platform === 'youtube'
      ? 'YOUTUBE'
      : platform === 'tiktok'
      ? 'TIKTOK'
      : platform === 'instagram'
      ? 'INSTAGRAM'
      : 'FACEBOOK';
  const avatarBg =
    platform === 'youtube'
      ? 'bg-rose-200 text-rose-800'
      : platform === 'tiktok'
      ? 'bg-cyan-200 text-cyan-800'
      : platform === 'instagram'
      ? 'bg-purple-200 text-purple-800'
      : 'bg-blue-200 text-blue-800';
  const handle = account.username
    ? `@${account.username}`
    : account.platform_account_id || '';
  const showAvatarImg = !!account.avatarUrl && !avatarFailed;

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={checked}
      className={cn(
        "flex items-center gap-3 w-full bg-neo-bg border-2 rounded-lg px-3 py-2.5 text-left transition-all hover:border-brand-cyan",
        checked ? "border-brand-cyan" : "border-neo-border"
      )}
    >
      {showAvatarImg ? (
        <img
          src={account.avatarUrl}
          alt=""
          onError={() => setAvatarFailed(true)}
          className="w-10 h-10 rounded-lg object-cover border-2 border-neo-border shrink-0"
        />
      ) : (
        <span className={cn("w-10 h-10 rounded-lg border-2 border-neo-border flex items-center justify-center text-sm font-black shrink-0", avatarBg)}>
          {(account.accountName || '?').charAt(0).toUpperCase()}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-black text-neo-text truncate">{account.accountName}</span>
        {handle && <span className="block text-[11px] font-bold text-neo-text/50 truncate">{handle}</span>}
      </span>
      <span className={cn("shrink-0 px-2 py-0.5 rounded-full text-[9px] font-black tracking-wider", badgeClass)}>
        {badgeLabel}
      </span>
      <span
        aria-hidden
        className={cn(
          "w-6 h-6 rounded-full border-2 shrink-0 flex items-center justify-center transition-all",
          checked ? "bg-brand-yellow border-neo-border" : "bg-neo-surface border-neo-border/60"
        )}
      >
        {checked && <Check size={14} className="text-neo-text" strokeWidth={3} />}
      </span>
    </button>
  );
}

// Manage account groups modal: list / create / edit / delete. Creating or
// editing a group never touches the current post's selection — the user
// picks the group in the dropdown to apply it.
function GroupManagerModal({
  groups,
  accounts,
  selectableAccounts,
  onClose,
}: {
  groups: AccountGroup[];
  accounts: ConnectedAccount[];
  selectableAccounts: ConnectedAccount[];
  onClose: () => void;
}) {
  const { createAccountGroup, updateAccountGroup, deleteAccountGroup } = useStore();
  const [draft, setDraft] = useState<{ id: string | null; name: string; memberIds: string[] } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const memberNames = (g: AccountGroup) =>
    g.accountIds
      .map(id => accounts.find(a => a.id === id))
      .filter((a): a is ConnectedAccount => !!a);

  const toggleDraftMember = (accountId: string) =>
    setDraft(d =>
      d
        ? { ...d, memberIds: d.memberIds.includes(accountId) ? d.memberIds.filter(id => id !== accountId) : [...d.memberIds, accountId] }
        : d
    );

  const saveDraft = async () => {
    if (!draft) return;
    if (!draft.name.trim()) {
      toast.error('Group name is required.');
      return;
    }
    setIsSaving(true);
    const saved = draft.id
      ? await updateAccountGroup(draft.id, { name: draft.name.trim(), accountIds: draft.memberIds })
      : await createAccountGroup(draft.name.trim(), draft.memberIds);
    setIsSaving(false);
    if (saved) {
      toast.success(draft.id ? 'Group updated.' : 'Group created.');
      setDraft(null);
    }
  };

  const deleteGroup = async (id: string) => {
    const ok = await deleteAccountGroup(id);
    if (ok) {
      toast.success('Group deleted.');
      setConfirmDeleteId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Manage account groups">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div
        className="relative w-full max-w-lg bg-neo-surface border-3 border-neo-border rounded-lg p-6 max-h-[85vh] overflow-y-auto"
        style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-black text-neo-text text-lg">Manage Groups</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="p-2 bg-neo-bg border-2 border-neo-border rounded-lg text-neo-text hover:bg-brand-lime/20">
            <X size={18} />
          </button>
        </div>

        {draft ? (
          <div className="space-y-4">
            <div>
              <label className="text-xs font-bold text-neo-text/50 uppercase tracking-widest mb-2 block">Group name</label>
              <input
                type="text"
                placeholder="e.g. Main channels"
                maxLength={100}
                className="neo-input w-full bg-neo-bg border-2 border-neo-border rounded-lg px-4 py-3 text-neo-text outline-none focus:ring-2 focus:ring-brand-cyan"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-neo-text/50 uppercase tracking-widest mb-2 block">
                Members ({draft.memberIds.length} selected)
              </label>
              {selectableAccounts.length === 0 ? (
                <p className="text-xs text-neo-text/50 italic">No connected accounts to add yet.</p>
              ) : (
                <div className="space-y-2">
                  {selectableAccounts.map(a => (
                    <AccountRow
                      key={a.id}
                      account={a}
                      platform={a.platform as 'youtube' | 'tiktok' | 'instagram' | 'facebook_reels'}
                      checked={draft.memberIds.includes(a.id)}
                      onToggle={() => toggleDraftMember(a.id)}
                    />
                  ))}
                </div>
              )}
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={saveDraft}
                disabled={isSaving}
                className="flex-1 bg-brand-yellow text-neo-text font-black py-3 rounded-lg border-3 border-neo-border disabled:opacity-70"
                style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
              >
                {isSaving ? 'Saving…' : draft.id ? 'Save changes' : 'Create group'}
              </button>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="px-4 py-3 bg-neo-bg text-neo-text font-bold rounded-lg border-2 border-neo-border"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {groups.length === 0 && (
              <p className="text-sm text-neo-text/50 italic">No groups yet — create one to post to several accounts in one tap.</p>
            )}
            {groups.map(g => {
              const members = memberNames(g);
              return (
                <div key={g.id} className="bg-neo-bg border-2 border-neo-border rounded-lg p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-black text-neo-text truncate">{g.name}</p>
                    <span className="text-[11px] font-bold text-neo-text/50 shrink-0">{members.length} member{members.length === 1 ? '' : 's'}</span>
                  </div>
                  <p className="text-[11px] text-neo-text/60 font-medium truncate mt-1">
                    {members.length > 0 ? members.map(m => m.accountName).join(', ') : 'No connected members'}
                  </p>
                  <div className="flex gap-2 mt-3">
                    <button
                      type="button"
                      onClick={() => setDraft({ id: g.id, name: g.name, memberIds: [...g.accountIds] })}
                      className="px-3 py-1.5 bg-neo-surface border-2 border-neo-border rounded-lg text-xs font-black text-neo-text hover:bg-brand-lime/20"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirmDeleteId === g.id) {
                          void deleteGroup(g.id);
                        } else {
                          setConfirmDeleteId(g.id);
                        }
                      }}
                      className={cn(
                        "px-3 py-1.5 border-2 rounded-lg text-xs font-black transition-all",
                        confirmDeleteId === g.id
                          ? "bg-rose-500 border-rose-700 text-white"
                          : "bg-neo-surface border-neo-border text-rose-600 hover:bg-rose-50"
                      )}
                    >
                      {confirmDeleteId === g.id ? 'Confirm delete?' : 'Delete'}
                    </button>
                  </div>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => setDraft({ id: null, name: '', memberIds: [] })}
              className="w-full bg-brand-yellow text-neo-text font-black py-3 rounded-lg border-3 border-neo-border"
              style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
            >
              + New Group
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function UploadCenter() {
  const { addContent, scheduleUpload, linkQueueRowsToContent, accounts, accountGroups, fetchAccountGroups } = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [formData, setFormData] = useState<UploadFormData>(initialForm);
  // Unlimited accounts per platform: selected account IDs per platform.
  // A platform is "selected" when at least one of its accounts is checked,
  // so one video can go to several accounts on the same platform at once
  // (e.g. 2 YouTube channels + 3 TikTok accounts in a single schedule).
  const [selectedAccounts, setSelectedAccounts] = useState<Record<string, string[]>>({});
  // Post timing — Wahdx model: "Post Now" posts immediately (scheduled_at
  // = now), "Schedule" reveals the date/time pickers. Default is Post Now.
  const [postTiming, setPostTiming] = useState<'now' | 'schedule'>('now');
  // Account Groups (Wahdx model): 'manual' = hand-pick accounts; otherwise
  // the id of the group whose accounts are currently selected.
  const [selectedGroupId, setSelectedGroupId] = useState<string>('manual');
  const [showGroupManager, setShowGroupManager] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  // Reusable media reference. When non-null, we skip the upload step and
  // schedule against this existing storage URL. Comes from Content
  // Library's "Repurpose Content" hand-off.
  const [reusedMediaUrl, setReusedMediaUrl] = useState<string | null>(null);
  const [repurposeMeta, setRepurposeMeta] = useState<{
    originalContentId?: string;
    originalPublishedAt?: string;
    originalSourcePlatform?: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Pick up the repurpose payload from navigate(...).state on mount. We
  // read from location.state once, prefill the form, then clear the state
  // so a refresh or manual nav doesn't keep re-applying it.
  useEffect(() => {
    const state = (location.state || {}) as { repurpose?: RepurposeState };
    const r = state.repurpose;
    if (!r || r.source !== 'repurpose-library') return;

    // Re-normalize on the receiving side too — Library pre-normalizes,
    // but we never want UploadCenter to crash on hashtags.join() if a
    // future caller hands us a raw string or null.
    const incomingHashtags = normalizeHashtags(r.hashtags);

    setFormData(prev => ({
      ...prev,
      title: r.title ?? prev.title,
      description: r.description ?? prev.description,
      hashtags: incomingHashtags.length ? incomingHashtags.join(', ') : prev.hashtags,
      thumbnailUrl: r.thumbnailUrl ?? prev.thumbnailUrl,
      platforms: r.platforms?.length ? r.platforms : prev.platforms,
    }));

    const reusable = r.existingVideoUrl || r.videoUrl || null;
    setReusedMediaUrl(reusable);
    setRepurposeMeta({
      originalContentId: r.contentId,
      originalPublishedAt: r.originalPublishedAt,
      originalSourcePlatform: r.originalSourcePlatform,
    });

    // Strip the state so a refresh doesn't reapply the prefill.
    navigate(location.pathname, { replace: true, state: {} });
  }, [location, navigate]);

  const isReusingMedia = !!reusedMediaUrl;

  // Accounts eligible for selection on a platform: connected rows, and for
  // TikTok / Instagram / Facebook Reels only rows with a real token
  // (server-side hasToken) — half-OAuth placeholder rows can't sneak in.
  // Mirror Settings/ConnectedAccounts.
  type PlatformKey = 'youtube' | 'tiktok' | 'instagram' | 'facebook_reels';
  const eligibleAccounts = (platform: PlatformKey) =>
    accounts.filter(a => {
      if (a.platform !== platform) return false;
      if ((platform === 'tiktok' || platform === 'instagram' || platform === 'facebook_reels') && !a.hasToken) return false;
      return true;
    });

  // Total selectable accounts across all platforms (token-filtered).
  const totalEligibleAccounts =
    (['youtube', 'tiktok', 'instagram', 'facebook_reels'] as const).reduce(
      (n, p) => n + eligibleAccounts(p).length,
      0
    );

  // Flat list of selectable accounts (for the group member picker).
  const selectableAccounts = accounts.filter(a =>
    eligibleAccounts(a.platform as PlatformKey).some(x => x.id === a.id)
  );

  // Refresh groups on mount (they also hydrate with /api/app-data).
  useEffect(() => {
    fetchAccountGroups();
  }, [fetchAccountGroups]);

  // If the currently picked group was deleted (e.g. in the manager modal),
  // fall back to manual — keeping whatever is checked.
  useEffect(() => {
    if (selectedGroupId !== 'manual' && !accountGroups.some(g => g.id === selectedGroupId)) {
      setSelectedGroupId('manual');
    }
  }, [accountGroups, selectedGroupId]);

  // Apply an account group: set the selection to exactly the group's
  // accounts (and sync the platforms). Members that were disconnected
  // since are ignored silently — never a dead row. Switching back to
  // "Manual selection" keeps whatever is currently checked so the user
  // can adjust by hand.
  const applyGroup = (groupId: string) => {
    setSelectedGroupId(groupId);
    if (groupId === 'manual') return;
    const group = accountGroups.find(g => g.id === groupId);
    if (!group) return;
    const valid = group.accountIds.filter(id => {
      const a = accounts.find(x => x.id === id);
      return !!a && eligibleAccounts(a.platform as PlatformKey).some(x => x.id === id);
    });
    const next: Record<string, string[]> = {};
    const plats: PlatformKey[] = [];
    valid.forEach(id => {
      const a = accounts.find(x => x.id === id)!;
      const p = a.platform as PlatformKey;
      (next[p] ??= []).push(id);
      if (!plats.includes(p)) plats.push(p);
    });
    setSelectedAccounts(next);
    setFormData(prev => ({ ...prev, platforms: plats }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 500 * 1024 * 1024) {
        toast.error('File too large. Maximum size is 500MB');
        return;
      }
      setVideoFile(file);
      toast.success(`Selected ${file.name}`);
    }
  };

  const togglePlatform = (platform: 'youtube' | 'tiktok' | 'instagram' | 'facebook_reels') => {
    const platformAccounts = eligibleAccounts(platform);
    setFormData(prev => ({
      ...prev,
      platforms: prev.platforms.includes(platform)
        ? prev.platforms.filter(p => p !== platform)
        : [...prev.platforms, platform]
    }));
    // Turning a platform on selects ALL its connected accounts by default
    // (post everywhere); turning it off clears the selection. Users can
    // uncheck individual accounts below to narrow it down.
    setSelectedAccounts(prev => {
      const next = { ...prev };
      if (formData.platforms.includes(platform)) {
        delete next[platform];
      } else {
        next[platform] = platformAccounts.map(a => a.id);
      }
      return next;
    });
  };

  const toggleAccount = (platform: 'youtube' | 'tiktok' | 'instagram' | 'facebook_reels', accountId: string) => {
    setSelectedAccounts(prev => {
      const current = prev[platform] ?? [];
      const nextIds = current.includes(accountId)
        ? current.filter(id => id !== accountId)
        : [...current, accountId];
      const next = { ...prev, [platform]: nextIds };
      // Keep formData.platforms in sync: a platform with zero checked
      // accounts is not a selected platform.
      setFormData(f => ({
        ...f,
        platforms: nextIds.length > 0
          ? (f.platforms.includes(platform) ? f.platforms : [...f.platforms, platform])
          : f.platforms.filter(p => p !== platform),
      }));
      return next;
    });
  };

  // Select every connected account on every platform (Wahdx "Select All").
  const selectAllAccounts = () => {
    const next: Record<string, string[]> = {};
    const plats: ('youtube' | 'tiktok' | 'instagram' | 'facebook_reels')[] = [];
    (['youtube', 'tiktok', 'instagram', 'facebook_reels'] as const).forEach(p => {
      const ids = eligibleAccounts(p).map(a => a.id);
      if (ids.length > 0) {
        next[p] = ids;
        plats.push(p);
      }
    });
    setSelectedAccounts(next);
    setFormData(prev => ({ ...prev, platforms: plats }));
  };

  // Resolve the accounts a platform will post to: the explicitly checked
  // ones, or — when nothing was checked yet (e.g. Repurpose prefill, which
  // only sets platforms) — ALL connected accounts for that platform.
  const resolveTargetAccountIds = (platform: 'youtube' | 'tiktok' | 'instagram' | 'facebook_reels'): string[] => {
    const checked = selectedAccounts[platform];
    if (checked && checked.length > 0) return checked;
    return eligibleAccounts(platform).map(a => a.id);
  };

  // Guard against double-submission (rapid clicks or slow network).
  const isSubmittingRef = useRef(false);

  // 2026-12-03 (P1 verification failure 1): remember a video URL that
  // already uploaded successfully for THIS file (name+size+mtime). If the
  // draft save / scheduling step fails after the upload succeeded, the
  // retry reuses the uploaded file instead of re-uploading it over a
  // 1 KB/s connection — and the form is never reset on a failed save, so
  // the user can retry without losing anything.
  const uploadedVideoRef = useRef<{ key: string; url: string } | null>(null);
  const videoFileKey = (f: File) => `${f.name}|${f.size}|${f.lastModified}`;

  const handleUpload = async (asDraft = false) => {
    // Prevent duplicate submissions from rapid clicks or slow network.
    if (isSubmittingRef.current) return;

    if (!videoFile && !isReusingMedia && !asDraft) {
      toast.error('Please select a video file');
      return;
    }
    if (formData.platforms.length === 0 && !asDraft) {
      toast.error('Please select at least one platform');
      return;
    }

    // Compute the shared schedule timestamp ONCE so every per-platform
    // scheduleUpload call lands on the same instant. Post Now sends "now"
    // (the server scheduler + stagger toggle space the publishes);
    // Schedule mode requires a valid date+time up-front.
    const sharedScheduledAt = postTiming === 'now'
      ? new Date().toISOString()
      : combineDateAndTime(formData.scheduleDate, formData.scheduleTime);
    if (!asDraft && postTiming === 'schedule' && formData.platforms.length > 0 && !sharedScheduledAt) {
      toast.error('Please pick a valid schedule date and time before publishing.');
      return;
    }

    // Schedule time guardrail: must be at least 5 minutes in the future.
    // Schedule mode only — Post Now is intentionally immediate.
    if (!asDraft && postTiming === 'schedule' && sharedScheduledAt) {
      const scheduledDate = new Date(sharedScheduledAt);
      const minAllowed = new Date(Date.now() + 5 * 60 * 1000);
      if (scheduledDate < minAllowed) {
        toast.error('Schedule time must be at least 5 minutes ahead.');
        return;
      }
    }

    // Check that every selected platform has at least one connected
    // account before entering the async path — fail fast with an
    // actionable message.
    if (!asDraft) {
      const missingAccounts: string[] = [];
      for (const platform of formData.platforms) {
        if (resolveTargetAccountIds(platform).length === 0) missingAccounts.push(platform);
      }
      if (missingAccounts.length === formData.platforms.length) {
        toast.error(`No connected account for: ${missingAccounts.join(', ')}. Connect an account first.`);
        return;
      }
    }

    isSubmittingRef.current = true;
    // For repurpose mode we don't show upload progress — use a separate
    // "scheduling" state so the UI differentiates between a real upload and
    // a lightweight schedule-only call.
    const isRepurposeSubmit = isReusingMedia && !videoFile;
    setIsUploading(true);
    setUploadProgress(isRepurposeSubmit ? -1 : 0); // -1 signals "no progress bar"

    try {
      let finalVideoUrl = '';
      let finalThumbnailUrl = formData.thumbnailUrl;

      if (videoFile) {
        // Reuse an already-uploaded URL for this exact file (see
        // uploadedVideoRef above) — the retry after a failed draft save
        // must not re-upload over a slow connection.
        const reuse = uploadedVideoRef.current;
        if (reuse && reuse.key === videoFileKey(videoFile)) {
          // Already uploaded — reuse the URL, regenerate only the thumbnail.
          finalVideoUrl = reuse.url;
          finalThumbnailUrl = await storageService.generateThumbnail(videoFile);
        } else {
          // Normal upload path — show real progress.
          toast.loading('Uploading video to processing server...', { id: 'storage-upload' });
          finalVideoUrl = await storageService.uploadVideo(videoFile, (p) => {
            setUploadProgress(p.percentage);
          });
          uploadedVideoRef.current = { key: videoFileKey(videoFile), url: finalVideoUrl };
          finalThumbnailUrl = await storageService.generateThumbnail(videoFile);
          toast.success('Video ready for distribution', { id: 'storage-upload' });
        }
      } else if (isReusingMedia && reusedMediaUrl) {
        // Repurpose path: reuse the existing Supabase Storage URL. NO
        // re-upload, NO thumbnail regeneration, NO progress simulation.
        finalVideoUrl = reusedMediaUrl;
        // Keep existing thumbnail from the form (pre-filled from Library).
      }

      const contentId = Math.random().toString(36).substr(2, 9);
      const contentPayload = {
        id: contentId,
        title: formData.title || 'Untitled Video',
        description: formData.description,
        hashtags: formData.hashtags.split(',').map(h => h.trim()).filter(h => h),
        thumbnailUrl: finalThumbnailUrl || '',
        videoUrl: finalVideoUrl,
        platforms: formData.platforms,
        scheduleDate: formData.scheduleDate,
        scheduleTime: formData.scheduleTime,
        visibility: formData.visibility,
        // DEF-11: stable key per logical submit — a retried submit (after
        // a timeout/partial failure) reuses it and the server returns the
        // existing row instead of a duplicate. Repurpose keys on the
        // original Library row; fresh uploads key on file + title.
        // v1.8.7: the key is HASHED to ASCII hex — the raw key contains the
        // user title, and a non-Latin-1 character (em dash, emoji) in an
        // HTTP header made fetch() throw before the request was sent.
        // The hash travels in the JSON body only (see useStore.addContent).
        idempotencyKey: stableIdemKey(
          repurposeMeta?.originalContentId
            ? `repurpose:${repurposeMeta.originalContentId}:${formData.title || 'Untitled Video'}`
            : videoFile
              ? `upload:${videoFileKey(videoFile)}:${formData.title || 'Untitled Video'}`
              : `upload:${finalVideoUrl}:${formData.title || 'Untitled Video'}`,
        ),
        ...(repurposeMeta?.originalContentId ? { repurposeOf: repurposeMeta.originalContentId } : {}),
      } as any;

      // For drafts, just create the Library item — no scheduling needed.
      // 2026-12-03 (P1 verification failure 1): NEVER toast success when
      // the save failed. The old code ignored addContent's null return and
      // toasted "Draft saved successfully!" even though nothing persisted
      // (the "Failed to schedule content" toast fired from inside
      // addContent at the same time). On failure keep the form intact —
      // the uploaded video URL is remembered in uploadedVideoRef, so the
      // retry does not re-upload.
      if (asDraft || formData.platforms.length === 0 || !sharedScheduledAt) {
        const saved = await addContent(contentPayload);
        if (!saved) return;
        toast.success('Draft saved successfully!');
        uploadedVideoRef.current = null;
        setFormData(initialForm);
        setSelectedAccounts({});
        setVideoFile(null);
        setUploadProgress(0);
        setReusedMediaUrl(null);
        setRepurposeMeta(null);
        return;
      }

      // Non-draft: attempt scheduling FIRST, then only persist to Library
      // if at least one account queue row succeeds. This prevents orphan
      // Library items that look successful but have no queue row backing.
      // One scheduled_uploads row is created PER ACCOUNT (not per platform),
      // so a single video can go to several accounts on the same platform.
      const schedulingResults: { platform: string; accountId: string; accountName: string; success: boolean; error?: string }[] = [];
      // IDs of the queue rows created in this submit, so they can be
      // linked to the real Library item UUID afterwards (see below).
      const createdRowIds: string[] = [];

      for (const platform of formData.platforms) {
        const targetAccountIds = resolveTargetAccountIds(platform);
        if (targetAccountIds.length === 0) {
          schedulingResults.push({ platform, accountId: '', accountName: '', success: false, error: `No connected account for ${platform}` });
          continue;
        }

        for (const accountId of targetAccountIds) {
          const accountName = accounts.find(a => a.id === accountId)?.accountName || accountId;
          try {
            const createdRow = await scheduleUpload({
              content_id: contentId,
              platform,
              account_id: accountId,
              // DEF-10: use the defaulted title — raw formData.title can
              // be "" and would create blank-titled queue rows.
              title: contentPayload.title,
              description: formData.description,
              hashtags: formData.hashtags.split(',').map(h => h.trim()).filter(h => h),
              video_url: finalVideoUrl,
              thumbnail_url: finalThumbnailUrl,
              scheduled_at: sharedScheduledAt,
              timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
            });
            if (createdRow?.id) createdRowIds.push(createdRow.id);
            schedulingResults.push({ platform, accountId, accountName, success: true });
          } catch (schedErr: any) {
            const errMsg = schedErr?.message || 'Unknown scheduling error';
            schedulingResults.push({ platform, accountId, accountName, success: false, error: errMsg });
          }
        }
      }

      const succeeded = schedulingResults.filter(r => r.success);
      const failed = schedulingResults.filter(r => !r.success);

      if (succeeded.length === 0) {
        // ALL accounts failed — do NOT create a Library item. Keep user
        // on the form with state intact so they can retry.
        const reasons = failed.map(f => `${f.accountName || f.platform}: ${f.error}`).join('; ');
        toast.error(`Scheduling failed — ${reasons}`);
        // Don't reset form — let user retry
        return;
      }

      // At least one account scheduled successfully — now persist to Library.
      // Only include the platforms that actually succeeded in the queue
      // (deduped — one platform can have several scheduled accounts).
      // addContent returns the created row: its id is the REAL contents
      // UUID, so point the just-created queue rows at it — the short
      // random contentId sent to scheduleUpload above never matches
      // contents.id, which is why Library status sync used to break.
      const libraryItem = await addContent({
        ...contentPayload,
        platforms: [...new Set(succeeded.map(r => r.platform))],
      });
      if (libraryItem?.id && createdRowIds.length > 0) {
        await linkQueueRowsToContent(createdRowIds, libraryItem.id);
      }
      // 2026-12-03: if the Library save failed, the queue rows DO exist —
      // say so instead of the generic success toast. (addContent already
      // toasted the real reason.)
      if (!libraryItem) {
        toast.error('Content is queued, but saving to the Library failed — check the queue; your video was uploaded.');
        uploadedVideoRef.current = null;
        setFormData(initialForm);
        setSelectedAccounts({});
        setVideoFile(null);
        setUploadProgress(0);
        setReusedMediaUrl(null);
        setRepurposeMeta(null);
        return;
      }

      // Aggregate toasts per account so the user sees exactly which
      // accounts got the video and which ones failed.
      const label = (r: { platform: string; accountName: string }) =>
        r.accountName ? `${r.platform} (${r.accountName})` : r.platform;
      if (failed.length > 0) {
        // Partial success — inform user which accounts failed.
        const failedNames = failed.map(f => `${label(f)}: ${f.error}`).join('; ');
        toast.error(`Partial failure — ${failedNames}`);
        toast.success(`Queued on: ${succeeded.map(label).join(', ')}`);
      } else {
        toast.success(`Content queued for distribution on ${succeeded.length} account${succeeded.length > 1 ? 's' : ''}!`);
      }

      setFormData(initialForm);
      setSelectedAccounts({});
      setVideoFile(null);
      setUploadProgress(0);
      // Reset the repurpose hand-off so a subsequent submit doesn't keep
      // implicitly reusing the previous media reference.
      setReusedMediaUrl(null);
      setRepurposeMeta(null);
    } catch (error) {
      console.error('Upload error:', error);
      // Dismiss the loading toast or it spins forever on failure.
      toast.dismiss('storage-upload');
      const msg = error instanceof Error ? error.message : 'Upload failed';
      toast.error(msg.includes('fetch') || msg.includes('network')
        ? `Network error — please check your connection and retry.`
        : msg);
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
      isSubmittingRef.current = false;
    }
  };

  return (
    <div className="space-y-8">
      <SectionHeader 
        title="Upload Center" 
        description="Optimize and schedule your content across multiple platforms simultaneously."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          {/* Repurpose banner — only shown when we landed here from
              Content Library's "Repurpose Content" flow. The banner makes
              the reuse-state explicit so the user knows we're not going to
              re-upload the original video. */}
          {isReusingMedia && (
            <div
              className="bg-brand-lime/30 border-3 border-neo-border rounded-lg p-5"
              style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
              role="status"
              aria-live="polite"
            >
              <div className="flex items-start gap-3">
                <div className="p-2 bg-neo-surface rounded-lg border-2 border-neo-border text-neo-text shrink-0">
                  <Recycle size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span
                      className="px-2 py-0.5 bg-brand-yellow text-neo-text text-[9px] font-black uppercase tracking-[0.2em] rounded border-2 border-neo-border"
                      style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                    >
                      Repurposed from Library
                    </span>
                    {repurposeMeta?.originalSourcePlatform && (
                      <span className="px-2 py-0.5 bg-neo-surface text-neo-text/70 text-[10px] font-bold uppercase tracking-wider rounded border-2 border-neo-border">
                        From {repurposeMeta.originalSourcePlatform}
                      </span>
                    )}
                    {repurposeMeta?.originalPublishedAt && (
                      <span className="text-[10px] font-bold text-neo-text/60 uppercase tracking-wider">
                        Originally {repurposeMeta.originalPublishedAt}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-black text-neo-text">
                    Using existing uploaded media from Content Library
                  </p>
                  <p className="text-[11px] text-neo-text/60 font-medium mt-0.5 leading-relaxed">
                    Edit the title, hashtags, platforms, or schedule below.
                    The original video will be reused without re-uploading.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Main Upload Form */}
          <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-8" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
            <div className="space-y-6">
              {/* File Dropzone — replaced with a read-only reuse card when
                  the user arrived via Repurpose Content. */}
              {isReusingMedia ? (
                <div
                  className="border-3 border-brand-cyan bg-cyan-50 rounded-lg p-6 flex flex-col sm:flex-row items-center sm:items-start gap-4"
                >
                  {formData.thumbnailUrl ? (
                    <div className="w-24 h-24 rounded-lg overflow-hidden border-2 border-neo-border bg-neo-bg shrink-0">
                      <img
                        src={formData.thumbnailUrl}
                        alt={formData.title || 'Reused media'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="p-4 bg-cyan-200 rounded-lg text-cyan-800 border-2 border-neo-border shrink-0">
                      <FileVideo size={32} />
                    </div>
                  )}
                  <div className="min-w-0 flex-1 text-center sm:text-left">
                    <div className="flex items-center gap-2 justify-center sm:justify-start mb-1">
                      <Info size={14} className="text-cyan-700" />
                      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-800">
                        Existing Media Attached
                      </p>
                    </div>
                    <p className="text-neo-text font-black break-words mb-1">
                      {formData.title || 'Reused Library Item'}
                    </p>
                    <p className="text-[11px] text-neo-text/60 font-medium break-words">
                      {fileNameFromUrl(reusedMediaUrl)}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setReusedMediaUrl(null);
                        setRepurposeMeta(null);
                      }}
                      className="mt-3 text-xs font-bold text-rose-600 hover:underline"
                    >
                      Stop reusing — upload a new video instead
                    </button>
                  </div>
                </div>
              ) : (
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files[0];
                    if (file) handleFileChange({ target: { files: [file] } } as any);
                  }}
                  className={cn(
                    "border-3 border-dashed rounded-lg p-10 flex flex-col items-center justify-center transition-all cursor-pointer group hover:bg-brand-lime/10",
                    videoFile ? "border-brand-cyan bg-cyan-50" : "border-neo-border"
                  )}
                >
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileChange} 
                  accept="video/*" 
                  className="hidden" 
                />
                
                {videoFile ? (
                  <div className="flex flex-col items-center text-center">
                    <div className="p-4 bg-cyan-200 rounded-lg text-cyan-800 mb-4 border-2 border-neo-border">
                      <FileVideo size={48} />
                    </div>
                    <p className="text-neo-text font-black mb-1">{videoFile.name}</p>
                    <p className="text-neo-text/50 text-sm">{(videoFile.size / (1024 * 1024)).toFixed(2)} MB • Ready to process</p>
                    <button 
                      onClick={(e) => { e.stopPropagation(); setVideoFile(null); }}
                      className="mt-4 text-xs font-bold text-rose-600 hover:underline"
                    >
                      Remove Video
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center text-center">
                    <div className="p-4 bg-neo-bg rounded-lg text-neo-text/40 mb-4 border-2 border-neo-border group-hover:scale-110 group-hover:text-brand-cyan transition-all">
                      <Upload size={48} />
                    </div>
                    <p className="text-neo-text font-black mb-1">Upload Video</p>
                    <p className="text-neo-text/50 text-sm">Drag and drop or click to browse</p>
                    <div className="mt-4 flex gap-3">
                      <span className="px-2 py-1 bg-neo-bg border-2 border-neo-border rounded text-[10px] font-bold text-neo-text">MP4, MOV</span>
                      <span className="px-2 py-1 bg-neo-bg border-2 border-neo-border rounded text-[10px] font-bold text-neo-text">Max 500MB</span>
                    </div>
                  </div>
                )}
                </div>
              )}

              {/* Form Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-bold text-neo-text/60 mb-2 block flex items-center gap-2">
                       <Type size={14} className="text-brand-cyan" /> Video Title
                    </label>
                    <input 
                      type="text" 
                      placeholder="e.g. My Viral Workout Clip" 
                      className="neo-input w-full bg-neo-bg border-2 border-neo-border rounded-lg px-4 py-3 text-neo-text outline-none focus:ring-2 focus:ring-brand-cyan transition-all"
                      value={formData.title}
                      onChange={(e) => setFormData({...formData, title: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-bold text-neo-text/60 mb-2 block flex items-center gap-2">
                       <Plus size={14} className="text-brand-cyan" /> Hashtags
                    </label>
                    <input 
                      type="text" 
                      placeholder="comma separated, e.g. fitness, motivation, gym" 
                      className="neo-input w-full bg-neo-bg border-2 border-neo-border rounded-lg px-4 py-3 text-neo-text outline-none focus:ring-2 focus:ring-brand-cyan transition-all"
                      value={formData.hashtags}
                      onChange={(e) => setFormData({...formData, hashtags: e.target.value})}
                    />
                  </div>
                </div>
              </div>

              <div>
                 <label className="text-sm font-bold text-neo-text/60 mb-3 block">Description (Captions/Meta)</label>
                 <textarea 
                    placeholder="Provide a detailed description for YouTube/TikTok..." 
                    rows={4}
                    className="neo-input w-full bg-neo-bg border-2 border-neo-border rounded-lg px-4 py-3 text-neo-text outline-none focus:ring-2 focus:ring-brand-cyan transition-all"
                    value={formData.description}
                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                  />
              </div>
            </div>
          </div>

          {/* Connected Accounts — Wahdx-clean rows: avatar, name + handle,
              platform badge, selection circle. */}
          <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-8" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
            <div className="flex items-start justify-between gap-3 mb-2">
              <h3 className="font-black text-neo-text">Connected Accounts</h3>
              {totalEligibleAccounts > 0 && (
                <button
                  type="button"
                  onClick={selectAllAccounts}
                  className="shrink-0 px-3 py-1.5 bg-neo-bg border-2 border-neo-border rounded-lg text-xs font-black text-neo-text hover:bg-brand-lime/20 transition-all"
                >
                  Select All
                </button>
              )}
            </div>
            <p className="text-xs text-neo-text/50 mb-6">Tick a platform to select all its accounts, then tap any account row to toggle it — one video can go to several accounts on the same platform at once.</p>
            <div className="flex items-end gap-3 mb-6">
              <div className="flex-1 min-w-0">
                <label className="text-xs font-bold text-neo-text/50 uppercase tracking-widest mb-2 block">
                  Account Group
                </label>
                <select
                  value={selectedGroupId}
                  onChange={(e) => applyGroup(e.target.value)}
                  className="neo-input w-full bg-neo-bg border-2 border-neo-border rounded-lg px-4 py-3 text-neo-text text-sm font-bold outline-none focus:ring-2 focus:ring-brand-cyan transition-all"
                >
                  <option value="manual">Manual selection</option>
                  {accountGroups.map(g => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => setShowGroupManager(true)}
                className="shrink-0 px-3 py-3 bg-neo-bg border-2 border-neo-border rounded-lg text-xs font-black text-neo-text hover:bg-brand-lime/20 transition-all"
              >
                Manage groups
              </button>
            </div>
            {totalEligibleAccounts === 0 ? (
              <div className="border-3 border-dashed border-neo-border rounded-lg p-8 text-center">
                <p className="text-sm font-black text-neo-text mb-1">No connected accounts</p>
                <p className="text-xs text-neo-text/50 mb-4">Connect an account first to choose where this video goes.</p>
                <button
                  type="button"
                  onClick={() => navigate('/app/accounts')}
                  className="px-4 py-2 bg-brand-yellow text-neo-text text-xs font-black rounded-lg border-2 border-neo-border"
                  style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                >
                  Connect an account
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(['youtube', 'tiktok', 'instagram', 'facebook_reels'] as const).map((platform) => {
                  const platformAccounts = eligibleAccounts(platform);
                  const isSelected = formData.platforms.includes(platform);
                  const Icon =
                    platform === 'youtube'
                      ? Youtube
                      : platform === 'tiktok'
                      ? Music
                      : platform === 'instagram'
                      ? Instagram
                      : Facebook;
                  const colorClass =
                    platform === 'youtube'
                      ? 'text-rose-600'
                      : platform === 'tiktok'
                      ? 'text-cyan-600'
                      : platform === 'instagram'
                      ? 'text-purple-600'
                      : 'text-blue-600';
                  const bgClass =
                    platform === 'youtube'
                      ? 'bg-rose-200 border-rose-400'
                      : platform === 'tiktok'
                      ? 'bg-cyan-200 border-cyan-400'
                      : platform === 'instagram'
                      ? 'bg-purple-200 border-purple-400'
                      : 'bg-blue-200 border-blue-400';
                  const label =
                    platform === 'instagram'
                      ? 'IG Reels'
                      : platform === 'tiktok'
                      ? 'TikTok'
                      : platform === 'facebook_reels'
                      ? 'FB Reels'
                      : 'YouTube Shorts';

                  return (
                    <div key={platform} className="space-y-2">
                      <button 
                        onClick={() => togglePlatform(platform)}
                        className={cn(
                          "w-full flex items-center gap-3 p-4 rounded-lg border-2 transition-all",
                          isSelected ? `${bgClass} text-neo-text` : "bg-neo-bg border-neo-border text-neo-text/60 hover:bg-brand-lime/20"
                        )}
                        style={isSelected ? { boxShadow: '2px 2px 0px 0px #1a1a1a' } : {}}
                      >
                        <Icon className={isSelected ? colorClass : ""} />
                        <div className="text-left overflow-hidden">
                          <p className="text-sm font-bold capitalize">{label}</p>
                        </div>
                      </button>
                      
                      {isSelected && platformAccounts.length > 0 && (
                        <div className="space-y-2">
                          {platformAccounts.map(a => {
                            const checked = (selectedAccounts[platform] ?? platformAccounts.map(x => x.id)).includes(a.id);
                            return (
                              <AccountRow
                                key={a.id}
                                account={a}
                                platform={platform}
                                checked={checked}
                                onToggle={() => toggleAccount(platform, a.id)}
                              />
                            );
                          })}
                        </div>
                      )}
                      
                      {isSelected && platformAccounts.length === 0 && (
                        <p className="text-[10px] text-rose-600 italic px-1">No account connected</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          {/* Scheduling Sidebar */}
          <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-6" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
            <h3 className="font-black text-neo-text mb-6">Scheduling Options</h3>
            <div className="space-y-6">
              {/* Post timing — Wahdx model: Post Now posts immediately,
                  Schedule reveals the date/time pickers. */}
              <div>
                <label className="text-xs font-bold text-neo-text/50 uppercase tracking-widest mb-2 block">
                  Post timing
                </label>
                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Post timing">
                  <button
                    type="button"
                    onClick={() => setPostTiming('now')}
                    aria-pressed={postTiming === 'now'}
                    className={cn(
                      "px-3 py-3 rounded-lg text-sm font-black border-2 transition-all flex items-center justify-center gap-2",
                      postTiming === 'now'
                        ? "bg-brand-yellow border-neo-border text-neo-text"
                        : "bg-neo-bg border-neo-border text-neo-text/50 hover:text-neo-text"
                    )}
                    style={postTiming === 'now' ? { boxShadow: '2px 2px 0px 0px #1a1a1a' } : {}}
                  >
                    <Zap size={16} /> Post Now
                  </button>
                  <button
                    type="button"
                    onClick={() => setPostTiming('schedule')}
                    aria-pressed={postTiming === 'schedule'}
                    className={cn(
                      "px-3 py-3 rounded-lg text-sm font-black border-2 transition-all flex items-center justify-center gap-2",
                      postTiming === 'schedule'
                        ? "bg-brand-yellow border-neo-border text-neo-text"
                        : "bg-neo-bg border-neo-border text-neo-text/50 hover:text-neo-text"
                    )}
                    style={postTiming === 'schedule' ? { boxShadow: '2px 2px 0px 0px #1a1a1a' } : {}}
                  >
                    <CalendarIcon size={16} /> Schedule
                  </button>
                </div>
              </div>
              {postTiming === 'schedule' && (
                <>
              <div>
                <label className="text-xs font-bold text-neo-text/50 uppercase tracking-widest mb-2 block flex items-center gap-2">
                  <CalendarIcon size={14} /> Schedule Date
                </label>
                <input 
                  type="date" 
                  className="neo-input w-full bg-neo-bg border-2 border-neo-border rounded-lg px-4 py-3 text-neo-text outline-none focus:ring-2 focus:ring-brand-cyan transition-all"
                  value={formData.scheduleDate}
                  onChange={(e) => setFormData({...formData, scheduleDate: e.target.value})}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-neo-text/50 uppercase tracking-widest mb-2 block flex items-center gap-2">
                  <Clock size={14} /> Posting Time (UTC)
                </label>
                <input 
                  type="time" 
                  className="neo-input w-full bg-neo-bg border-2 border-neo-border rounded-lg px-4 py-3 text-neo-text outline-none focus:ring-2 focus:ring-brand-cyan transition-all"
                  value={formData.scheduleTime}
                  onChange={(e) => setFormData({...formData, scheduleTime: e.target.value})}
                />
              </div>
                </>
              )}
              {/* NOTE (v1.4.3): the "Initial Visibility" selector used to
                  live here. Removed — it was decorative: the value was saved
                  on the queue row but the publish flow never read it
                  (YouTube always publishes public, TikTok always SELF_ONLY
                  while unaudited, IG/FB have no visibility option in their
                  APIs). formData.visibility still defaults to 'public' and
                  is still sent in the payload so nothing downstream breaks. */}
            </div>
            
            <div className="mt-8 space-y-3">
              <button 
                onClick={() => handleUpload()}
                disabled={isUploading}
                className="w-full bg-brand-yellow text-neo-text font-black py-4 rounded-lg flex items-center justify-center gap-3 border-3 border-neo-border hover:translate-y-[-2px] active:translate-y-[1px] transition-all disabled:opacity-70 disabled:cursor-not-allowed"
                style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
              >
                {isUploading ? (
                  <>
                    <Loader2 className="animate-spin" size={20} />
                    {uploadProgress === -1
                      ? 'Preparing schedule…'
                      : `Uploading ${Math.round(uploadProgress)}%`}
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={20} />
                    {postTiming === 'now' ? 'Post Now' : 'Schedule & Post'}
                  </>
                )}
              </button>
              <button 
                 onClick={() => handleUpload(true)}
                 className="w-full bg-neo-bg hover:bg-brand-lime/20 text-neo-text font-bold py-4 rounded-lg border-2 border-neo-border transition-all"
              >
                Save as Draft
              </button>
              <button
                 onClick={() => navigate('/app/queue')}
                 className="w-full bg-neo-bg hover:bg-brand-lime/20 text-neo-text font-bold py-4 rounded-lg flex items-center justify-center gap-2 border-2 border-neo-border transition-all"
              >
                <List size={18} /> Lihat Distribution Queue
              </button>
            </div>
          </div>
        </div>
      </div>

       {/* Progress HUD Overlay — only shown during real file uploads,
           NOT during repurpose scheduling (uploadProgress === -1).
           v1.8.4: bottom-24 on mobile so it clears the bottom nav (the
           repurpose indicator was already moved for exactly this reason);
           desktop keeps bottom-right. */}
       <AnimatePresence>
        {isUploading && uploadProgress >= 0 && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="fixed bottom-24 right-4 sm:bottom-8 sm:right-8 z-50 w-80 bg-neo-surface border-3 border-neo-border p-6 rounded-lg"
            style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
          >
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-black flex items-center gap-2 text-neo-text">
                 <Loader2 className="animate-spin text-brand-cyan" size={16} /> Uploading Video
              </h4>
              <span className="text-xs font-mono text-brand-cyan">{Math.round(uploadProgress)}%</span>
            </div>
            <div className="w-full h-3 bg-neo-bg rounded-full overflow-hidden border-2 border-neo-border mb-4">
               <motion.div 
                 initial={{ width: 0 }}
                 animate={{ width: `${uploadProgress}%` }}
                 className="h-full bg-brand-yellow" 
               />
            </div>
            <p className="text-[10px] text-neo-text/50 text-center italic">Uploading to storage...</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Repurpose scheduling indicator — lightweight toast-style overlay,
          centered in the viewport (was bottom-right: on a phone it sat over
          the bottom nav). framer-motion owns the transform, so the -50%
          centering offset lives in x/y here, not in Tailwind classes. */}
      <AnimatePresence>
        {isUploading && uploadProgress === -1 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, x: "-50%", y: "-50%" }}
            animate={{ opacity: 1, scale: 1, x: "-50%", y: "-50%" }}
            exit={{ opacity: 0, scale: 0.95, x: "-50%", y: "-50%" }}
            className="fixed left-1/2 top-1/2 z-50 w-80 bg-neo-surface border-3 border-neo-border p-6 rounded-lg"
            style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
          >
            <div className="flex items-center gap-3">
              <Loader2 className="animate-spin text-brand-cyan shrink-0" size={20} />
              <div>
                <h4 className="text-sm font-black text-neo-text">Reusing existing media…</h4>
                <p className="text-[10px] text-neo-text/50 mt-1">Scheduling without re-upload</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {showGroupManager && (
        <GroupManagerModal
          groups={accountGroups}
          accounts={accounts}
          selectableAccounts={selectableAccounts}
          onClose={() => setShowGroupManager(false)}
        />
      )}
    </div>
  );
}
