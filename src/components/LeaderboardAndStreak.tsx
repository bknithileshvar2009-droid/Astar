import React, { useState } from 'react';
import {
  Trophy,
  Flame,
  Medal,
  Award,
  Calendar,
  TrendingUp,
  History,
  CheckCircle2,
} from 'lucide-react';
import {
  DailyReview,
  MarathonConfig,
  MemberProfile,
  PointTransaction,
  TimetableSession,
} from '../types';
import {
  GENERATED_ASSETS,
  getLastNDates,
  getTodayDateString,
} from '../constants/quotes';

interface LeaderboardAndStreakProps {
  currentMember: MemberProfile;
  members: MemberProfile[];
  config: MarathonConfig;
  reviews: DailyReview[];
  transactions: PointTransaction[];
  sessions: TimetableSession[];
}

interface FireIntensityMeta {
  level: 0 | 1 | 2 | 3 | 4;
  tierLabel: string;
  shortLabel: string;
  intensityPct: number;
  badgeClass: string;
  flameClass: string;
  cardGlowClass: string;
  nextMilestoneDays: number;
}

function getFireIntensity(streak: number): FireIntensityMeta {
  if (streak >= 14) {
    return {
      level: 4,
      tierLabel: 'SUPERNOVA INFERNO (14+ DAYS)',
      shortLabel: 'SUPERNOVA',
      intensityPct: 100,
      badgeClass:
        'border-[#F5C451] bg-gradient-to-r from-[#F5C451]/30 via-[#F97316]/25 to-[#EF4444]/25 text-[#F5C451] shadow-[0_0_24px_rgba(245,196,81,0.6)]',
      flameClass:
        'text-[#F5C451] drop-shadow-[0_0_12px_rgba(245,196,81,0.95)] animate-pulse',
      cardGlowClass:
        'border-[#F5C451]/80 shadow-[0_0_30px_rgba(245,196,81,0.32)] bg-gradient-to-r from-[#1D1508] via-[#0F1526] to-[#05080F]',
      nextMilestoneDays: 0,
    };
  }
  if (streak >= 7) {
    return {
      level: 3,
      tierLabel: 'BLAZING WILDFIRE (7+ DAYS)',
      shortLabel: 'BLAZING 7D+',
      intensityPct: 82,
      badgeClass:
        'border-[#F97316] bg-gradient-to-r from-[#F97316]/30 to-[#F5C451]/20 text-[#F5C451] shadow-[0_0_20px_rgba(249,115,22,0.55)]',
      flameClass:
        'text-[#F97316] drop-shadow-[0_0_10px_rgba(249,115,22,0.9)] animate-pulse',
      cardGlowClass:
        'border-[#F97316]/70 shadow-[0_0_24px_rgba(249,115,22,0.26)] bg-gradient-to-r from-[#1A1109] via-[#0D1324] to-[#05080F]',
      nextMilestoneDays: 14 - streak,
    };
  }
  if (streak >= 3) {
    return {
      level: 2,
      tierLabel: 'RISING FLAME (3–6 DAYS)',
      shortLabel: 'RISING FLAME',
      intensityPct: 55,
      badgeClass:
        'border-[#F59E0B]/60 bg-[#F59E0B]/15 text-[#F59E0B] shadow-[0_0_12px_rgba(245,158,11,0.3)]',
      flameClass: 'text-[#F59E0B] drop-shadow-[0_0_6px_rgba(245,158,11,0.65)]',
      cardGlowClass:
        'border-[#F59E0B]/40 shadow-[0_0_14px_rgba(245,158,11,0.14)] bg-[#05080F]',
      nextMilestoneDays: 7 - streak,
    };
  }
  if (streak >= 1) {
    return {
      level: 1,
      tierLabel: 'EMBER SPARK (1–2 DAYS)',
      shortLabel: 'EMBER SPARK',
      intensityPct: 30,
      badgeClass: 'border-[#00E5FF]/40 bg-[#00E5FF]/10 text-[#00E5FF]',
      flameClass: 'text-[#00E5FF]',
      cardGlowClass: 'border-[#1E293B] bg-[#05080F]',
      nextMilestoneDays: 3 - streak,
    };
  }
  return {
    level: 0,
    tierLabel: 'DORMANT EMBER (0 DAYS)',
    shortLabel: 'DORMANT',
    intensityPct: 8,
    badgeClass: 'border-white/10 bg-[#05080F] text-[#64748B]',
    flameClass: 'text-[#64748B]',
    cardGlowClass: 'border-[#1E293B] bg-[#05080F]',
    nextMilestoneDays: 1,
  };
}

