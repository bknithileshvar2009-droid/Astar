import React, { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Shield,
  Users,
  KeyRound,
  Settings,
  Megaphone,
  CheckCircle2,
  XCircle,
  Trash2,
  Plus,
  AlertTriangle,
  Sliders,
} from 'lucide-react';
import {
  COMMUNITY_ID,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  Announcement,
  AppNotification,
  DailyReview,
  Invitation,
  MarathonConfig,
  MemberProfile,
  MotivationalQuote,
} from '../types';
import { getTodayDateString } from '../constants/quotes';

interface AdminPanelProps {
  currentMember: MemberProfile;
  members: MemberProfile[];
  config: MarathonConfig;
  reviews: DailyReview[];
  quotes: MotivationalQuote[];
  announcements: Announcement[];
  notifications: AppNotification[];
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  currentMember,
  members,
  config,
  reviews,
  quotes,
  announcements,
  notifications,
}) => {
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [newInviteCode, setNewInviteCode] = useState('');
  const [newInviteName, setNewInviteName] = useState('');

  // Config form state
  const [cfgTitle, setCfgTitle] = useState(config.title);
  const [cfgStart, setCfgStart] = useState(config.startDate.slice(0, 10));
  const [cfgEnd, setCfgEnd] = useState(config.endDate.slice(0, 10));
  const [cfgDailyHours, setCfgDailyHours] = useState(config.dailyGoalHours);
  const [cfgGroupTarget, setCfgGroupTarget] = useState(config.groupQuestionTarget);
  const [ptsReview, setPtsReview] = useState(config.pointsDailyReview);
  const [ptsSession, setPtsSession] = useState(config.pointsStudySession);
  const [ptsDailyTarget, setPtsDailyTarget] = useState(config.pointsDailyTarget);
  const [ptsWeeklyTarget, setPtsWeeklyTarget] = useState(config.pointsWeeklyTarget);
  const [ptsStreak7, setPtsStreak7] = useState(config.pointsStreak7);
  const [configSavedMsg, setConfigSavedMsg] = useState<string | null>(null);

  // Announcement form state
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annPriority, setAnnPriority] = useState<'normal' | 'exam' | 'urgent'>('exam');
  const [annMetric, setAnnMetric] = useState('');

  // Point Adjustment state
  const [adjMemberUid, setAdjMemberUid] = useState(members[0]?.uid || currentMember.uid);
  const [adjPoints, setAdjPoints] = useState(0);
  const [adjReason, setAdjReason] = useState('');

  useEffect(() => {
    const q = query(
      collection(db, 'invitations'),
      where('communityId', '==', COMMUNITY_ID),
      limit(25)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Invitation[] = [];
        snap.forEach((d) => list.push(d.data() as Invitation));
        setInvitations(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'invitations')
    );
    return unsub;
  }, []);

  const handleMemberStatus = async (
    member: MemberProfile,
    nextStatus: 'approved' | 'pending' | 'suspended' | 'rejected'
  ) => {
    try {
      await updateDoc(doc(db, 'members', member.uid), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `members/${member.uid}`);
    }
  };

  const handleCreateInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = newInviteCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    const cleanName = newInviteName.trim().slice(0, 60);
    if (cleanCode.length < 3 || !cleanName) return;

    try {
      await setDoc(doc(db, 'invitations', cleanCode), {
        code: cleanCode,
        communityId: COMMUNITY_ID,
        invitedName: cleanName,
        status: 'active',
        createdBy: currentMember.uid,
        usedByUid: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewInviteCode('');
      setNewInviteName('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `invitations/${cleanCode}`);
    }
  };

  const handleRevokeInvite = async (code: string) => {
    try {
      await deleteDoc(doc(db, 'invitations', code));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `invitations/${code}`);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setConfigSavedMsg(null);
    try {
      await setDoc(doc(db, 'config', 'marathon'), {
        communityId: COMMUNITY_ID,
        title: cfgTitle.trim().slice(0, 120) || 'ELITE STUDY MARATHON',
        startDate: `${cfgStart}T00:00:00`,
        endDate: `${cfgEnd}T23:59:59`,
        dailyGoalHours: Math.max(1, Math.min(24, Number(cfgDailyHours) || 6)),
        groupQuestionTarget: Math.max(10, Math.min(1000000, Number(cfgGroupTarget) || 5000)),
        pointsDailyReview: Math.max(1, Math.min(1000, Number(ptsReview) || 10)),
        pointsStudySession: Math.max(1, Math.min(1000, Number(ptsSession) || 15)),
        pointsDailyTarget: Math.max(1, Math.min(1000, Number(ptsDailyTarget) || 25)),
        pointsWeeklyTarget: Math.max(1, Math.min(5000, Number(ptsWeeklyTarget) || 50)),
        pointsStreak7: Math.max(1, Math.min(5000, Number(ptsStreak7) || 30)),
        timezone: config.timezone || 'Asia/Kolkata',
        updatedBy: currentMember.uid,
        updatedAt: serverTimestamp(),
      });
      setConfigSavedMsg('Marathon dates, targets, and scoring rules updated!');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'config/marathon');
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = annTitle.trim().slice(0, 140);
    const cleanBody = annContent.trim().slice(0, 800);
    if (cleanTitle.length < 2 || cleanBody.length < 2) return;

    try {
      const aId = `ann_${Date.now()}`;
      const nId = `nt_ann_${Date.now()}`;
      const batch = writeBatch(db);
      batch.set(doc(db, 'announcements', aId), {
        communityId: COMMUNITY_ID,
        title: cleanTitle,
        content: cleanBody,
        priority: annPriority,
        targetMetric: annMetric.trim().slice(0, 120),
        authorUid: currentMember.uid,
        authorName: currentMember.username,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'notifications', nId), {
        communityId: COMMUNITY_ID,
        targetUid: 'all',
        type: 'announcement',
        title: `Owner Notice: ${cleanTitle}`.slice(0, 120),
        body: cleanBody.slice(0, 320),
        actorUid: currentMember.uid,
        actorName: currentMember.username,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      setAnnTitle('');
      setAnnContent('');
      setAnnMetric('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'announcements');
    }
  };

  const handleAdjustPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetMember = members.find((m) => m.uid === adjMemberUid);
    const delta = Math.round(Number(adjPoints) || 0);
    const cleanReason = adjReason.trim().slice(0, 200);
    if (!targetMember || delta === 0 || cleanReason.length < 2) return;

    try {
      const batch = writeBatch(db);
      const txId = `tx_admin_${Date.now()}`;
      const todayStr = getTodayDateString(config.timezone);

      batch.set(doc(db, 'point_transactions', txId), {
        communityId: COMMUNITY_ID,
        uid: targetMember.uid,
        username: targetMember.username,
        reason: `Owner Adjustment: ${cleanReason}`.slice(0, 200),
        category: 'admin_adjustment',
        points: delta,
        date: todayStr,
        actorUid: currentMember.uid,
        createdAt: serverTimestamp(),
      });

      batch.update(doc(db, 'members', targetMember.uid), {
        totalPoints: Math.max(0, targetMember.totalPoints + delta),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setAdjPoints(0);
      setAdjReason('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'point_transactions');
    }
  };

  const handleToggleFlagReview = async (rev: DailyReview) => {
    try {
      await updateDoc(doc(db, 'daily_reviews', rev.id), {
        flaggedByAdmin: !rev.flaggedByAdmin,
        pointsAwarded: rev.pointsAwarded,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `daily_reviews/${rev.id}`);
    }
  };

  const handleApproveQuote = async (q: MotivationalQuote) => {
    try {
      await updateDoc(doc(db, 'quotes', q.id), {
        status: 'approved',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `quotes/${q.id}`);
    }
  };

  const handleDeleteQuote = async (qId: string) => {
    try {
      await deleteDoc(doc(db, 'quotes', qId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `quotes/${qId}`);
    }
  };

  const pendingQuotes = quotes.filter((q) => q.status === 'pending');

  return (
    <div className="space-y-8">
      {/* Owner Command Banner */}
      <div className="bg-[#0D1326] border border-[#00E5FF]/40 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-[#00E5FF]">
            <Shield className="w-4 h-4" />
            <span>OWNER ADMINISTRATOR COMMAND CENTER</span>
          </div>
          <h1 className="text-2xl font-bold font-display text-white">
            Member Governance, Rules & Squad Moderation
          </h1>
          <p className="text-xs text-[#94A3B8]">
            Manage the 3–4 friend slots, approve invitations, configure marathon scoring, and
            verify daily reports.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono">
          <span>
            Approved:{' '}
            <strong className="text-[#10B981]">
              {members.filter((m) => m.status === 'approved').length}
            </strong>
          </span>
          <span aria-hidden="true" className="text-[#64748B]">
            ·
          </span>
          <span>
            Pending:{' '}
            <strong className="text-[#F59E0B]">
              {members.filter((m) => m.status === 'pending').length}
            </strong>
          </span>
        </div>
      </div>

      {/* 1. Member Management & Private Invitation Codes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Member Approvals & Status Management */}
        <div className="lg:col-span-7 bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#00E5FF]" />
            <h2 className="text-lg font-bold font-display text-white">
              Squad Member Directory & Approvals
            </h2>
          </div>

          <div className="divide-y divide-[#1E293B]">
            {members.map((m) => (
              <div
                key={m.uid}
                className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white">{m.username}</span>
                    <span className="text-xs text-[#64748B]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs font-mono text-[#00E5FF]">
                      {m.role.toUpperCase()}
                    </span>
                    <span className="text-xs text-[#64748B]" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={`text-xs font-mono ${
                        m.status === 'approved'
                          ? 'text-[#10B981]'
                          : m.status === 'pending'
                          ? 'text-[#F59E0B]'
                          : 'text-[#EF4444]'
                      }`}
                    >
                      {m.status.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-xs text-[#94A3B8] font-mono mt-0.5">
                    Invite: {m.inviteCodeUsed} · {m.totalPoints} pts · {m.questionsCompleted} Qs
                  </p>
                </div>

                {m.role !== 'owner' && (
                  <div className="flex flex-wrap items-center gap-2">
                    {m.status !== 'approved' && (
                      <button
                        onClick={() => handleMemberStatus(m, 'approved')}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#10B981] text-[#060913] font-bold text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                    )}
                    {m.status !== 'suspended' && (
                      <button
                        onClick={() => handleMemberStatus(m, 'suspended')}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#F59E0B]/20 border border-[#F59E0B] text-[#F59E0B] font-semibold text-xs cursor-pointer"
                      >
                        Suspend
                      </button>
                    )}
                    {m.status !== 'rejected' && (
                      <button
                        onClick={() => handleMemberStatus(m, 'rejected')}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#EF4444]/20 border border-[#EF4444] text-[#EF4444] font-semibold text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Invitation Code Generator */}
        <div className="lg:col-span-5 bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#F59E0B]" />
            <h2 className="text-lg font-bold font-display text-white">
              Private Friend Invitations
            </h2>
          </div>

          <form onSubmit={handleCreateInvitation} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={newInviteCode}
                onChange={(e) => setNewInviteCode(e.target.value.toUpperCase())}
                placeholder="Code (e.g. ELITE-05)"
                maxLength={32}
                className="px-3 py-2 rounded-xl bg-[#060913] border border-[#1E293B] font-mono text-xs text-[#00E5FF]"
              />
              <input
                type="text"
                required
                value={newInviteName}
                onChange={(e) => setNewInviteName(e.target.value)}
                placeholder="Friend's Name"
                maxLength={50}
                className="px-3 py-2 rounded-xl bg-[#060913] border border-[#1E293B] text-xs text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-[#00E5FF] text-[#060913] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Issue Invitation Code</span>
            </button>
          </form>

          <div className="divide-y divide-[#1E293B] max-h-60 overflow-y-auto">
            {invitations.map((inv) => (
              <div
                key={inv.code}
                className="py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-[#00E5FF]">{inv.code}</span>
                  <span className="text-[#94A3B8]"> · {inv.invitedName}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono ${
                      inv.status === 'active' ? 'text-[#10B981]' : 'text-[#64748B]'
                    }`}
                  >
                    {inv.status.toUpperCase()}
                  </span>
                  <button
                    onClick={() => handleRevokeInvite(inv.code)}
                    className="p-1 text-[#64748B] hover:text-[#EF4444] cursor-pointer"
                    title="Delete Invite"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Marathon Dates, Targets & Configurable Point Rules */}
      <form
        onSubmit={handleSaveConfig}
        className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-[#00E5FF]" />
            <h2 className="text-lg font-bold font-display text-white">
              Marathon Dates, Group Targets & Scoring Rules
            </h2>
          </div>
          {configSavedMsg && (
            <span className="text-xs text-[#10B981] font-medium">{configSavedMsg}</span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs text-[#94A3B8] mb-1">Marathon Title</label>
            <input
              type="text"
              value={cfgTitle}
              onChange={(e) => setCfgTitle(e.target.value)}
              maxLength={120}
              className="w-full px-3.5 py-2 rounded-xl bg-[#060913] border border-[#1E293B] text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">Start Date</label>
            <input
              type="date"
              value={cfgStart}
              onChange={(e) => setCfgStart(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#060913] border border-[#1E293B] font-mono text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">End Date</label>
            <input
              type="date"
              value={cfgEnd}
              onChange={(e) => setCfgEnd(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#060913] border border-[#1E293B] font-mono text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">
              Group Question Target
            </label>
            <input
              type="number"
              value={cfgGroupTarget}
              onChange={(e) => setCfgGroupTarget(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-xl bg-[#060913] border border-[#1E293B] font-mono text-xs text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 pt-2 border-t border-[#1E293B]">
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">
              Daily Goal Hours
            </label>
            <input
              type="number"
              value={cfgDailyHours}
              onChange={(e) => setCfgDailyHours(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[#060913] border border-[#1E293B] font-mono text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">
              Daily Review Pts
            </label>
            <input
              type="number"
              value={ptsReview}
              onChange={(e) => setPtsReview(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[#060913] border border-[#1E293B] font-mono text-xs text-[#00E5FF]"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">
              Study Session Pts
            </label>
            <input
              type="number"
              value={ptsSession}
              onChange={(e) => setPtsSession(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[#060913] border border-[#1E293B] font-mono text-xs text-[#00E5FF]"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">
              Daily Target Pts
            </label>
            <input
              type="number"
              value={ptsDailyTarget}
              onChange={(e) => setPtsDailyTarget(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[#060913] border border-[#1E293B] font-mono text-xs text-[#00E5FF]"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">
              Weekly Target Pts
            </label>
            <input
              type="number"
              value={ptsWeeklyTarget}
              onChange={(e) => setPtsWeeklyTarget(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[#060913] border border-[#1E293B] font-mono text-xs text-[#00E5FF]"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">
              7-Day Streak Pts
            </label>
            <input
              type="number"
              value={ptsStreak7}
              onChange={(e) => setPtsStreak7(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[#060913] border border-[#1E293B] font-mono text-xs text-[#F59E0B]"
            />
          </div>
        </div>

        <button
          type="submit"
          className="min-h-[42px] px-5 py-2.5 rounded-xl bg-[#00E5FF] text-[#060913] font-bold text-xs hover:bg-[#00E5FF]/90 transition-colors cursor-pointer"
        >
          Save Marathon Configuration & Scoring Rules
        </button>
      </form>

      {/* 3. Point Correction / Moderation & Publish Announcements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Point Corrections & Review Moderation */}
        <div className="lg:col-span-6 bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-[#F59E0B]" />
            <h2 className="text-lg font-bold font-display text-white">
              Correct Invalid Points & Moderate Reviews
            </h2>
          </div>

          <form onSubmit={handleAdjustPoints} className="space-y-3 bg-[#060913] p-4 rounded-xl border border-[#1E293B]">
            <p className="text-xs text-[#94A3B8]">
              Award bonus points or deduct invalid points from any member (logged in audit ledger):
            </p>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={adjMemberUid}
                onChange={(e) => setAdjMemberUid(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#0D1326] border border-[#1E293B] text-xs text-white"
              >
                {members.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.username} ({m.totalPoints} pts)
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={adjPoints}
                onChange={(e) => setAdjPoints(Number(e.target.value))}
                placeholder="Points (+25 or -25)"
                className="px-3 py-2 rounded-lg bg-[#0D1326] border border-[#1E293B] font-mono text-xs text-white"
              />
            </div>
            <input
              type="text"
              required
              maxLength={200}
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="Reason for point correction / bonus..."
              className="w-full px-3 py-2 rounded-lg bg-[#0D1326] border border-[#1E293B] text-xs text-white"
            />
            <button
              type="submit"
              className="min-h-[38px] px-4 py-2 rounded-lg bg-[#F59E0B] text-[#060913] font-bold text-xs cursor-pointer"
            >
              Execute Point Adjustment
            </button>
          </form>

          {/* Recent Daily Reviews Audit */}
          <div className="space-y-2.5 max-h-60 overflow-y-auto">
            {reviews.slice(0, 6).map((rev) => (
              <div
                key={rev.id}
                className="p-3 rounded-xl bg-[#060913] border border-[#1E293B] flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-semibold text-white">{rev.username}</span>
                  <span className="text-[#94A3B8]">
                    {' '}
                    · {rev.date} · {rev.questionsCompleted} Qs in {rev.studyHours}h (+
                    {rev.pointsAwarded} pts)
                  </span>
                </div>
                <button
                  onClick={() => handleToggleFlagReview(rev)}
                  className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] flex items-center gap-1 cursor-pointer ${
                    rev.flaggedByAdmin
                      ? 'bg-[#EF4444]/20 border-[#EF4444] text-[#EF4444]'
                      : 'border-[#1E293B] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <AlertTriangle className="w-3 h-3" />
                  <span>{rev.flaggedByAdmin ? 'Flagged' : 'Flag'}</span>
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Publish Announcements & Approve Quotes */}
        <div className="lg:col-span-6 space-y-6">
          <form
            onSubmit={handlePublishAnnouncement}
            className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-[#00E5FF]" />
              <h2 className="text-lg font-bold font-display text-white">
                Publish Squad Notice Board Announcement
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                maxLength={140}
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Announcement Title"
                className="sm:col-span-2 px-3.5 py-2 rounded-xl bg-[#060913] border border-[#1E293B] text-xs text-white"
              />
              <select
                value={annPriority}
                onChange={(e) =>
                  setAnnPriority(e.target.value as 'normal' | 'exam' | 'urgent')
                }
                className="px-3 py-2 rounded-xl bg-[#060913] border border-[#1E293B] text-xs text-white"
              >
                <option value="exam">Exam Reminder</option>
                <option value="urgent">Urgent Update</option>
                <option value="normal">General Notice</option>
              </select>
            </div>

            <textarea
              rows={2}
              required
              maxLength={800}
              value={annContent}
              onChange={(e) => setAnnContent(e.target.value)}
              placeholder="Write announcement details for the squad..."
              className="w-full px-3.5 py-2 rounded-xl bg-[#060913] border border-[#1E293B] text-xs text-white"
            />

            <input
              type="text"
              maxLength={120}
              value={annMetric}
              onChange={(e) => setAnnMetric(e.target.value)}
              placeholder="Group Goal / Target Metric (optional)"
              className="w-full px-3.5 py-2 rounded-xl bg-[#060913] border border-[#1E293B] text-xs text-white"
            />

            <button
              type="submit"
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#00E5FF] text-[#060913] font-bold text-xs cursor-pointer"
            >
              Publish Notice & Alert Squad
            </button>
          </form>

          {/* Quote Moderation Queue */}
          <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-3">
            <h3 className="text-base font-bold font-display text-white">
              Tanglish Quote Moderation Queue ({pendingQuotes.length} Pending)
            </h3>
            {pendingQuotes.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                No pending member quotes waiting for approval.
              </p>
            ) : (
              pendingQuotes.map((pq) => (
                <div
                  key={pq.id}
                  className="p-3.5 rounded-xl bg-[#060913] border border-[#1E293B] flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="text-white font-semibold">&ldquo;{pq.text}&rdquo;</p>
                    <p className="text-[#94A3B8] mt-0.5">
                      By {pq.authorName} · {pq.category.toUpperCase()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleApproveQuote(pq)}
                      className="px-3 py-1.5 rounded-lg bg-[#10B981] text-[#060913] font-bold cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleDeleteQuote(pq.id)}
                      className="p-1.5 text-[#EF4444] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
