import React, { useState } from 'react';
import {
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  ClipboardCheck,
  CheckCircle2,
  Clock,
  Target,
  Sparkles,
  AlertCircle,
  ShieldAlert,
  Lock,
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
} from '../types';
import {
  getLastNDates,
  getTodayDateString,
  getYesterdayDateString,
} from '../constants/quotes';

interface DailyReviewSystemProps {
  currentMember: MemberProfile;
  config: MarathonConfig;
  reviews: DailyReview[];
}

export const DailyReviewSystem: React.FC<DailyReviewSystemProps> = ({
  currentMember,
  config,
  reviews,
}) => {
  const todayStr = getTodayDateString(config.timezone);
  const yesterdayStr = getYesterdayDateString(config.timezone);
  const myTodayReviewId = `${currentMember.uid}_${todayStr}`;
  const existingTodayReview = reviews.find((r) => r.id === myTodayReviewId);

  const [questionsCompleted, setQuestionsCompleted] = useState(
    currentMember.dailyQuestionTarget || 50
  );
  const [subjectsInput, setSubjectsInput] = useState('Mathematics, Physics');
  const [studyHours, setStudyHours] = useState(config.dailyGoalHours || 6);
  const [completedTimetable, setCompletedTimetable] = useState(true);
  const [achievements, setAchievements] = useState('');
  const [tomorrowTarget, setTomorrowTarget] = useState('');
  const [productivityRating, setProductivityRating] = useState(8);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filterMemberUid, setFilterMemberUid] = useState<string>('all');

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (existingTodayReview) {
      setErrorMsg('You have already submitted your daily review for today.');
      return;
    }

    const qCount = Math.max(0, Math.min(5000, Math.round(Number(questionsCompleted) || 0)));
    const sHours = Math.max(0, Math.min(24, Number(studyHours) || 0));
    const subjectsList = subjectsInput
      .split(',')
      .map((s) => s.trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, 10);

    const cleanAchievements = achievements.trim().slice(0, 500);
    const cleanTomorrow = tomorrowTarget.trim().slice(0, 500);
    const rating = Math.max(1, Math.min(10, Math.round(Number(productivityRating) || 5)));

    // Anti-fake-number verification checks
    if (subjectsList.length === 0) {
      setErrorMsg('Please list at least one subject you studied today.');
      return;
    }
    if (qCount > 0 && sHours < 0.25) {
      setErrorMsg(
        'Integrity Verification: Logging completed questions requires at least 0.25 hours (15 minutes) of study time.'
      );
      return;
    }
    if (sHours > 0 && qCount / Math.max(0.25, sHours) > 250) {
      setErrorMsg(
        'Integrity Verification: Question-to-hour ratio is unrealistically high (>250 questions/hour). Please enter honest study numbers.'
      );
      return;
    }
    if (cleanAchievements.length < 5 || cleanTomorrow.length < 5) {
      setErrorMsg(
        'Please write specific details (at least 5 characters) for today’s achievements and tomorrow’s target.'
      );
      return;
    }

    setSubmitting(true);

    try {
      // Double check on server that today's review doesn't already exist
      const reviewRef = doc(db, 'daily_reviews', myTodayReviewId);
      const snap = await getDoc(reviewRef);
      if (snap.exists()) {
        setErrorMsg('Duplicate claim blocked: Today’s review has already been recorded.');
        setSubmitting(false);
        return;
      }

      // Compute accurate streak based on configured timezone
      let nextStreak = 1;
      if (currentMember.lastReviewDate === yesterdayStr) {
        nextStreak = currentMember.currentStreak + 1;
      } else if (currentMember.lastReviewDate === todayStr) {
        nextStreak = currentMember.currentStreak;
      }
      const nextLongestStreak = Math.max(currentMember.longestStreak, nextStreak);

      // Compute points based on owner-configured rules & global point multiplier
      const multiplier = Math.max(0.5, Math.min(10, Number(config.pointMultiplier) || 1));
      const multTag = multiplier !== 1 ? ` [${multiplier}x Multiplier]` : '';
      const requiredDailyQuestions =
        config.dailyGoalQuestions || currentMember.dailyQuestionTarget;

      const reviewPts = Math.max(1, Math.round(config.pointsDailyReview * multiplier));
      let totalEarnedToday = reviewPts;
      const breakdown: { reason: string; category: string; pts: number }[] = [
        {
          reason: `Completed Daily Study Review (${todayStr})${multTag}`,
          category: 'daily_review',
          pts: reviewPts,
        },
      ];

      // Reached daily question target (requires honest studyHours >= 0.5)
      if (qCount >= requiredDailyQuestions && sHours >= 0.5) {
        const targetPts = Math.max(1, Math.round(config.pointsDailyTarget * multiplier));
        totalEarnedToday += targetPts;
        breakdown.push({
          reason: `Reached Daily Question Requirement (${qCount}/${requiredDailyQuestions} Qs)${multTag}`,
          category: 'daily_target',
          pts: targetPts,
        });
      }

      // 7-day consistency streak bonus
      if (nextStreak > 0 && nextStreak % 7 === 0) {
        const streakPts = Math.max(1, Math.round(config.pointsStreak7 * multiplier));
        totalEarnedToday += streakPts;
        breakdown.push({
          reason: `Maintained a ${nextStreak}-Day Study Streak!${multTag}`,
          category: 'streak_bonus',
          pts: streakPts,
        });
      }

      // Weekly target bonus check (last 7 days questions including today)
      const last7Dates = getLastNDates(7, config.timezone);
      const pastWeekQuestions = reviews
        .filter((r) => r.uid === currentMember.uid && last7Dates.includes(r.date))
        .reduce((acc, r) => acc + r.questionsCompleted, 0);
      if (
        pastWeekQuestions < currentMember.weeklyQuestionTarget &&
        pastWeekQuestions + qCount >= currentMember.weeklyQuestionTarget
      ) {
        const weeklyPts = Math.max(1, Math.round(config.pointsWeeklyTarget * multiplier));
        totalEarnedToday += weeklyPts;
        breakdown.push({
          reason: `Completed Weekly Question Target (${currentMember.weeklyQuestionTarget} Qs)${multTag}`,
          category: 'weekly_target',
          pts: weeklyPts,
        });
      }

      const batch = writeBatch(db);

      // 1. Write permanent DailyReview document
      batch.set(reviewRef, {
        communityId: COMMUNITY_ID,
        uid: currentMember.uid,
        username: currentMember.username,
        avatarUrl: currentMember.avatarUrl,
        date: todayStr,
        questionsCompleted: qCount,
        subjectsStudied: subjectsList,
        studyHours: sHours,
        completedTimetable,
        achievements: cleanAchievements,
        tomorrowTarget: cleanTomorrow,
        productivityRating: rating,
        pointsAwarded: totalEarnedToday,
        flaggedByAdmin: false,
        createdAt: serverTimestamp(),
      });

      // 2. Write each PointTransaction record
      breakdown.forEach((item, idx) => {
        const txId = `tx_${currentMember.uid}_${todayStr}_${idx}`.replace(
          /[^a-zA-Z0-9_-]/g,
          '_'
        );
        batch.set(doc(db, 'point_transactions', txId), {
          communityId: COMMUNITY_ID,
          uid: currentMember.uid,
          username: currentMember.username,
          reason: item.reason.slice(0, 200),
          category: item.category,
          points: item.pts,
          date: todayStr,
          actorUid: currentMember.uid,
          createdAt: serverTimestamp(),
        });
      });

      // 3. Update member profile stats & streak
      batch.update(doc(db, 'members', currentMember.uid), {
        totalPoints: currentMember.totalPoints + totalEarnedToday,
        questionsCompleted: currentMember.questionsCompleted + qCount,
        studyHoursTotal: Number((currentMember.studyHoursTotal + sHours).toFixed(2)),
        currentStreak: nextStreak,
        longestStreak: nextLongestStreak,
        lastReviewDate: todayStr,
        updatedAt: serverTimestamp(),
      });

      // 4. Write Friends Activity Wall event
      const actId = `act_rev_${currentMember.uid}_${todayStr}`.replace(
        /[^a-zA-Z0-9_-]/g,
        '_'
      );
      batch.set(doc(db, 'activity_feed', actId), {
        communityId: COMMUNITY_ID,
        uid: currentMember.uid,
        username: currentMember.username,
        avatarUrl: currentMember.avatarUrl,
        type: 'review',
        message: `Submitted daily review: ${qCount} questions in ${sHours}h (${subjectsList.join(', ')}) · ${nextStreak}-day streak!`.slice(
          0,
          300
        ),
        pointsEarned: totalEarnedToday,
        fireCount: 1,
        clapCount: 0,
        trophyCount: 0,
        motivationCount: 0,
        lastReactedByUid: currentMember.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // 5. Write Notification if 7-day streak or daily target reached
      const notifId = `nt_rev_${currentMember.uid}_${todayStr}`.replace(
        /[^a-zA-Z0-9_-]/g,
        '_'
      );
      batch.set(doc(db, 'notifications', notifId), {
        communityId: COMMUNITY_ID,
        targetUid: 'all',
        type: nextStreak % 7 === 0 ? 'streak' : 'review',
        title:
          nextStreak % 7 === 0
            ? `${currentMember.username} Hit a ${nextStreak}-Day Streak!`
            : `${currentMember.username} Completed Daily Review`,
        body: `${currentMember.username} logged ${qCount} questions (${sHours}h) and earned +${totalEarnedToday} points.`,
        actorUid: currentMember.uid,
        actorName: currentMember.username,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `daily_reviews/${myTodayReviewId}`);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredReviews = reviews.filter((r) =>
    filterMemberUid === 'all' ? true : r.uid === filterMemberUid
  );

  // Unique authors for filter bar
  const reviewAuthors = Array.from(
    new Map(reviews.map((r) => [r.uid, r.username])).entries()
  );

  return (
    <div className="space-y-8">
      {/* Automatic End-of-Day Prompt Banner */}
      <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-[#00E5FF]">
            <ClipboardCheck className="w-4 h-4" />
            <span>DAILY ACCOUNTABILITY CHECK-IN · {todayStr}</span>
          </div>
          <h1 className="text-2xl font-bold font-display text-white">
            Daily Study Review System
          </h1>
          <p className="text-xs text-[#94A3B8]">
            Every evening, record your honest study metrics. Submitted reviews are permanent and
            cannot be edited by other members.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono">
          <span className="text-[#94A3B8]">
            Review: <strong className="text-[#00E5FF]">+{config.pointsDailyReview} pts</strong>
          </span>
          <span aria-hidden="true" className="text-[#64748B]">
            ·
          </span>
          <span className="text-[#94A3B8]">
            Daily Target: <strong className="text-[#10B981]">+{config.pointsDailyTarget} pts</strong>
          </span>
          <span aria-hidden="true" className="text-[#64748B]">
            ·
          </span>
          <span className="text-[#94A3B8]">
            7d Streak: <strong className="text-[#F59E0B]">+{config.pointsStreak7} pts</strong>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: 7-Question Daily Review Submission Form */}
        <div className="lg:col-span-5 bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-5">
          {existingTodayReview ? (
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#10B981]/15 border border-[#10B981]/40 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 text-[#10B981]" />
              </div>
              <h2 className="text-xl font-bold font-display text-white">
                Today&apos;s Daily Review Locked In!
              </h2>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                You completed <strong className="text-white">{existingTodayReview.questionsCompleted} questions</strong> across{' '}
                <strong className="text-white">{existingTodayReview.studyHours} hours</strong> and
                earned <strong className="text-[#00E5FF]">+{existingTodayReview.pointsAwarded} points</strong> today.
              </p>
              <div className="p-4 rounded-xl bg-[#060913] border border-[#1E293B] space-y-2 text-xs">
                <p className="text-[#94A3B8]">
                  <span className="text-white font-semibold">Subjects:</span>{' '}
                  {existingTodayReview.subjectsStudied.join(', ')}
                </p>
                <p className="text-[#94A3B8]">
                  <span className="text-white font-semibold">Achievement:</span>{' '}
                  {existingTodayReview.achievements}
                </p>
                <p className="text-[#94A3B8]">
                  <span className="text-white font-semibold">Tomorrow&apos;s Target:</span>{' '}
                  {existingTodayReview.tomorrowTarget}
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitReview} className="space-y-4">
              <div>
                <h2 className="text-lg font-bold font-display text-white">
                  Complete Today&apos;s 7-Point Review
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Honest self-evaluation builds unstoppable consistency.
                </p>
              </div>

              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#FCA5A5] flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Question 1 */}
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                  1. How many questions did you complete today?
                </label>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  required
                  value={questionsCompleted}
                  onChange={(e) => setQuestionsCompleted(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#060913] border border-[#1E293B] font-mono text-sm text-white focus:outline-none focus:border-[#00E5FF]"
                />
                <p className="text-[11px] text-[#64748B] mt-1">
                  Your daily target: {currentMember.dailyQuestionTarget} questions
                </p>
              </div>

              {/* Question 2 */}
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                  2. Which subjects did you study? (comma-separated)
                </label>
                <input
                  type="text"
                  required
                  maxLength={250}
                  value={subjectsInput}
                  onChange={(e) => setSubjectsInput(e.target.value)}
                  placeholder="e.g. Calculus, Organic Chemistry, Operating Systems"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#060913] border border-[#1E293B] text-xs text-white focus:outline-none focus:border-[#00E5FF]"
                />
              </div>

              {/* Question 3 */}
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                  3. How many hours did you study?
                </label>
                <input
                  type="number"
                  step="0.25"
                  min={0}
                  max={24}
                  required
                  value={studyHours}
                  onChange={(e) => setStudyHours(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#060913] border border-[#1E293B] font-mono text-sm text-white focus:outline-none focus:border-[#00E5FF]"
                />
              </div>

              {/* Question 4 */}
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  4. Did you complete today&apos;s timetable?
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setCompletedTimetable(true)}
                    className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      completedTimetable
                        ? 'bg-[#10B981]/20 border-[#10B981] text-[#10B981]'
                        : 'bg-[#060913] border-[#1E293B] text-[#94A3B8]'
                    }`}
                  >
                    Yes, Completed
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompletedTimetable(false)}
                    className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      !completedTimetable
                        ? 'bg-[#F59E0B]/20 border-[#F59E0B] text-[#F59E0B]'
                        : 'bg-[#060913] border-[#1E293B] text-[#94A3B8]'
                    }`}
                  >
                    Partially / Missed
                  </button>
                </div>
              </div>

              {/* Question 5 */}
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                  5. What did you achieve today?
                </label>
                <textarea
                  rows={2}
                  required
                  maxLength={500}
                  value={achievements}
                  onChange={(e) => setAchievements(e.target.value)}
                  placeholder="e.g. Solved 45 PYQs on Dynamic Programming and revised mock errors."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#060913] border border-[#1E293B] text-xs text-white focus:outline-none focus:border-[#00E5FF]"
                />
              </div>

              {/* Question 6 */}
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                  6. What is your target for tomorrow?
                </label>
                <textarea
                  rows={2}
                  required
                  maxLength={500}
                  value={tomorrowTarget}
                  onChange={(e) => setTomorrowTarget(e.target.value)}
                  placeholder="e.g. Complete 60 questions in Graph Theory + 2 Pomodoro revision blocks."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#060913] border border-[#1E293B] text-xs text-white focus:outline-none focus:border-[#00E5FF]"
                />
              </div>

              {/* Question 7 */}
              <div>
                <div className="flex items-center justify-between text-xs font-medium text-[#CBD5E1] mb-1">
                  <span>7. Daily Productivity Rating (1 to 10)</span>
                  <span className="font-mono text-[#00E5FF] font-bold">
                    {productivityRating} / 10
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={productivityRating}
                  onChange={(e) => setProductivityRating(Number(e.target.value))}
                  className="w-full accent-[#00E5FF]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#00E5FF] text-[#060913] font-bold text-sm hover:bg-[#00E5FF]/90 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {submitting ? 'Verifying & Recording...' : 'Submit Permanent Daily Review'}
                </span>
              </button>
            </form>
          )}
        </div>

        {/* Right Column: Common Friends' Submitted Reviews Feed */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold font-display text-white">
                Squad Daily Review Ledger
              </h2>
              <p className="text-xs text-[#94A3B8] flex items-center gap-1.5 mt-0.5">
                <Lock className="w-3.5 h-3.5 text-[#00E5FF]" />
                <span>Read-only peer reviews · Protected against cross-member edits</span>
              </p>
            </div>

            {reviewAuthors.length > 1 && (
              <select
                value={filterMemberUid}
                onChange={(e) => setFilterMemberUid(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#060913] border border-[#1E293B] text-xs text-white"
              >
                <option value="all">All Squad Members ({reviews.length})</option>
                {reviewAuthors.map(([uid, name]) => (
                  <option key={uid} value={uid}>
                    {name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {filteredReviews.length === 0 ? (
            <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-10 text-center space-y-2">
              <ClipboardCheck className="w-8 h-8 text-[#64748B] mx-auto" />
              <h3 className="text-base font-bold text-white">No Daily Reviews Logged Yet</h3>
              <p className="text-xs text-[#94A3B8]">
                Be the first in the squad to submit today&apos;s daily study review!
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredReviews.map((rev) => (
                <div
                  key={rev.id}
                  className={`bg-[#0D1326] border rounded-2xl p-5 space-y-4 ${
                    rev.flaggedByAdmin ? 'border-[#EF4444]/50' : 'border-[#1E293B]'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#060913] border border-[#1E293B] overflow-hidden flex items-center justify-center font-bold text-xs text-[#00E5FF] shrink-0">
                        {rev.avatarUrl ? (
                          <img
                            src={rev.avatarUrl}
                            alt={rev.username}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        ) : (
                          rev.username.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">{rev.username}</span>
                          <span className="text-xs text-[#64748B]" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-xs font-mono text-[#00E5FF]">{rev.date}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8] mt-0.5">
                          <span>Subjects: {rev.subjectsStudied.join(', ')}</span>
                          <span aria-hidden="true">·</span>
                          <span>Rating: {rev.productivityRating}/10</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                      <span className="text-[#10B981] font-bold">
                        +{rev.pointsAwarded} pts
                      </span>
                      <span className="text-[#64748B]" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={
                          rev.completedTimetable ? 'text-[#00E5FF]' : 'text-[#F59E0B]'
                        }
                      >
                        {rev.completedTimetable
                          ? 'Timetable Completed'
                          : 'Timetable Partial'}
                      </span>
                    </div>
                  </div>

                  {/* Metrics Row */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-[#060913] border border-[#1E293B] rounded-xl p-3 text-xs">
                    <div className="flex items-center gap-2">
                      <Target className="w-4 h-4 text-[#00E5FF]" />
                      <div>
                        <div className="text-[#94A3B8]">Questions Solved</div>
                        <div className="font-mono font-bold text-white tabular-nums">
                          {rev.questionsCompleted} Qs
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#F59E0B]" />
                      <div>
                        <div className="text-[#94A3B8]">Study Duration</div>
                        <div className="font-mono font-bold text-white tabular-nums">
                          {rev.studyHours} Hours
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 col-span-2 sm:col-span-1">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                      <div>
                        <div className="text-[#94A3B8]">Status</div>
                        <div className="font-mono font-bold text-white">
                          {rev.flaggedByAdmin ? 'Under Owner Review' : 'Verified Entry'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Achievements & Tomorrow's Target */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-[#060913]/60 border border-[#1E293B]">
                      <div className="text-[#94A3B8] font-medium mb-1">
                        Today&apos;s Achievements
                      </div>
                      <p className="text-[#F1F5F9] leading-relaxed">{rev.achievements}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-[#060913]/60 border border-[#1E293B]">
                      <div className="text-[#94A3B8] font-medium mb-1">
                        Tomorrow&apos;s Target
                      </div>
                      <p className="text-[#F1F5F9] leading-relaxed">{rev.tomorrowTarget}</p>
                    </div>
                  </div>

                  {rev.flaggedByAdmin && (
                    <div className="flex items-center gap-2 text-xs text-[#EF4444]">
                      <ShieldAlert className="w-4 h-4" />
                      <span>Flagged by Owner for verification</span>
                    </div>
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