export const LeaderboardAndStreak: React.FC<LeaderboardAndStreakProps> = ({
  currentMember,
  members,
  config,
  reviews,
  transactions,
  sessions,
}) => {
  const [boardScope, setBoardScope] = useState<'overall' | 'weekly' | 'daily'>('overall');

  const todayStr = getTodayDateString(config.timezone);
  const last7Dates = getLastNDates(7, config.timezone);
  const last14Dates = getLastNDates(14, config.timezone);

  const approvedMembers = members.filter((m) => m.status === 'approved');
  const myFireIntensity = getFireIntensity(currentMember.currentStreak);

  // Compute scoped points and questions for each member
  const rankedRows = approvedMembers
    .map((member) => {
      const memberReviews = reviews.filter((r) => r.uid === member.uid);
      const todayReview = memberReviews.find((r) => r.date === todayStr);
      const weeklyReviews = memberReviews.filter((r) => last7Dates.includes(r.date));

      const dailyPoints = transactions
        .filter((tx) => tx.uid === member.uid && tx.date === todayStr)
        .reduce((acc, tx) => acc + tx.points, 0);

      const weeklyPoints = transactions
        .filter((tx) => tx.uid === member.uid && last7Dates.includes(tx.date))
        .reduce((acc, tx) => acc + tx.points, 0);

      const dailyQuestions = todayReview ? todayReview.questionsCompleted : 0;
      const weeklyQuestions = weeklyReviews.reduce(
        (acc, r) => acc + r.questionsCompleted,
        0
      );

      const displayPoints =
        boardScope === 'daily'
          ? dailyPoints
          : boardScope === 'weekly'
          ? weeklyPoints
          : member.totalPoints;

      const displayQuestions =
        boardScope === 'daily'
          ? dailyQuestions
          : boardScope === 'weekly'
          ? weeklyQuestions
          : member.questionsCompleted;

      return {
        member,
        displayPoints,
        displayQuestions,
        weeklyQuestions,
        weeklyPoints,
        dailyPoints,
        weeklyConsistencyCount: weeklyReviews.length,
      };
    })
    .sort(
      (a, b) =>
        b.displayPoints - a.displayPoints || b.displayQuestions - a.displayQuestions
    );

  // Study session streak count for current member
  const myCompletedSessions = sessions.filter(
    (s) =>
      s.status === 'completed' &&
      (s.assignedTo === 'all' || s.assignedTo === currentMember.uid)
  ).length;

  // Achievement Collection definitions (Feature 11.E & 8)
  const achievementsList = [
    {
      id: 'ach-100q',
      title: 'First 100 Questions',
      description: 'Complete your first 100 marathon study questions.',
      unlocked: currentMember.questionsCompleted >= 100,
    },
    {
      id: 'ach-champion',
      title: 'Consistency Champion',
      description: 'Maintain a 7-day continuous study review streak.',
      unlocked: currentMember.longestStreak >= 7,
    },
    {
      id: 'ach-master',
      title: 'Question Master',
      description: 'Solve 500+ total questions across the marathon.',
      unlocked: currentMember.questionsCompleted >= 500,
    },
    {
      id: 'ach-comeback',
      title: 'Comeback King',
      description: 'Exceed your daily question target by 25% in a single day.',
      unlocked: reviews.some(
        (r) =>
          r.uid === currentMember.uid &&
          r.questionsCompleted >= Math.round(currentMember.dailyQuestionTarget * 1.25)
      ),
    },
    {
      id: 'ach-weekly',
      title: 'Weekly Winner',
      description: 'Hold Rank #1 or surpass your weekly question target.',
      unlocked:
        rankedRows[0]?.member.uid === currentMember.uid ||
        currentMember.questionsCompleted >= currentMember.weeklyQuestionTarget,
    },
    {
      id: 'ach-finisher',
      title: 'Marathon Finisher',
      description: 'Contribute 1,000+ questions toward the squad marathon goal.',
      unlocked: currentMember.questionsCompleted >= 1000,
    },
  ];

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header & Leaderboard Scope Selector */}
      <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-[#F5C451] font-bold">
            COMPETITIVE SQUAD STANDINGS & CONSISTENCY ENGINE
          </p>
          <h1 className="text-xl sm:text-2xl font-bold font-display text-white mt-0.5">
            Live Leaderboard & Streak System
          </h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Friendly competition that pushes every friend in the squad to stay disciplined.
          </p>
        </div>

        <div className="grid grid-cols-3 sm:flex items-center gap-1 p-1 bg-[#05080F] border border-white/15 rounded-xl w-full md:w-auto">
          <button
            onClick={() => setBoardScope('daily')}
            className={`px-2.5 sm:px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              boardScope === 'daily'
                ? 'bg-gradient-to-r from-[#F5C451] to-[#EAB308] text-[#05080F] font-bold'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Daily
          </button>
          <button
            onClick={() => setBoardScope('weekly')}
            className={`px-2.5 sm:px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              boardScope === 'weekly'
                ? 'bg-gradient-to-r from-[#F5C451] to-[#EAB308] text-[#05080F] font-bold'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Weekly
          </button>
          <button
            onClick={() => setBoardScope('overall')}
            className={`px-2.5 sm:px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              boardScope === 'overall'
                ? 'bg-gradient-to-r from-[#F5C451] to-[#EAB308] text-[#05080F] font-bold'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Overall
          </button>
        </div>
      </div>

      {/* Top 3 Championship Podium Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {rankedRows.slice(0, 3).map((item, idx) => {
          const rank = idx + 1;
          const fireMeta = getFireIntensity(item.member.currentStreak);
          const borderStyle =
            rank === 1
              ? 'border-[#F59E0B] bg-gradient-to-b from-[#F59E0B]/10 to-[#0D1326]'
              : rank === 2
              ? 'border-[#94A3B8] bg-gradient-to-b from-[#94A3B8]/10 to-[#0D1326]'
              : 'border-[#D97706]/60 bg-gradient-to-b from-[#D97706]/10 to-[#0D1326]';

          const rankColor =
            rank === 1
              ? 'text-[#F59E0B]'
              : rank === 2
              ? 'text-[#E2E8F0]'
              : 'text-[#D97706]';

          return (
            <div
              key={item.member.uid}
              className={`rounded-2xl border p-6 flex flex-col justify-between space-y-5 ${borderStyle}`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-xs font-mono font-bold ${rankColor}`}>
                  RANK #0{rank} · {rank === 1 ? 'CHAMPION LEAD' : rank === 2 ? 'SILVER TIER' : 'BRONZE TIER'}
                </span>
                <Medal className={`w-5 h-5 ${rankColor}`} />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-14 h-14 rounded-2xl bg-[#060913] border border-[#1E293B] overflow-hidden shrink-0 flex items-center justify-center font-bold text-base text-[#00E5FF]">
                    {item.member.avatarUrl ? (
                      <img
                        src={item.member.avatarUrl}
                        alt={item.member.username}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    ) : (
                      item.member.username.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold font-display text-white truncate">
                      {item.member.username}
                    </h3>
                    <p className="text-xs text-[#94A3B8]">
                      {item.weeklyConsistencyCount}/7 days this week
                    </p>
                  </div>
                </div>

                {/* Fire-Intensity Indicator Badge */}
                <div
                  data-fire-intensity={fireMeta.level}
                  className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-mono font-bold flex items-center gap-1.5 shrink-0 ${fireMeta.badgeClass}`}
                >
                  <Flame className={`w-3.5 h-3.5 ${fireMeta.flameClass}`} />
                  <span>{item.member.currentStreak}d</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#1E293B]/80 text-center font-mono tabular-nums">
                <div>
                  <div className="text-lg font-bold text-white">
                    {item.displayPoints.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">Points</div>
                </div>
                <div>
                  <div className="text-lg font-bold text-[#00E5FF]">
                    {item.displayQuestions.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">Questions</div>
                </div>
                <div>
                  <div className="text-lg font-bold text-[#F5C451] flex items-center justify-center gap-1">
                    <Flame className={`w-4 h-4 ${fireMeta.flameClass}`} />
                    <span>{item.member.currentStreak}d</span>
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">{fireMeta.shortLabel}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Full Competitive Standings Table */}
      <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-[#1E293B] flex items-center justify-between">
          <h2 className="text-base font-bold font-display text-white">
            Complete Squad Standings ({boardScope.toUpperCase()})
          </h2>
          <span className="text-xs text-[#94A3B8] font-mono">
            LIVE REAL-TIME RANKING
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E293B] text-[11px] font-mono text-[#94A3B8]">
                <th className="py-3.5 px-5">RANK</th>
                <th className="py-3.5 px-5">MEMBER</th>
                <th className="py-3.5 px-5 text-right">POINTS</th>
                <th className="py-3.5 px-5 text-right">QUESTIONS</th>
                <th className="py-3.5 px-5 text-right">FIRE-INTENSITY STREAK</th>
                <th className="py-3.5 px-5 text-right">WEEKLY PERFORMANCE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B] text-sm">
              {rankedRows.map((row, idx) => {
                const rank = idx + 1;
                const isMe = row.member.uid === currentMember.uid;
                const rowFire = getFireIntensity(row.member.currentStreak);
                return (
                  <tr
                    key={row.member.uid}
                    className={`transition-colors ${
                      isMe ? 'bg-[#00E5FF]/5' : 'hover:bg-[#1E293B]/30'
                    }`}
                  >
                    <td className="py-4 px-5 font-mono font-bold tabular-nums">
                      <span
                        className={
                          rank === 1
                            ? 'text-[#F59E0B]'
                            : rank === 2
                            ? 'text-[#E2E8F0]'
                            : rank === 3
                            ? 'text-[#D97706]'
                            : 'text-[#94A3B8]'
                        }
                      >
                        #0{rank}
                      </span>
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-[#060913] border border-[#1E293B] overflow-hidden flex items-center justify-center font-bold text-xs text-[#00E5FF] shrink-0">
                          {row.member.avatarUrl ? (
                            <img
                              src={row.member.avatarUrl}
                              alt={row.member.username}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          ) : (
                            row.member.username.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div>
                          <div className="font-semibold text-white">
                            {row.member.username}{' '}
                            {isMe && (
                              <span className="text-xs font-mono text-[#00E5FF]">(You)</span>
                            )}
                          </div>
                          <div className="text-xs text-[#64748B]">
                            {row.member.studyHoursTotal}h total study time
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-5 text-right font-mono font-bold tabular-nums text-white">
                      {row.displayPoints.toLocaleString()} pts
                    </td>
                    <td className="py-4 px-5 text-right font-mono tabular-nums text-[#00E5FF]">
                      {row.displayQuestions.toLocaleString()} Qs
                    </td>
                    <td className="py-4 px-5 text-right font-mono tabular-nums">
                      <div className="inline-flex items-center justify-end gap-2">
                        <span
                          className={`px-2.5 py-1 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 ${rowFire.badgeClass}`}
                        >
                          <Flame className={`w-3.5 h-3.5 ${rowFire.flameClass}`} />
                          <span>{row.member.currentStreak}d</span>
                          <span className="text-[10px] opacity-90">
                            · {rowFire.shortLabel}
                          </span>
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-5 text-right font-mono tabular-nums text-[#94A3B8]">
                      +{row.weeklyPoints} pts · {row.weeklyQuestions} Qs ({row.weeklyConsistencyCount}/7d)
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Streak System & 14-Day Consistency Calendar + Achievement Collection */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Streak System & Fire-Intensity Calendar */}
        <div className="lg:col-span-6 bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold font-display text-white">
                Consistency Streak & Fire-Intensity Engine
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Streaks of 7+ days ignite Blazing Wildfire glow and unlock +{config.pointsStreak7}{' '}
                bonus points
              </p>
            </div>
            <div
              className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${myFireIntensity.badgeClass}`}
            >
              <Flame className={`w-6 h-6 ${myFireIntensity.flameClass}`} />
            </div>
          </div>

          {/* Personal Fire-Intensity Visual Indicator Reactor */}
          <div
            data-testid="fire-intensity-indicator"
            className={`p-4 rounded-2xl border transition-all space-y-3 ${myFireIntensity.cardGlowClass}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className={`w-5 h-5 ${myFireIntensity.flameClass}`} />
                <span className="text-xs font-mono font-bold text-[#F5C451]">
                  FIRE-INTENSITY: {myFireIntensity.tierLabel}
                </span>
              </div>
              <span className="text-xs font-mono text-white font-bold">
                Level {myFireIntensity.level} / 4 ({myFireIntensity.intensityPct}%)
              </span>
            </div>

            {/* 4-Stage Fire Intensity Meter */}
            <div className="grid grid-cols-4 gap-2">
              {[
                { stage: 1, label: '1d+ Spark' },
                { stage: 2, label: '3d+ Flame' },
                { stage: 3, label: '7d+ Blazing' },
                { stage: 4, label: '14d+ Inferno' },
              ].map((s) => {
                const active = myFireIntensity.level >= s.stage;
                return (
                  <div key={s.stage} className="space-y-1">
                    <div
                      className={`h-2 rounded-full transition-all ${
                        active
                          ? s.stage >= 3
                            ? 'bg-gradient-to-r from-[#F97316] to-[#F5C451] shadow-[0_0_12px_rgba(245,196,81,0.75)]'
                            : 'bg-[#F59E0B]'
                          : 'bg-white/10'
                      }`}
                    />
                    <div
                      className={`text-[10px] font-mono text-center ${
                        active ? 'text-[#F5C451] font-bold' : 'text-[#64748B]'
                      }`}
                    >
                      {s.label}
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-[11px] text-[#CBD5E1]">
              {myFireIntensity.nextMilestoneDays > 0
                ? `${myFireIntensity.nextMilestoneDays} more consecutive ${
                    myFireIntensity.nextMilestoneDays === 1 ? 'day' : 'days'
                  } to ignite the next Fire-Intensity tier!`
                : 'Maximum Supernova Inferno intensity unlocked! Keep your unstoppable streak alive.'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3.5 rounded-xl bg-[#060913] border border-[#1E293B]">
              <div className="text-xl font-bold font-mono tabular-nums text-[#F5C451]">
                {currentMember.currentStreak} Days
              </div>
              <div className="text-[11px] text-[#94A3B8] mt-0.5">Daily Review Streak</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#060913] border border-[#1E293B]">
              <div className="text-xl font-bold font-mono tabular-nums text-[#00E5FF]">
                {currentMember.longestStreak} Days
              </div>
              <div className="text-[11px] text-[#94A3B8] mt-0.5">Longest Streak</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#060913] border border-[#1E293B]">
              <div className="text-xl font-bold font-mono tabular-nums text-[#10B981]">
                {myCompletedSessions}
              </div>
              <div className="text-[11px] text-[#94A3B8] mt-0.5">Sessions Completed</div>
            </div>
          </div>

          {/* 14-Day Visual Heatmap Grid per Member with Fire-Intensity Aura */}
          <div className="space-y-4">
            {approvedMembers.map((member) => {
              const memberReviewDates = new Set(
                reviews.filter((r) => r.uid === member.uid).map((r) => r.date)
              );
              const memberFire = getFireIntensity(member.currentStreak);
              return (
                <div
                  key={member.uid}
                  className={`p-4 rounded-xl border space-y-3 transition-all ${memberFire.cardGlowClass}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">{member.username}</span>
                      <span
                        className={`px-2 py-0.5 rounded-lg border font-mono text-[10px] font-bold inline-flex items-center gap-1 ${memberFire.badgeClass}`}
                      >
                        <Flame className={`w-3 h-3 ${memberFire.flameClass}`} />
                        <span>{memberFire.shortLabel}</span>
                      </span>
                    </div>
                    <span className="font-mono text-[#F5C451] tabular-nums">
                      {member.currentStreak}d active · {member.longestStreak}d best
                    </span>
                  </div>
                  <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5">
                    {last14Dates.map((d) => {
                      const active = memberReviewDates.has(d);
                      const dayNum = d.slice(8, 10);
                      return (
                        <div
                          key={d}
                          title={`${d}: ${active ? 'Daily Review Completed' : 'No Review'}`}
                          className={`h-8 rounded-lg flex flex-col items-center justify-center text-[10px] font-mono border ${
                            active
                              ? member.currentStreak >= 7
                                ? 'bg-[#F5C451]/25 border-[#F5C451] text-[#F5C451] font-bold shadow-[0_0_10px_rgba(245,196,81,0.4)]'
                                : 'bg-[#10B981]/20 border-[#10B981] text-[#10B981] font-bold'
                              : 'bg-[#0D1326] border-[#1E293B] text-[#64748B]'
                          }`}
                        >
                          <span>{dayNum}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Achievement Collection & Points Transaction Ledger */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold font-display text-white">
                  Achievement Collection
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Unlocked automatically from verified marathon milestones
                </p>
              </div>
              <img
                src={GENERATED_ASSETS.badgeChampion}
                alt="Consistency Champion Badge"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-xl object-cover border border-[#00E5FF]/40"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {achievementsList.map((ach) => (
                <div
                  key={ach.id}
                  className={`p-4 rounded-xl border transition-colors ${
                    ach.unlocked
                      ? 'bg-[#F59E0B]/10 border-[#F59E0B]/40'
                      : 'bg-[#060913] border-[#1E293B] opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">{ach.title}</span>
                    {ach.unlocked ? (
                      <CheckCircle2 className="w-4 h-4 text-[#F59E0B]" />
                    ) : (
                      <Award className="w-4 h-4 text-[#64748B]" />
                    )}
                  </div>
                  <p className="text-[11px] text-[#94A3B8] mt-1 leading-relaxed">
                    {ach.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Points Transaction History Ledger */}
          <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#00E5FF]" />
                <h2 className="text-base font-bold font-display text-white">
                  Points Transaction Ledger
                </h2>
              </div>
              <span className="text-xs font-mono text-[#94A3B8]">
                VERIFIED AUDIT LOG
              </span>
            </div>

            {transactions.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">No point transactions recorded yet.</p>
            ) : (
              <div className="divide-y divide-[#1E293B] max-h-[280px] overflow-y-auto pr-1">
                {transactions.slice(0, 15).map((tx) => (
                  <div
                    key={tx.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white">
                        {tx.username}{' '}
                        <span className="text-[#64748B] font-normal">· {tx.date}</span>
                      </div>
                      <p className="text-[#94A3B8] mt-0.5">{tx.reason}</p>
                    </div>
                    <span
                      className={`font-mono font-bold tabular-nums shrink-0 ${
                        tx.points >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                      }`}
                    >
                      {tx.points >= 0 ? `+${tx.points}` : tx.points} pts
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
