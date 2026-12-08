import React, { useState } from 'react';
import {
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Flame,
  Trophy,
  Sparkles,
  ThumbsUp,
  Send,
  Activity,
} from 'lucide-react';
import {
  COMMUNITY_ID,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { ActivityEvent, MemberProfile } from '../types';

interface ActivityWallProps {
  currentMember: MemberProfile;
  activities: ActivityEvent[];
}

export const ActivityWall: React.FC<ActivityWallProps> = ({
  currentMember,
  activities,
}) => {
  const [statusMessage, setStatusMessage] = useState('');
  const [activityType, setActivityType] = useState<
    'questions' | 'record' | 'challenge' | 'focus'
  >('questions');
  const [posting, setPosting] = useState(false);

  const handlePostMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMsg = statusMessage.trim().slice(0, 300);
    if (cleanMsg.length < 3) return;
    setPosting(true);

    try {
      const actId = `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await setDoc(doc(db, 'activity_feed', actId), {
        communityId: COMMUNITY_ID,
        uid: currentMember.uid,
        username: currentMember.username,
        avatarUrl: currentMember.avatarUrl,
        type: activityType,
        message: cleanMsg,
        pointsEarned: 0,
        fireCount: 1,
        clapCount: 0,
        trophyCount: 0,
        motivationCount: 0,
        lastReactedByUid: currentMember.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setStatusMessage('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'activity_feed');
    } finally {
      setPosting(false);
    }
  };

  const handleReact = async (
    event: ActivityEvent,
    reaction: 'fireCount' | 'clapCount' | 'trophyCount' | 'motivationCount'
  ) => {
    try {
      await updateDoc(doc(db, 'activity_feed', event.id), {
        [reaction]: (event[reaction] || 0) + 1,
        lastReactedByUid: currentMember.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `activity_feed/${event.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-[#00E5FF]">
            REAL-TIME SQUAD CELEBRATION FEED
          </p>
          <h1 className="text-2xl font-bold font-display text-white mt-0.5">
            Friends Activity Wall
          </h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Celebrate every completed question sprint, timetable milestone, and personal record
            with positive reactions.
          </p>
        </div>
      </div>

      {/* Share a Personal Study Milestone / Record */}
      <form
        onSubmit={handlePostMilestone}
        className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <select
          value={activityType}
          onChange={(e) =>
            setActivityType(
              e.target.value as 'questions' | 'record' | 'challenge' | 'focus'
            )
          }
          className="px-3.5 py-2.5 rounded-xl bg-[#060913] border border-[#1E293B] text-xs text-white"
        >
          <option value="questions">Question Sprint</option>
          <option value="record">New Personal Record</option>
          <option value="challenge">Challenge Update</option>
          <option value="focus">Focus Milestone</option>
        </select>

        <input
          type="text"
          value={statusMessage}
          onChange={(e) => setStatusMessage(e.target.value)}
          maxLength={300}
          placeholder="Share a live win (e.g. Just completed 50 Electrochemistry questions in 90 mins!)"
          className="flex-1 px-4 py-2.5 rounded-xl bg-[#060913] border border-[#1E293B] text-xs text-white focus:outline-none focus:border-[#00E5FF]"
        />

        <button
          type="submit"
          disabled={posting}
          className="min-h-[42px] px-4 py-2.5 rounded-xl bg-[#00E5FF] text-[#060913] font-bold text-xs hover:bg-[#00E5FF]/90 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Post Update</span>
        </button>
      </form>

      {/* Activity Feed List */}
      {activities.length === 0 ? (
        <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-10 text-center space-y-2">
          <Activity className="w-8 h-8 text-[#00E5FF] mx-auto" />
          <h3 className="text-base font-bold text-white">No Squad Activity Yet</h3>
          <p className="text-xs text-[#94A3B8]">
            Complete a timetable session, submit a daily review, or post a question sprint to
            ignite the wall!
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {activities.map((act) => (
            <div
              key={act.id}
              className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#060913] border border-[#1E293B] overflow-hidden shrink-0 flex items-center justify-center font-bold text-xs text-[#00E5FF]">
                  {act.avatarUrl ? (
                    <img
                      src={act.avatarUrl}
                      alt={act.username}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    act.username.slice(0, 2).toUpperCase()
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-white">{act.username}</span>
                    <span className="text-[#64748B]" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-[#00E5FF]">
                      {act.type.toUpperCase()}
                    </span>
                    {act.pointsEarned > 0 && (
                      <>
                        <span className="text-[#64748B]" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono text-[#10B981] font-bold">
                          +{act.pointsEarned} pts
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-sm text-[#F1F5F9] leading-relaxed">{act.message}</p>
                  <p className="text-[11px] font-mono text-[#64748B]">
                    {act.createdAt?.toDate
                      ? act.createdAt.toDate().toLocaleString()
                      : 'Just now'}
                  </p>
                </div>
              </div>

              {/* 4 Supportive Reaction Buttons: Fire, Clap, Trophy, Motivation */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  onClick={() => handleReact(act, 'fireCount')}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#060913] border border-[#1E293B] hover:border-[#F59E0B] text-xs text-[#F1F5F9] flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Flame className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>Fire</span>
                  <span className="font-mono tabular-nums text-[#00E5FF]">
                    {act.fireCount || 0}
                  </span>
                </button>

                <button
                  onClick={() => handleReact(act, 'clapCount')}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#060913] border border-[#1E293B] hover:border-[#00E5FF] text-xs text-[#F1F5F9] flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ThumbsUp className="w-3.5 h-3.5 text-[#00E5FF]" />
                  <span>Clap</span>
                  <span className="font-mono tabular-nums text-[#00E5FF]">
                    {act.clapCount || 0}
                  </span>
                </button>

                <button
                  onClick={() => handleReact(act, 'trophyCount')}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#060913] border border-[#1E293B] hover:border-[#F59E0B] text-xs text-[#F1F5F9] flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trophy className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>Trophy</span>
                  <span className="font-mono tabular-nums text-[#00E5FF]">
                    {act.trophyCount || 0}
                  </span>
                </button>

                <button
                  onClick={() => handleReact(act, 'motivationCount')}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#060913] border border-[#1E293B] hover:border-[#10B981] text-xs text-[#F1F5F9] flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>Motivation</span>
                  <span className="font-mono tabular-nums text-[#00E5FF]">
                    {act.motivationCount || 0}
                  </span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
