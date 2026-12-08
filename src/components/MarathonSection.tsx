import React, { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Flag,
  Clock,
  Award,
  CheckCircle2,
  Sparkles,
  TrendingUp,
  Bell,
} from 'lucide-react';
import {
  DailyReview,
  MarathonConfig,
  MemberProfile,
  TimetableSession,
} from '../types';
import { GENERATED_ASSETS, getTodayDateString } from '../constants/quotes';

interface MarathonSectionProps {
  currentMember: MemberProfile;
  members: MemberProfile[];
  config: MarathonConfig;
  sessions: TimetableSession[];
  reviews: DailyReview[];
}

export const MarathonSection: React.FC<MarathonSectionProps> = ({
  currentMember,
  members,
  config,
  sessions,
  reviews,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [celebrated, setCelebrated] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const startMs = new Date(config.startDate).getTime() || Date.now() - 7 * 86400000;
  const endMs = new Date(config.endDate).getTime() || Date.now() + 30 * 86400000;
  const totalDurationMs = Math.max(1, endMs - startMs);
  const elapsedMs = Math.min(totalDurationMs, Math.max(0, nowMs - startMs));
  const remainingMs = Math.max(0, endMs - nowMs);
  const isCompleted = remainingMs === 0;

  const days = Math.floor(remainingMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((remainingMs / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((remainingMs / (1000 * 60)) % 60);
  const seconds = Math.floor((remainingMs / 1000) % 60);

  // Daily study countdown (hours/mins/secs remaining until end of today)
  const nowDate = new Date(nowMs);
  const endOfDay = new Date(nowDate);
  endOfDay.setHours(23, 59, 59, 999);
  const dailyRemMs = Math.max(0, endOfDay.getTime() - nowMs);
  const dailyHours = Math.floor(dailyRemMs / (1000 * 60 * 60));
  const dailyMins = Math.floor((dailyRemMs / (1000 * 60)) % 60);
  const dailySecs = Math.floor((dailyRemMs / 1000) % 60);

  const approvedMembers = members.filter((m) => m.status === 'approved');
  const groupQuestionsDone = approvedMembers.reduce(
    (sum, m) => sum + (m.questionsCompleted || 0),
    0
  );
  const groupHoursDone = approvedMembers.reduce(
    (sum, m) => sum + (m.studyHoursTotal || 0),
    0
  );
  const groupProgressPct = Math.min(
    100,
    Math.round((groupQuestionsDone / Math.max(1, config.groupQuestionTarget)) * 100)
  );
  const timeElapsedPct = Math.min(
    100,
    Math.round((elapsedMs / totalDurationMs) * 100)
  );

  // Today's group completion percentage
  const todayStr = getTodayDateString(config.timezone);
  const todaySessions = sessions.filter((s) => s.date === todayStr);
  const completedTodaySessions = todaySessions.filter((s) => s.status === 'completed');
  const todayReviews = reviews.filter((r) => r.date === todayStr);
  const dailyCompletionPct =
    todaySessions.length > 0
      ? Math.round((completedTodaySessions.length / todaySessions.length) * 100)
      : approvedMembers.length > 0
      ? Math.round((todayReviews.length / approvedMembers.length) * 100)
      : 0;

  const triggerCelebration = () => {
    setCelebrated(true);
    confetti({
      particleCount: 90,
      spread: 70,
      origin: { y: 0.6 },
    });
  };

  useEffect(() => {
    if ((isCompleted || groupProgressPct >= 100) && !celebrated) {
      triggerCelebration();
    }
  }, [isCompleted, groupProgressPct, celebrated]);

  const milestones = [
    {
      id: 'm-1',
      title: 'Squad Kickoff & First 500 Questions',
      target: 500,
      current: groupQuestionsDone,
      reward: 'Unlock Squad Momentum',
    },
    {
      id: 'm-2',
      title: 'Quarter Marathon Checkpoint (25% Target)',
      target: Math.round(config.groupQuestionTarget * 0.25),
      current: groupQuestionsDone,
      reward: '+25 Milestone Recognition',
    },
    {
      id: 'm-3',
      title: 'Halfway Championship Surge (50% Target)',
      target: Math.round(config.groupQuestionTarget * 0.5),
      current: groupQuestionsDone,
      reward: 'Half-Marathon Badge',
    },
    {
      id: 'm-4',
      title: 'Final Stretch Sprint (75% Target)',
      target: Math.round(config.groupQuestionTarget * 0.75),
      current: groupQuestionsDone,
      reward: 'Elite Finisher Tier',
    },
    {
      id: 'm-5',
      title: `Grand Marathon Goal (${config.groupQuestionTarget.toLocaleString()} Questions)`,
      target: config.groupQuestionTarget,
      current: groupQuestionsDone,
      reward: 'Marathon Finisher Crown',
    },
  ];

  const reachedMilestones = milestones.filter((m) => m.current >= m.target);

  return (
    <div className="space-y-8">
      {/* Header & Live Marathon Telemetry */}
      <div className="bg-[#0D1326] border border-[#1E293B] rounded-3xl p-6 md:p-10 space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-mono text-[#00E5FF]">
              <Flag className="w-4 h-4" />
              <span>
                {config.startDate.slice(0, 10)} TO {config.endDate.slice(0, 10)} ·{' '}
                {config.timezone}
              </span>
            </div>
            <h1 className="text-2xl md:text-4xl font-extrabold font-display text-white">
              {config.title}
            </h1>
          </div>

          <button
            onClick={triggerCelebration}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/40 text-[#F59E0B] text-xs font-bold hover:bg-[#F59E0B]/25 transition-colors flex items-center gap-2 self-start cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Celebrate Milestone</span>
          </button>
        </div>

        {/* Big Countdown Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-[#060913] border border-[#1E293B] rounded-2xl p-6 text-center">
            <div className="text-4xl md:text-6xl font-extrabold font-mono tabular-nums text-[#00E5FF]">
              {String(days).padStart(2, '0')}
            </div>
            <div className="text-xs font-mono text-[#94A3B8] mt-2">DAYS REMAINING</div>
          </div>
          <div className="bg-[#060913] border border-[#1E293B] rounded-2xl p-6 text-center">
            <div className="text-4xl md:text-6xl font-extrabold font-mono tabular-nums text-white">
              {String(hours).padStart(2, '0')}
            </div>
            <div className="text-xs font-mono text-[#94A3B8] mt-2">HOURS</div>
          </div>
          <div className="bg-[#060913] border border-[#1E293B] rounded-2xl p-6 text-center">
            <div className="text-4xl md:text-6xl font-extrabold font-mono tabular-nums text-white">
              {String(minutes).padStart(2, '0')}
            </div>
            <div className="text-xs font-mono text-[#94A3B8] mt-2">MINUTES</div>
          </div>
          <div className="bg-[#060913] border border-[#1E293B] rounded-2xl p-6 text-center">
            <div className="text-4xl md:text-6xl font-extrabold font-mono tabular-nums text-[#F59E0B]">
              {String(seconds).padStart(2, '0')}
            </div>
            <div className="text-xs font-mono text-[#94A3B8] mt-2">SECONDS</div>
          </div>
        </div>

        {/* Daily Study Countdown & Completion Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#060913] border border-[#1E293B] rounded-2xl p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-[#94A3B8]">Daily Study Window Left Today</p>
              <p className="text-xl font-bold font-mono tabular-nums text-white mt-1">
                {String(dailyHours).padStart(2, '0')}h : {String(dailyMins).padStart(2, '0')}m :{' '}
                {String(dailySecs).padStart(2, '0')}s
              </p>
            </div>
            <Clock className="w-6 h-6 text-[#00E5FF]" />
          </div>

          <div className="bg-[#060913] border border-[#1E293B] rounded-2xl p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-[#94A3B8]">Today&apos;s Squad Completion</p>
              <p className="text-xl font-bold font-mono tabular-nums text-[#10B981] mt-1">
                {dailyCompletionPct}% Completed
              </p>
            </div>
            <CheckCircle2 className="w-6 h-6 text-[#10B981]" />
          </div>

          <div className="bg-[#060913] border border-[#1E293B] rounded-2xl p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-[#94A3B8]">Total Squad Study Hours</p>
              <p className="text-xl font-bold font-mono tabular-nums text-[#F59E0B] mt-1">
                {groupHoursDone.toFixed(1)} Hours Logged
              </p>
            </div>
            <TrendingUp className="w-6 h-6 text-[#F59E0B]" />
          </div>
        </div>

        {/* Group vs Time Progress Bars */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#94A3B8]">
                Group Question Progress ({groupQuestionsDone.toLocaleString()} /{' '}
                {config.groupQuestionTarget.toLocaleString()})
              </span>
              <span className="font-mono tabular-nums text-[#00E5FF] font-bold">
                {groupProgressPct}%
              </span>
            </div>
            <div className="w-full h-3 bg-[#060913] rounded-full overflow-hidden border border-[#1E293B]">
              <div
                className="h-full bg-gradient-to-r from-[#2563EB] to-[#00E5FF] transition-all duration-500"
                style={{ width: `${groupProgressPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#94A3B8]">Marathon Time Elapsed</span>
              <span className="font-mono tabular-nums text-[#F59E0B] font-bold">
                {timeElapsedPct}%
              </span>
            </div>
            <div className="w-full h-3 bg-[#060913] rounded-full overflow-hidden border border-[#1E293B]">
              <div
                className="h-full bg-gradient-to-r from-[#F59E0B] to-[#10B981] transition-all duration-500"
                style={{ width: `${timeElapsedPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Milestone Notification Alert Banner */}
      {reachedMilestones.length > 0 && (
        <div className="bg-[#0D1326] border border-[#F59E0B]/40 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#F59E0B]/15 flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5 text-[#F59E0B]" />
            </div>
            <div>
              <p className="text-xs font-mono text-[#F59E0B]">
                MILESTONE ALERT · {reachedMilestones.length} OF {milestones.length} UNLOCKED
              </p>
              <p className="text-sm font-semibold text-white">
                Latest Reached: {reachedMilestones[reachedMilestones.length - 1].title}
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-[#10B981]">
            {reachedMilestones[reachedMilestones.length - 1].reward}
          </span>
        </div>
      )}

      {/* Individual Member Contributions + Marathon Milestones */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Individual & Group Contribution Breakdown */}
        <div className="lg:col-span-6 bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold font-display text-white">
              Individual vs Group Marathon Progress
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Each friend&apos;s share of the {config.groupQuestionTarget.toLocaleString()} question
              marathon target
            </p>
          </div>

          <div className="space-y-4">
            {approvedMembers.map((member) => {
              const memberShareTarget = Math.max(
                1,
                Math.round(config.groupQuestionTarget / Math.max(1, approvedMembers.length))
              );
              const memberPct = Math.min(
                100,
                Math.round((member.questionsCompleted / memberShareTarget) * 100)
              );

              return (
                <div
                  key={member.uid}
                  className="p-4 rounded-xl bg-[#060913] border border-[#1E293B] space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-semibold text-white">
                        {member.username}
                      </span>
                      {member.uid === currentMember.uid && (
                        <span className="text-xs font-mono text-[#00E5FF]">(You)</span>
                      )}
                    </div>
                    <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
                      {member.questionsCompleted.toLocaleString()} /{' '}
                      {memberShareTarget.toLocaleString()} Qs ({memberPct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#0D1326] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#00E5FF] transition-all duration-300"
                      style={{ width: `${memberPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Marathon Milestones & Finisher Crown Showcase */}
        <div className="lg:col-span-6 bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold font-display text-white">
                Marathon Milestones
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Automatic unlock checkpoints as the squad solves questions
              </p>
            </div>
            <img
              src={GENERATED_ASSETS.badgeFinisher}
              alt="Marathon Finisher Crown"
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl object-cover border border-[#F59E0B]/40"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>

          <div className="space-y-3">
            {milestones.map((m, index) => {
              const achieved = m.current >= m.target;
              const pct = Math.min(100, Math.round((m.current / Math.max(1, m.target)) * 100));
              return (
                <div
                  key={m.id}
                  className={`p-4 rounded-xl border transition-colors ${
                    achieved
                      ? 'bg-[#10B981]/10 border-[#10B981]/40'
                      : 'bg-[#060913] border-[#1E293B]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Award
                        className={`w-4 h-4 shrink-0 ${
                          achieved ? 'text-[#10B981]' : 'text-[#64748B]'
                        }`}
                      />
                      <span className="text-sm font-semibold text-white">
                        0{index + 1}. {m.title}
                      </span>
                    </div>
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        achieved ? 'text-[#10B981]' : 'text-[#94A3B8]'
                      }`}
                    >
                      {achieved ? 'UNLOCKED' : `${pct}%`}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-[#94A3B8]">
                    <span>Reward: {m.reward}</span>
                    <span className="font-mono tabular-nums">
                      {Math.min(m.current, m.target).toLocaleString()} /{' '}
                      {m.target.toLocaleString()} Qs
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
