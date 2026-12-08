import React, { useState } from 'react';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  BarChart3,
  Target,
  Plus,
  CheckCircle2,
  Trash2,
  Award,
  TrendingUp,
} from 'lucide-react';
import {
  COMMUNITY_ID,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  DailyReview,
  MarathonConfig,
  MemberProfile,
  PersonalGoal,
} from '../types';
import { getLastNDates, getTodayDateString } from '../constants/quotes';

interface AnalyticsAndGoalsProps {
  currentMember: MemberProfile;
  members: MemberProfile[];
  config: MarathonConfig;
  reviews: DailyReview[];
  personalGoals: PersonalGoal[];
}

export const AnalyticsAndGoals: React.FC<AnalyticsAndGoalsProps> = ({
  currentMember,
  members,
  config,
  reviews,
  personalGoals,
}) => {
  const [chartRange, setChartRange] = useState<'7d' | '14d' | '30d'>('7d');
  const [dailyTargetInput, setDailyTargetInput] = useState(
    currentMember.dailyQuestionTarget
  );
  const [weeklyTargetInput, setWeeklyTargetInput] = useState(
    currentMember.weeklyQuestionTarget
  );
  const [savingTargets, setSavingTargets] = useState(false);

  // New custom academic milestone form
  const [goalTitle, setGoalTitle] = useState('');
  const [goalCategory, setGoalCategory] = useState<'daily' | 'weekly' | 'milestone'>(
    'milestone'
  );
  const [goalTargetValue, setGoalTargetValue] = useState(100);
  const [goalUnit, setGoalUnit] = useState('Questions');
  const [goalDueDate, setGoalDueDate] = useState(getTodayDateString(config.timezone));
  const [claimingId, setClaimingId] = useState<string | null>(null);

  const myReviews = reviews.filter((r) => r.uid === currentMember.uid);
  const daysCount = chartRange === '7d' ? 7 : chartRange === '14d' ? 14 : 30;
  const dateLabels = getLastNDates(daysCount, config.timezone);

  const chartSeries = dateLabels.map((dateStr) => {
    const rev = myReviews.find((r) => r.date === dateStr);
    return {
      date: dateStr,
      shortDate: dateStr.slice(5),
      questions: rev ? rev.questionsCompleted : 0,
      hours: rev ? rev.studyHours : 0,
      rating: rev ? rev.productivityRating : 0,
    };
  });

  const maxQuestionsInChart = Math.max(
    currentMember.dailyQuestionTarget,
    ...chartSeries.map((c) => c.questions),
    10
  );

  // Subject-wise performance aggregation
  const subjectCounts = new Map<string, { sessions: number; questionsApprox: number }>();
  myReviews.forEach((rev) => {
    const count = Math.max(1, rev.subjectsStudied.length);
    const share = Math.round(rev.questionsCompleted / count);
    rev.subjectsStudied.forEach((subj) => {
      const prev = subjectCounts.get(subj) || { sessions: 0, questionsApprox: 0 };
      subjectCounts.set(subj, {
        sessions: prev.sessions + 1,
        questionsApprox: prev.questionsApprox + share,
      });
    });
  });
  const subjectPerformance = Array.from(subjectCounts.entries()).sort(
    (a, b) => b[1].questionsApprox - a[1].questionsApprox
  );

  const handleSaveTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTargets(true);
    try {
      const safeDaily = Math.max(1, Math.min(5000, Math.round(Number(dailyTargetInput) || 50)));
      const safeWeekly = Math.max(
        safeDaily,
        Math.min(35000, Math.round(Number(weeklyTargetInput) || safeDaily * 7))
      );
      await updateDoc(doc(db, 'members', currentMember.uid), {
        dailyQuestionTarget: safeDaily,
        weeklyQuestionTarget: safeWeekly,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `members/${currentMember.uid}`);
    } finally {
      setSavingTargets(false);
    }
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = goalTitle.trim().slice(0, 140);
    const cleanUnit = (goalUnit.trim() || 'Questions').slice(0, 32);
    if (cleanTitle.length < 2) return;

    try {
      const gId = `goal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await setDoc(doc(db, 'personal_goals', gId), {
        uid: currentMember.uid,
        title: cleanTitle,
        category: goalCategory,
        targetValue: Math.max(1, Math.min(1000000, Number(goalTargetValue) || 100)),
        currentValue: 0,
        unit: cleanUnit,
        dueDate: goalDueDate.slice(0, 20),
        completed: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setGoalTitle('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'personal_goals');
    }
  };

  const handleIncrementGoal = async (goal: PersonalGoal, delta: number) => {
    const nextVal = Math.min(goal.targetValue, Math.max(0, goal.currentValue + delta));
    const isDone = nextVal >= goal.targetValue;
    try {
      await updateDoc(doc(db, 'personal_goals', goal.id), {
        currentValue: nextVal,
        completed: isDone,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `personal_goals/${goal.id}`);
    }
  };

  const handleDeleteGoal = async (goalId: string) => {
    try {
      await deleteDoc(doc(db, 'personal_goals', goalId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `personal_goals/${goalId}`);
    }
  };

  // Feature 11.C: Study Challenges
  const last7Dates = getLastNDates(7, config.timezone);
  const weeklyQuestions = myReviews
    .filter((r) => last7Dates.includes(r.date))
    .reduce((acc, r) => acc + r.questionsCompleted, 0);
  const groupQuestions = members
    .filter((m) => m.status === 'approved')
    .reduce((acc, m) => acc + m.questionsCompleted, 0);

  const studyChallenges = [
    {
      id: 'chal_100q',
      title: '100 Questions Challenge',
      description: 'Complete 100 verified study questions.',
      current: currentMember.questionsCompleted,
      target: 100,
      points: 25,
    },
    {
      id: 'chal_7d_streak',
      title: '7-Day Consistency Challenge',
      description: 'Reach a 7-day continuous study review streak.',
      current: currentMember.longestStreak,
      target: 7,
      points: 30,
    },
    {
      id: 'chal_weekly_subj',
      title: 'Weekly Subject Challenge',
      description: `Solve ${currentMember.weeklyQuestionTarget} questions across your core subjects this week.`,
      current: weeklyQuestions,
      target: currentMember.weeklyQuestionTarget,
      points: 50,
    },
    {
      id: 'chal_group_marathon',
      title: 'Group Marathon Challenge',
      description: `Help the squad reach ${config.groupQuestionTarget.toLocaleString()} combined questions.`,
      current: groupQuestions,
      target: config.groupQuestionTarget,
      points: 100,
    },
  ];

  const handleClaimChallenge = async (challenge: {
    id: string;
    title: string;
    points: number;
  }) => {
    setClaimingId(challenge.id);
    try {
      const txId = `tx_${challenge.id}_${currentMember.uid}`.replace(
        /[^a-zA-Z0-9_-]/g,
        '_'
      );
      const existingSnap = await getDoc(doc(db, 'point_transactions', txId));
      if (existingSnap.exists()) {
        setClaimingId(null);
        return;
      }

      const todayStr = getTodayDateString(config.timezone);
      const batch = writeBatch(db);
      batch.set(doc(db, 'point_transactions', txId), {
        communityId: COMMUNITY_ID,
        uid: currentMember.uid,
        username: currentMember.username,
        reason: `Completed Challenge: ${challenge.title}`,
        category: 'challenge',
        points: challenge.points,
        date: todayStr,
        actorUid: currentMember.uid,
        createdAt: serverTimestamp(),
      });

      batch.update(doc(db, 'members', currentMember.uid), {
        totalPoints: currentMember.totalPoints + challenge.points,
        updatedAt: serverTimestamp(),
      });

      const actId = `act_${challenge.id}_${currentMember.uid}`.replace(
        /[^a-zA-Z0-9_-]/g,
        '_'
      );
      batch.set(doc(db, 'activity_feed', actId), {
        communityId: COMMUNITY_ID,
        uid: currentMember.uid,
        username: currentMember.username,
        avatarUrl: currentMember.avatarUrl,
        type: 'challenge',
        message: `Conquered the "${challenge.title}" and earned +${challenge.points} bonus points!`,
        pointsEarned: challenge.points,
        fireCount: 1,
        clapCount: 1,
        trophyCount: 1,
        motivationCount: 0,
        lastReactedByUid: currentMember.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'point_transactions');
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Section A: Personal Study Analytics */}
      <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-[#00E5FF]">
              PERSONAL TELEMETRY & SUBJECT BREAKDOWN
            </p>
            <h1 className="text-2xl font-bold font-display text-white mt-0.5">
              Personal Study Analytics & Goals
            </h1>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#060913] border border-[#1E293B] rounded-xl self-start">
            {(['7d', '14d', '30d'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setChartRange(r)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  chartRange === r
                    ? 'bg-[#00E5FF] text-[#060913]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {r === '7d' ? 'Daily (7D)' : r === '14d' ? 'Weekly (14D)' : 'Monthly (30D)'}
              </button>
            ))}
          </div>
        </div>

        {/* Questions & Study Hours Bar Chart */}
        <div className="bg-[#060913] border border-[#1E293B] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span className="font-semibold text-white">
              Questions Solved & Productivity Trend ({chartRange.toUpperCase()})
            </span>
            <span className="font-mono">
              Target Line: {currentMember.dailyQuestionTarget} Qs/day
            </span>
          </div>

          <div className="h-44 flex items-end gap-1.5 pt-4 overflow-x-auto">
            {chartSeries.map((pt) => {
              const heightPct = Math.max(
                6,
                Math.min(100, Math.round((pt.questions / maxQuestionsInChart) * 100))
              );
              const metTarget = pt.questions >= currentMember.dailyQuestionTarget;
              return (
                <div
                  key={pt.date}
                  className="flex-1 min-w-[24px] flex flex-col items-center gap-1.5 group"
                >
                  <div className="text-[10px] font-mono tabular-nums text-[#94A3B8]">
                    {pt.questions > 0 ? pt.questions : ''}
                  </div>
                  <div className="w-full h-28 bg-[#0D1326] rounded-t-lg flex items-end overflow-hidden">
                    <div
                      className={`w-full rounded-t-lg transition-all duration-300 ${
                        metTarget
                          ? 'bg-gradient-to-t from-[#059669] to-[#10B981]'
                          : pt.questions > 0
                          ? 'bg-gradient-to-t from-[#2563EB] to-[#00E5FF]'
                          : 'bg-[#1E293B]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                      title={`${pt.date}: ${pt.questions} Qs · ${pt.hours}h · Rating ${pt.rating}/10`}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-[#64748B]">{pt.shortDate}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Subject-wise Performance & Productivity Summary */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-2xl bg-[#060913] border border-[#1E293B] space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono text-[#00E5FF]">
              <BarChart3 className="w-4 h-4" />
              <span>SUBJECT-WISE PERFORMANCE</span>
            </div>
            {subjectPerformance.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                Submit daily reviews to populate your subject-wise question distribution.
              </p>
            ) : (
              <div className="space-y-2.5">
                {subjectPerformance.slice(0, 6).map(([subj, stat]) => (
                  <div key={subj} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-white font-medium">{subj}</span>
                      <span className="font-mono text-[#94A3B8] tabular-nums">
                        ~{stat.questionsApprox} Qs ({stat.sessions} days)
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#0D1326] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#00E5FF]"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (stat.questionsApprox /
                                Math.max(1, currentMember.questionsCompleted)) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Configure Personal Daily & Weekly Targets */}
          <form
            onSubmit={handleSaveTargets}
            className="p-5 rounded-2xl bg-[#060913] border border-[#1E293B] space-y-4"
          >
            <div className="flex items-center gap-2 text-xs font-mono text-[#F59E0B]">
              <Target className="w-4 h-4" />
              <span>PERSONAL TARGET CALIBRATION</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">
                  Daily Question Target
                </label>
                <input
                  type="number"
                  min={5}
                  max={5000}
                  value={dailyTargetInput}
                  onChange={(e) => setDailyTargetInput(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#0D1326] border border-[#1E293B] font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">
                  Weekly Question Target
                </label>
                <input
                  type="number"
                  min={20}
                  max={35000}
                  value={weeklyTargetInput}
                  onChange={(e) => setWeeklyTargetInput(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#0D1326] border border-[#1E293B] font-mono text-sm text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingTargets}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#00E5FF] text-[#060913] font-bold text-xs hover:bg-[#00E5FF]/90 transition-colors cursor-pointer"
            >
              {savingTargets ? 'Updating...' : 'Update Personal Targets'}
            </button>
          </form>
        </div>
      </div>

      {/* Section B & C: Custom Academic Milestones + Study Challenges */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Custom Academic Milestones */}
        <div className="lg:col-span-6 bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold font-display text-white">
              Custom Academic Milestones
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Track chapter completion, mock tests, and custom study goals
            </p>
          </div>

          <form onSubmit={handleCreateGoal} className="space-y-3 bg-[#060913] p-4 rounded-xl border border-[#1E293B]">
            <input
              type="text"
              required
              maxLength={140}
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="Milestone title (e.g. Finish 5 Full-Length Mock Papers)"
              className="w-full px-3.5 py-2 rounded-lg bg-[#0D1326] border border-[#1E293B] text-xs text-white"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={goalCategory}
                onChange={(e) =>
                  setGoalCategory(e.target.value as 'daily' | 'weekly' | 'milestone')
                }
                className="px-2.5 py-2 rounded-lg bg-[#0D1326] border border-[#1E293B] text-xs text-white"
              >
                <option value="milestone">Milestone</option>
                <option value="weekly">Weekly Goal</option>
                <option value="daily">Daily Goal</option>
              </select>
              <input
                type="number"
                min={1}
                max={100000}
                value={goalTargetValue}
                onChange={(e) => setGoalTargetValue(Number(e.target.value))}
                placeholder="Target"
                className="px-2.5 py-2 rounded-lg bg-[#0D1326] border border-[#1E293B] font-mono text-xs text-white"
              />
              <input
                type="text"
                maxLength={32}
                value={goalUnit}
                onChange={(e) => setGoalUnit(e.target.value)}
                placeholder="Unit (Mocks/Qs)"
                className="px-2.5 py-2 rounded-lg bg-[#0D1326] border border-[#1E293B] text-xs text-white"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <input
                type="date"
                value={goalDueDate}
                onChange={(e) => setGoalDueDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-[#0D1326] border border-[#1E293B] font-mono text-xs text-white"
              />
              <button
                type="submit"
                className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#00E5FF] text-[#060913] font-bold text-xs flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Milestone</span>
              </button>
            </div>
          </form>

          {personalGoals.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">
              No custom academic milestones created yet. Add one above!
            </p>
          ) : (
            <div className="space-y-3">
              {personalGoals.map((g) => {
                const pct = Math.min(
                  100,
                  Math.round((g.currentValue / Math.max(1, g.targetValue)) * 100)
                );
                return (
                  <div
                    key={g.id}
                    className="p-4 rounded-xl bg-[#060913] border border-[#1E293B] space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-semibold text-white">{g.title}</span>
                        <p className="text-[11px] text-[#94A3B8] font-mono">
                          {g.category.toUpperCase()} · Due {g.dueDate}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleIncrementGoal(g, 10)}
                          className="px-2.5 py-1 rounded-lg bg-[#1E293B] hover:bg-[#334155] text-xs font-mono text-[#00E5FF] cursor-pointer"
                        >
                          +10
                        </button>
                        <button
                          onClick={() => handleIncrementGoal(g, 1)}
                          className="px-2.5 py-1 rounded-lg bg-[#1E293B] hover:bg-[#334155] text-xs font-mono text-[#10B981] cursor-pointer"
                        >
                          +1
                        </button>
                        <button
                          onClick={() => handleDeleteGoal(g.id)}
                          className="p-1.5 rounded-lg text-[#64748B] hover:text-[#EF4444] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[#94A3B8]">
                      <span>
                        {g.currentValue} / {g.targetValue} {g.unit}
                      </span>
                      <span className={g.completed ? 'text-[#10B981]' : 'text-[#00E5FF]'}>
                        {pct}%
                      </span>
                    </div>

                    <div className="w-full h-1.5 bg-[#0D1326] rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          g.completed ? 'bg-[#10B981]' : 'bg-[#00E5FF]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Section C: Study Challenges */}
        <div className="lg:col-span-6 bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold font-display text-white">
              Competitive Study Challenges
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Complete marathon challenges to claim verified bonus points
            </p>
          </div>

          <div className="space-y-3.5">
            {studyChallenges.map((ch) => {
              const pct = Math.min(
                100,
                Math.round((ch.current / Math.max(1, ch.target)) * 100)
              );
              const unlocked = ch.current >= ch.target;

              return (
                <div
                  key={ch.id}
                  className="p-4 rounded-xl bg-[#060913] border border-[#1E293B] space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Award
                          className={`w-4 h-4 ${
                            unlocked ? 'text-[#F59E0B]' : 'text-[#00E5FF]'
                          }`}
                        />
                        <h3 className="text-sm font-bold text-white">{ch.title}</h3>
                      </div>
                      <p className="text-xs text-[#94A3B8] mt-1">{ch.description}</p>
                    </div>
                    <span className="text-xs font-mono font-bold text-[#F59E0B] shrink-0">
                      +{ch.points} pts
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[#94A3B8]">
                      <span>
                        {Math.min(ch.current, ch.target).toLocaleString()} /{' '}
                        {ch.target.toLocaleString()}
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div className="w-full h-2 bg-[#0D1326] rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          unlocked ? 'bg-[#10B981]' : 'bg-[#00E5FF]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {unlocked && (
                    <button
                      onClick={() => handleClaimChallenge(ch)}
                      disabled={claimingId === ch.id}
                      className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#10B981] text-[#060913] font-bold text-xs hover:bg-[#10B981]/90 transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {claimingId === ch.id
                          ? 'Verifying Claim...'
                          : `Claim +${ch.points} Challenge Bonus`}
                      </span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
