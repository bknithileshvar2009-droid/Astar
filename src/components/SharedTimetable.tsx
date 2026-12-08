import React, { useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Calendar,
  Clock,
  Plus,
  Edit3,
  Trash2,
  CheckCircle2,
  XCircle,
  History,
  AlertCircle,
  UserCheck,
} from 'lucide-react';
import {
  COMMUNITY_ID,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  MarathonConfig,
  MemberProfile,
  TimetableHistory,
  TimetableSession,
} from '../types';
import { getTodayDateString } from '../constants/quotes';

interface SharedTimetableProps {
  currentMember: MemberProfile;
  members: MemberProfile[];
  config: MarathonConfig;
  sessions: TimetableSession[];
  history: TimetableHistory[];
}

export const SharedTimetable: React.FC<SharedTimetableProps> = ({
  currentMember,
  members,
  config,
  sessions,
  history,
}) => {
  const todayStr = getTodayDateString(config.timezone);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [viewMode, setViewMode] = useState<'today' | 'all' | 'history'>('today');

  // Form state for create / edit
  const [editingSession, setEditingSession] = useState<TimetableSession | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [date, setDate] = useState(todayStr);
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [startTime, setStartTime] = useState('06:00');
  const [endTime, setEndTime] = useState('08:00');
  const [description, setDescription] = useState('');
  const [assignedTo, setAssignedTo] = useState('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);

  const approvedMembers = members.filter((m) => m.status === 'approved');

  const openCreateModal = () => {
    setEditingSession(null);
    setDate(selectedDate || todayStr);
    setSubject('');
    setTopic('');
    setStartTime('06:00');
    setEndTime('08:00');
    setDescription('');
    setAssignedTo('all');
    setConflictMsg(null);
    setShowForm(true);
  };

  const openEditModal = (session: TimetableSession) => {
    setEditingSession(session);
    setDate(session.date);
    setSubject(session.subject);
    setTopic(session.topic);
    setStartTime(session.startTime);
    setEndTime(session.endTime);
    setDescription(session.description);
    setAssignedTo(session.assignedTo);
    setConflictMsg(null);
    setShowForm(true);
  };

  const handleSaveSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setConflictMsg(null);

    const cleanSubject = subject.trim().slice(0, 80);
    const cleanTopic = topic.trim().slice(0, 140);
    const cleanDesc = description.trim().slice(0, 400);
    if (!cleanSubject || !cleanTopic) return;

    const assignedMember = approvedMembers.find((m) => m.uid === assignedTo);
    const assignedToName =
      assignedTo === 'all'
        ? 'Whole Squad'
        : assignedMember
        ? assignedMember.username
        : 'Squad Member';

    try {
      if (!editingSession) {
        const sessionId = `tt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const histId = `th_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const notifId = `nt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const batch = writeBatch(db);

        batch.set(doc(db, 'timetable_sessions', sessionId), {
          communityId: COMMUNITY_ID,
          date,
          subject: cleanSubject,
          topic: cleanTopic,
          startTime,
          endTime,
          description: cleanDesc,
          assignedTo,
          assignedToName,
          status: 'pending',
          createdByUid: currentMember.uid,
          createdByName: currentMember.username,
          lastEditedByUid: currentMember.uid,
          lastEditedByName: currentMember.username,
          version: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.set(doc(db, 'timetable_history', histId), {
          communityId: COMMUNITY_ID,
          sessionId,
          sessionTopic: `${cleanSubject}: ${cleanTopic}`.slice(0, 140),
          action: 'created',
          editorUid: currentMember.uid,
          editorName: currentMember.username,
          summary: `Scheduled ${cleanSubject} (${startTime}-${endTime}) for ${assignedToName}`,
          createdAt: serverTimestamp(),
        });

        batch.set(doc(db, 'notifications', notifId), {
          communityId: COMMUNITY_ID,
          targetUid: 'all',
          type: 'timetable',
          title: 'New Timetable Session Added',
          body: `${currentMember.username} added "${cleanSubject}: ${cleanTopic}" on ${date} (${startTime}–${endTime}).`,
          actorUid: currentMember.uid,
          actorName: currentMember.username,
          createdAt: serverTimestamp(),
        });

        await batch.commit();
        setShowForm(false);
      } else {
        // Optimistic concurrency check to prevent accidental simultaneous overwrites
        const sessionRef = doc(db, 'timetable_sessions', editingSession.id);
        const latestSnap = await getDoc(sessionRef);
        if (!latestSnap.exists()) {
          setConflictMsg('This session was deleted by another friend.');
          return;
        }
        const latestData = latestSnap.data();
        if (latestData.version !== editingSession.version) {
          setConflictMsg(
            `Simultaneous edit detected! ${latestData.lastEditedByName} updated this session moments ago (v${latestData.version}). Please close and re-open to merge your changes safely.`
          );
          return;
        }

        const histId = `th_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const batch = writeBatch(db);

        batch.update(sessionRef, {
          date,
          subject: cleanSubject,
          topic: cleanTopic,
          startTime,
          endTime,
          description: cleanDesc,
          assignedTo,
          assignedToName,
          status: editingSession.status,
          lastEditedByUid: currentMember.uid,
          lastEditedByName: currentMember.username,
          version: editingSession.version + 1,
          updatedAt: serverTimestamp(),
        });

        batch.set(doc(db, 'timetable_history', histId), {
          communityId: COMMUNITY_ID,
          sessionId: editingSession.id,
          sessionTopic: `${cleanSubject}: ${cleanTopic}`.slice(0, 140),
          action: 'updated',
          editorUid: currentMember.uid,
          editorName: currentMember.username,
          summary: `Edited schedule (${startTime}-${endTime}, v${editingSession.version + 1})`,
          createdAt: serverTimestamp(),
        });

        await batch.commit();
        setShowForm(false);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'timetable_sessions');
    }
  };

  const handleStatusChange = async (
    session: TimetableSession,
    newStatus: 'pending' | 'completed' | 'missed'
  ) => {
    if (session.status === newStatus) return;
    setBusyId(session.id);
    setConflictMsg(null);

    try {
      const sessionRef = doc(db, 'timetable_sessions', session.id);
      const latestSnap = await getDoc(sessionRef);
      if (!latestSnap.exists()) return;
      const latestData = latestSnap.data();

      if (latestData.version !== session.version) {
        setConflictMsg(
          `Simultaneous edit protected: ${latestData.lastEditedByName} just updated "${session.topic}".`
        );
        setBusyId(null);
        return;
      }

      const batch = writeBatch(db);
      batch.update(sessionRef, {
        status: newStatus,
        lastEditedByUid: currentMember.uid,
        lastEditedByName: currentMember.username,
        version: session.version + 1,
        updatedAt: serverTimestamp(),
      });

      const histId = `th_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      batch.set(doc(db, 'timetable_history', histId), {
        communityId: COMMUNITY_ID,
        sessionId: session.id,
        sessionTopic: `${session.subject}: ${session.topic}`.slice(0, 140),
        action: 'status_changed',
        editorUid: currentMember.uid,
        editorName: currentMember.username,
        summary: `Marked session as ${newStatus.toUpperCase()}`,
        createdAt: serverTimestamp(),
      });

      // Award pointsStudySession if transitioning to completed and not previously claimed by this user for this session
      if (newStatus === 'completed') {
        const txDocId = `tx_session_${session.id}_${currentMember.uid}`.replace(
          /[^a-zA-Z0-9_-]/g,
          '_'
        );
        const existingTx = await getDoc(doc(db, 'point_transactions', txDocId));

        if (!existingTx.exists()) {
          const pts = config.pointsStudySession || 15;
          batch.set(doc(db, 'point_transactions', txDocId), {
            communityId: COMMUNITY_ID,
            uid: currentMember.uid,
            username: currentMember.username,
            reason: `Completed study session: ${session.subject} (${session.topic})`.slice(0, 200),
            category: 'study_session',
            points: pts,
            date: session.date,
            actorUid: currentMember.uid,
            createdAt: serverTimestamp(),
          });

          batch.update(doc(db, 'members', currentMember.uid), {
            totalPoints: currentMember.totalPoints + pts,
            updatedAt: serverTimestamp(),
          });

          const actId = `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
          batch.set(doc(db, 'activity_feed', actId), {
            communityId: COMMUNITY_ID,
            uid: currentMember.uid,
            username: currentMember.username,
            avatarUrl: currentMember.avatarUrl,
            type: 'timetable',
            message: `Completed scheduled timetable session "${session.subject}: ${session.topic}"!`,
            pointsEarned: pts,
            fireCount: 1,
            clapCount: 0,
            trophyCount: 0,
            motivationCount: 0,
            lastReactedByUid: currentMember.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `timetable_sessions/${session.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSession = async (session: TimetableSession) => {
    setBusyId(session.id);
    try {
      const histId = `th_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await setDoc(doc(db, 'timetable_history', histId), {
        communityId: COMMUNITY_ID,
        sessionId: session.id,
        sessionTopic: `${session.subject}: ${session.topic}`.slice(0, 140),
        action: 'deleted',
        editorUid: currentMember.uid,
        editorName: currentMember.username,
        summary: `Deleted session (${session.date} ${session.startTime}-${session.endTime})`,
        createdAt: serverTimestamp(),
      });
      await deleteDoc(doc(db, 'timetable_sessions', session.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `timetable_sessions/${session.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const displayedSessions = sessions
    .filter((s) => (viewMode === 'today' ? s.date === selectedDate : true))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));

  return (
    <div className="space-y-6">
      {/* Top Header & Action Controls */}
      <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-[#00E5FF]">
            REAL-TIME SYNCHRONIZED SQUAD SCHEDULE
          </p>
          <h1 className="text-2xl font-bold font-display text-white mt-0.5">
            Common Shared Timetable
          </h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Any approved friend can create or update sessions. Optimistic version locking protects
            against simultaneous overwrite conflicts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#060913] border border-[#1E293B] rounded-xl">
            <button
              onClick={() => setViewMode('today')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                viewMode === 'today'
                  ? 'bg-[#00E5FF] text-[#060913]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              By Date
            </button>
            <button
              onClick={() => setViewMode('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                viewMode === 'all'
                  ? 'bg-[#00E5FF] text-[#060913]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              All Sessions ({sessions.length})
            </button>
            <button
              onClick={() => setViewMode('history')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'history'
                  ? 'bg-[#00E5FF] text-[#060913]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Edit History</span>
            </button>
          </div>

          <button
            onClick={openCreateModal}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#00E5FF] text-[#060913] font-bold text-xs hover:bg-[#00E5FF]/90 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Study Session</span>
          </button>
        </div>
      </div>

      {conflictMsg && (
        <div className="p-4 rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/40 text-xs text-[#FDE68A] flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 text-[#F59E0B] shrink-0" />
          <span>{conflictMsg}</span>
        </div>
      )}

      {/* Date Picker Bar when in 'today' mode */}
      {viewMode === 'today' && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0D1326] border border-[#1E293B] rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <Calendar className="w-4 h-4 text-[#00E5FF]" />
            <span className="text-sm font-semibold text-white">
              {selectedDate === todayStr
                ? `Today's Timetable (${todayStr})`
                : `Schedule for ${selectedDate}`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-[#060913] border border-[#1E293B] text-xs font-mono text-white"
            />
            {selectedDate !== todayStr && (
              <button
                onClick={() => setSelectedDate(todayStr)}
                className="px-3 py-1.5 rounded-lg bg-[#1E293B] text-xs text-[#00E5FF] hover:bg-[#334155] cursor-pointer"
              >
                Jump to Today
              </button>
            )}
          </div>
        </div>
      )}

      {/* View Mode: Edit History */}
      {viewMode === 'history' ? (
        <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold font-display text-white">
            Timetable Change History
          </h2>
          {history.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">No timetable edits recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#1E293B]">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-white">{item.editorName}</span>
                      <span className="text-[#64748B]" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono text-[#00E5FF]">
                        {item.action.toUpperCase()}
                      </span>
                      <span className="text-[#64748B]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[#CBD5E1]">{item.sessionTopic}</span>
                    </div>
                    <p className="text-xs text-[#94A3B8] mt-0.5">{item.summary}</p>
                  </div>
                  <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
                    {item.createdAt?.toDate
                      ? item.createdAt.toDate().toLocaleString()
                      : 'Just now'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Sessions List */
        <div className="space-y-4">
          {displayedSessions.length === 0 ? (
            <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-10 text-center space-y-3">
              <Calendar className="w-8 h-8 text-[#00E5FF] mx-auto" />
              <h3 className="text-base font-bold text-white">
                No Study Sessions Scheduled for {selectedDate}
              </h3>
              <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
                Create a shared study block for the whole group or assign a targeted topic sprint to
                an individual friend.
              </p>
              <button
                onClick={openCreateModal}
                className="min-h-[42px] px-5 py-2.5 rounded-xl bg-[#00E5FF] text-[#060913] font-bold text-xs cursor-pointer"
              >
                Schedule First Session
              </button>
            </div>
          ) : (
            displayedSessions.map((session) => (
              <div
                key={session.id}
                className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-[#334155] transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                    <span className="font-mono text-[#00E5FF] tabular-nums">
                      {session.date} · {session.startTime} – {session.endTime}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-white font-medium">
                      <UserCheck className="w-3.5 h-3.5 text-[#F59E0B]" />
                      {session.assignedToName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#64748B]">v{session.version}</span>
                  </div>

                  <h3 className="text-base md:text-lg font-bold font-display text-white">
                    {session.subject} — {session.topic}
                  </h3>

                  {session.description && (
                    <p className="text-xs text-[#94A3B8] leading-relaxed max-w-2xl">
                      {session.description}
                    </p>
                  )}

                  <p className="text-[11px] text-[#64748B]">
                    Created by {session.createdByName} · Last edited by{' '}
                    <span className="text-[#CBD5E1]">{session.lastEditedByName}</span>
                  </p>
                </div>

                {/* Status & Edit Controls */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleStatusChange(session, 'completed')}
                    disabled={busyId === session.id}
                    className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                      session.status === 'completed'
                        ? 'bg-[#10B981] text-[#060913] font-bold'
                        : 'bg-[#060913] border border-[#1E293B] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Completed (+{config.pointsStudySession} pts)</span>
                  </button>

                  <button
                    onClick={() => handleStatusChange(session, 'pending')}
                    disabled={busyId === session.id}
                    className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      session.status === 'pending'
                        ? 'bg-[#F59E0B]/20 border border-[#F59E0B] text-[#F59E0B]'
                        : 'bg-[#060913] border border-[#1E293B] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    Pending
                  </button>

                  <button
                    onClick={() => handleStatusChange(session, 'missed')}
                    disabled={busyId === session.id}
                    className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer ${
                      session.status === 'missed'
                        ? 'bg-[#EF4444]/20 border border-[#EF4444] text-[#EF4444]'
                        : 'bg-[#060913] border border-[#1E293B] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Missed</span>
                  </button>

                  <button
                    onClick={() => openEditModal(session)}
                    className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#060913] border border-[#1E293B] text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
                    title="Edit Session"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => handleDeleteSession(session)}
                    disabled={busyId === session.id}
                    className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#060913] border border-[#1E293B] text-[#94A3B8] hover:text-[#EF4444] flex items-center justify-center cursor-pointer"
                    title="Delete Session"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Create / Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-[#0D1326] border border-[#1E293B] rounded-3xl p-6 md:p-8 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold font-display text-white">
                {editingSession ? 'Edit Shared Study Session' : 'Add Shared Study Session'}
              </h2>
              <button
                onClick={() => setShowForm(false)}
                className="text-xs text-[#94A3B8] hover:text-white cursor-pointer"
              >
                Close
              </button>
            </div>

            {conflictMsg && (
              <div className="p-3.5 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#FCA5A5]">
                {conflictMsg}
              </div>
            )}

            <form onSubmit={handleSaveSession} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Session Date</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#060913] border border-[#1E293B] text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Assign To</label>
                  <select
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#060913] border border-[#1E293B] text-xs text-white"
                  >
                    <option value="all">Whole Squad (Common)</option>
                    {approvedMembers.map((m) => (
                      <option key={m.uid} value={m.uid}>
                        {m.username} (Individual)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Starting Time</label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#060913] border border-[#1E293B] text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Ending Time</label>
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#060913] border border-[#1E293B] text-xs font-mono text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Subject</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Physics / Data Structures / Quantitative Aptitude"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#060913] border border-[#1E293B] text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Topic</label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Rotational Mechanics - 40 PYQ Sprint"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#060913] border border-[#1E293B] text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">
                  Description & Study Instructions
                </label>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Specify target question count, reference book, or mock test link..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#060913] border border-[#1E293B] text-xs text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-[#1E293B] text-xs text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-[#00E5FF] text-[#060913] font-bold text-xs hover:bg-[#00E5FF]/90 cursor-pointer"
                >
                  {editingSession ? 'Save Changes' : 'Publish to Squad Timetable'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
