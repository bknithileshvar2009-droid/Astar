import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  Flame,
  Trophy,
  Target,
  Calendar,
  Clock,
  CheckCircle2,
  ArrowUpRight,
  Radio,
  BookOpen,
  Megaphone,
  Quote,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  Announcement,
  DailyReview,
  MarathonConfig,
  MemberProfile,
  MotivationalQuote,
  NavTab,
  TimetableSession,
} from '../types';
import {
  BUILT_IN_TANGLISH_QUOTES,
  GENERATED_ASSETS,
  getFormattedDayHeader,
  getTodayDateString,
} from '../constants/quotes';

interface DashboardHomeProps {
  currentMember: MemberProfile;
  members: MemberProfile[];
  config: MarathonConfig;
  sessions: TimetableSession[];
  reviews: DailyReview[];
  quotes: MotivationalQuote[];
  announcements: Announcement[];
  onNavigate: (tab: NavTab) => void;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  currentMember,
  members,
  config,
  sessions,
  reviews,
  quotes,
  announcements,
  onNavigate,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [liveSubject, setLiveSubject] = useState(currentMember.activeStudySubject || '');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const todayStr = getTodayDateString(config.timezone);
  const formattedDay = getFormattedDayHeader(config.timezone);

  // Compute countdown to Marathon End Date
  const endMs = new Date(config.endDate).getTime() || Date.now() + 30 * 86400000;
  const diffMs = Math.max(0, endMs - nowMs);
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diffMs / (1000 * 60)) % 60);
  const seconds = Math.floor((diffMs / 1000) % 60);

  // Leaderboard rank
  const approvedMembers = members
    .filter((m) => m.status === 'approved')
    .sort((a, b) => b.totalPoints - a.totalPoints || b.questionsCompleted - a.questionsCompleted);
  const myRankIndex = approvedMembers.findIndex((m) => m.uid === currentMember.uid);
  const myRank = myRankIndex >= 0 ? myRankIndex + 1 : 1;

  // Today's questions completed from daily review if submitted
  const myTodayReview = reviews.find(
    (r) => r.uid === currentMember.uid && r.date === todayStr
  );
  const todayQuestionsDone = myTodayReview ? myTodayReview.questionsCompleted : 0;
  const targetPct = Math.min(
    100,
    Math.round((todayQuestionsDone / Math.max(1, currentMember.dailyQuestionTarget)) * 100)
  );

  // Today's timetable sessions
  const todaySessions = sessions
    .filter((s) => s.date === todayStr)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  // Deterministic daily Tanglish quote
  const approvedQuotes = quotes.filter((q) => q.status === 'approved');
  const pool =
    approvedQuotes.length > 0
      ? approvedQuotes.map((q) => ({ text: q.text, author: q.authorName }))
      : BUILT_IN_TANGLISH_QUOTES.map((q) => ({ text: q.text, author: q.authorName }));
  const dayOfYear = Math.floor(nowMs / 86400000);
  const todayQuote = pool[dayOfYear % pool.length] || pool[0];

  const handleToggleLiveStudy = async (nextStudying: boolean) => {
    setUpdatingStatus(true);
    try {
      const cleanSubj = (liveSubject.trim() || 'Focused Practice').slice(0, 80);
      await updateDoc(doc(db, 'members', currentMember.uid), {
        activeStudySubject: cleanSubj,
        isStudyingNow: nextStudying,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `members/${currentMember.uid}`);
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Hero Split: Welcome + Live Marathon Countdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Welcome & Live Study Status Card */}
        <div className="lg:col-span-7 relative rounded-2xl bg-[#0D1326] border border-[#1E293B] p-6 md:p-8 flex flex-col justify-between overflow-hidden">
          <img
            src={GENERATED_ASSETS.heroCommand}
            alt="Study Command Backdrop"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0D1326] via-[#0D1326]/90 to-transparent pointer-events-none" />

          <div className="relative z-10 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
              <span className="font-mono text-[#00E5FF]">{formattedDay}</span>
              <span aria-hidden="true">·</span>
              <span>{config.title}</span>
              <span aria-hidden="true">·</span>
              <span>
                Squad Size: {approvedMembers.length} {approvedMembers.length === 1 ? 'Member' : 'Friends'}
              </span>
            </div>

            <h1
              className="text-2xl md:text-4xl font-extrabold font-display text-white tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Vanakkam, {currentMember.username}. Every Question Counts Today.
            </h1>

            <p className="text-sm text-[#94A3B8] max-w-xl leading-relaxed">
              Today&apos;s personal target is{' '}
              <span className="text-white font-semibold tabular-nums">
                {currentMember.dailyQuestionTarget} questions
              </span>{' '}
              and{' '}
              <span className="text-white font-semibold tabular-nums">
                {config.dailyGoalHours} study hours
              </span>
              . Keep your squad updated with what you are studying right now.
            </p>
          </div>

          {/* Live Study Status Bar */}
          <div className="relative z-10 mt-6 pt-5 border-t border-[#1E293B] flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="flex-1">
              <label className="block text-[11px] text-[#94A3B8] mb-1">
                Your Current Live Subject / Topic
              </label>
              <input
                type="text"
                value={liveSubject}
                maxLength={80}
                onChange={(e) => setLiveSubject(e.target.value)}
                placeholder="e.g. Organic Chemistry - Reaction Mechanisms"
                className="w-full px-3.5 py-2 rounded-xl bg-[#060913] border border-[#1E293B] text-xs text-white focus:outline-none focus:border-[#00E5FF]"
              />
            </div>
            <div className="flex items-end gap-2 pt-1 sm:pt-4">
              <button
                onClick={() => handleToggleLiveStudy(!currentMember.isStudyingNow)}
                disabled={updatingStatus}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  currentMember.isStudyingNow
                    ? 'bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/40 hover:bg-[#10B981]/25'
                    : 'bg-[#00E5FF] text-[#060913] hover:bg-[#00E5FF]/90'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                <span>
                  {currentMember.isStudyingNow ? 'Live: Studying Now' : 'Broadcast Live Study'}
                </span>
              </button>
              <button
                onClick={() => onNavigate('review')}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1E293B] text-white hover:bg-[#334155] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {myTodayReview ? 'View Daily Review' : 'Submit Daily Review'}
              </button>
            </div>
          </div>
        </div>

        {/* Live Marathon Countdown Card */}
        <div className="lg:col-span-5 rounded-2xl bg-[#0D1326] border border-[#1E293B] p-6 md:p-8 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-mono text-[#00E5FF]">LIVE MARATHON COUNTDOWN</p>
              <h2 className="text-lg font-bold font-display text-white mt-0.5">
                Target Finish Window
              </h2>
            </div>
            <button
              onClick={() => onNavigate('marathon')}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#1E293B] text-xs text-[#94A3B8] hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <span>Milestones</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 4-Unit Monospace Digital Readout */}
          <div className="grid grid-cols-4 gap-2.5 my-6">
            <div className="bg-[#060913] border border-[#1E293B] rounded-xl p-3 text-center">
              <div className="text-2xl md:text-3xl font-bold font-mono tabular-nums text-[#00E5FF]">
                {String(days).padStart(2, '0')}
              </div>
              <div className="text-[11px] text-[#94A3B8] mt-1">Days</div>
            </div>
            <div className="bg-[#060913] border border-[#1E293B] rounded-xl p-3 text-center">
              <div className="text-2xl md:text-3xl font-bold font-mono tabular-nums text-white">
                {String(hours).padStart(2, '0')}
              </div>
              <div className="text-[11px] text-[#94A3B8] mt-1">Hours</div>
            </div>
            <div className="bg-[#060913] border border-[#1E293B] rounded-xl p-3 text-center">
              <div className="text-2xl md:text-3xl font-bold font-mono tabular-nums text-white">
                {String(minutes).padStart(2, '0')}
              </div>
              <div className="text-[11px] text-[#94A3B8] mt-1">Mins</div>
            </div>
            <div className="bg-[#060913] border border-[#1E293B] rounded-xl p-3 text-center">
              <div className="text-2xl md:text-3xl font-bold font-mono tabular-nums text-[#F59E0B]">
                {String(seconds).padStart(2, '0')}
              </div>
              <div className="text-[11px] text-[#94A3B8] mt-1">Secs</div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#94A3B8]">Today&apos;s Question Target Progress</span>
              <span className="font-mono tabular-nums text-white">
                {todayQuestionsDone} / {currentMember.dailyQuestionTarget} ({targetPct}%)
              </span>
            </div>
            <div className="w-full h-2 bg-[#060913] rounded-full overflow-hidden border border-[#1E293B]">
              <div
                className="h-full bg-gradient-to-r from-[#2563EB] to-[#00E5FF] transition-all duration-300"
                style={{ width: `${targetPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Full-Width 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#94A3B8] mb-2">
            <span>Total Earned Points</span>
            <Trophy className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <div className="text-2xl md:text-3xl font-bold font-mono tabular-nums text-white">
            {currentMember.totalPoints.toLocaleString()}
          </div>
          <div className="text-xs text-[#94A3B8] mt-1">
            +{config.pointsDailyReview} review · +{config.pointsStudySession} session
          </div>
        </div>

        <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#94A3B8] mb-2">
            <span>Questions Completed</span>
            <Target className="w-4 h-4 text-[#00E5FF]" />
          </div>
          <div className="text-2xl md:text-3xl font-bold font-mono tabular-nums text-white">
            {currentMember.questionsCompleted.toLocaleString()}
          </div>
          <div className="text-xs text-[#94A3B8] mt-1">
            Daily Target: {currentMember.dailyQuestionTarget} Qs
          </div>
        </div>

        <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#94A3B8] mb-2">
            <span>Current Consistency Streak</span>
            <Flame className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <div className="text-2xl md:text-3xl font-bold font-mono tabular-nums text-white">
            {currentMember.currentStreak} {currentMember.currentStreak === 1 ? 'Day' : 'Days'}
          </div>
          <div className="text-xs text-[#94A3B8] mt-1">
            Personal Best: {currentMember.longestStreak} Days
          </div>
        </div>

        <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#94A3B8] mb-2">
            <span>Leaderboard Position</span>
            <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
          </div>
          <div className="text-2xl md:text-3xl font-bold font-mono tabular-nums text-[#F59E0B]">
            #{myRank} <span className="text-sm font-normal text-[#94A3B8]">of {approvedMembers.length}</span>
          </div>
          <button
            onClick={() => onNavigate('leaderboard')}
            className="text-xs text-[#00E5FF] hover:underline mt-1 inline-flex items-center gap-1 cursor-pointer"
          >
            <span>View Full Standings</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Today's Motivational Tanglish Quote Banner */}
      <div className="bg-gradient-to-r from-[#0D1326] via-[#131C38] to-[#0D1326] border border-[#1E293B] rounded-2xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-mono text-[#F59E0B]">
            <Quote className="w-4 h-4" />
            <span>TODAY&apos;S TANGLISH MASS MOTIVATION</span>
          </div>
          <p className="text-lg md:text-xl font-bold font-display text-white tracking-tight">
            &ldquo;{todayQuote.text}&rdquo;
          </p>
          <p className="text-xs text-[#94A3B8]">
            Curated by {todayQuote.author} · Every comeback matters
          </p>
        </div>
        <button
          onClick={() => onNavigate('motivation')}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#060913] border border-[#1E293B] text-xs font-semibold text-[#00E5FF] hover:border-[#00E5FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Open Mass Motivation Engine
        </button>
      </div>

      {/* Bottom 2-Column Split: Friends' Live Study Progress + Upcoming Timetable Sessions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Friends' Live Study Progress */}
        <div className="lg:col-span-7 bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold font-display text-white">
                Friends&apos; Live Study Progress
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Real-time telemetry across all approved marathon members
              </p>
            </div>
            <button
              onClick={() => onNavigate('activity')}
              className="text-xs text-[#00E5FF] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Activity Wall</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[#1E293B]">
            {approvedMembers.map((friend, idx) => {
              const friendTodayReview = reviews.find(
                (r) => r.uid === friend.uid && r.date === todayStr
              );
              const qToday = friendTodayReview ? friendTodayReview.questionsCompleted : 0;
              const pct = Math.min(
                100,
                Math.round((qToday / Math.max(1, friend.dailyQuestionTarget)) * 100)
              );

              return (
                <div
                  key={friend.uid}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="relative w-11 h-11 rounded-xl bg-[#060913] border border-[#1E293B] overflow-hidden shrink-0 flex items-center justify-center font-bold text-sm text-[#00E5FF]">
                      {friend.avatarUrl ? (
                        <img
                          src={friend.avatarUrl}
                          alt={friend.username}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        friend.username.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-white">
                          {friend.username}
                        </span>
                        <span className="text-xs text-[#64748B]" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-xs font-mono text-[#F59E0B] tabular-nums">
                          Rank #{idx + 1}
                        </span>
                        {friend.isStudyingNow && (
                          <>
                            <span className="text-xs text-[#64748B]" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-xs font-medium text-[#10B981]">
                              Studying Live
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-xs text-[#94A3B8] mt-0.5 flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-[#00E5FF] shrink-0" />
                        <span className="truncate max-w-[260px]">
                          {friend.activeStudySubject || 'Preparing next session'}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="sm:text-right space-y-1.5 min-w-[170px]">
                    <div className="flex items-center sm:justify-end gap-2 text-xs text-[#94A3B8] font-mono tabular-nums">
                      <span>{friend.totalPoints} pts</span>
                      <span aria-hidden="true">·</span>
                      <span>{friend.questionsCompleted} Qs</span>
                      <span aria-hidden="true">·</span>
                      <span>{friend.currentStreak}d streak</span>
                    </div>
                    <div className="w-full h-1.5 bg-[#060913] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#00E5FF] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Upcoming Shared Timetable Sessions & Group Notice Board */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold font-display text-white">
                  Today&apos;s Shared Timetable
                </h2>
                <p className="text-xs text-[#94A3B8] font-mono">{todayStr}</p>
              </div>
              <button
                onClick={() => onNavigate('timetable')}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#060913] border border-[#1E293B] text-xs font-medium text-[#00E5FF] hover:border-[#00E5FF] transition-colors cursor-pointer"
              >
                Manage Schedule
              </button>
            </div>

            {todaySessions.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#060913] border border-[#1E293B] text-center space-y-3">
                <Calendar className="w-6 h-6 text-[#64748B] mx-auto" />
                <p className="text-xs text-[#94A3B8]">
                  No study sessions scheduled for today yet. Any approved friend can add a session
                  to the shared timetable.
                </p>
                <button
                  onClick={() => onNavigate('timetable')}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#00E5FF] text-[#060913] text-xs font-bold cursor-pointer"
                >
                  Create Today&apos;s Timetable
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {todaySessions.slice(0, 4).map((session) => (
                  <div
                    key={session.id}
                    className="p-4 rounded-xl bg-[#060913] border border-[#1E293B] flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                        <Clock className="w-3.5 h-3.5 text-[#00E5FF]" />
                        <span className="font-mono tabular-nums text-white">
                          {session.startTime} – {session.endTime}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{session.assignedToName}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-white">
                        {session.subject}: {session.topic}
                      </h3>
                      <p className="text-xs text-[#64748B]">
                        Edited by {session.lastEditedByName}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-mono shrink-0 ${
                        session.status === 'completed'
                          ? 'text-[#10B981]'
                          : session.status === 'missed'
                          ? 'text-[#EF4444]'
                          : 'text-[#F59E0B]'
                      }`}
                    >
                      {session.status.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Group Notice Board Preview */}
          {announcements.length > 0 && (
            <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono text-[#F59E0B]">
                <Megaphone className="w-4 h-4" />
                <span>SQUAD NOTICE BOARD</span>
              </div>
              {announcements.slice(0, 2).map((ann) => (
                <div
                  key={ann.id}
                  className="p-4 rounded-xl bg-[#060913] border border-[#1E293B] space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                    <span className="font-semibold text-white">{ann.title}</span>
                    <span className="font-mono text-[#00E5FF]">
                      {ann.priority.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">{ann.content}</p>
                  {ann.targetMetric && (
                    <p className="text-[11px] font-mono text-[#F59E0B] pt-1">
                      Goal: {ann.targetMetric}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
