import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  Settings,
  Zap,
  Target,
  Clock,
  Sparkles,
  CheckCircle2,
  Flame,
} from 'lucide-react';
import {
  COMMUNITY_ID,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { MarathonConfig, MemberProfile } from '../types';

interface AdminConfigurationProps {
  currentMember: MemberProfile;
  config: MarathonConfig;
}

export const AdminConfiguration: React.FC<AdminConfigurationProps> = ({
  currentMember,
  config,
}) => {
  const [cfgTitle, setCfgTitle] = useState(config.title);
  const [cfgStart, setCfgStart] = useState(config.startDate.slice(0, 10));
  const [cfgEnd, setCfgEnd] = useState(config.endDate.slice(0, 10));
  const [cfgDailyHours, setCfgDailyHours] = useState(config.dailyGoalHours || 6);
  const [cfgDailyQuestions, setCfgDailyQuestions] = useState(
    config.dailyGoalQuestions || 50
  );
  const [cfgPointMultiplier, setCfgPointMultiplier] = useState(
    config.pointMultiplier || 1
  );
  const [cfgGroupTarget, setCfgGroupTarget] = useState(
    config.groupQuestionTarget || 5000
  );

  const [ptsReview, setPtsReview] = useState(config.pointsDailyReview || 10);
  const [ptsSession, setPtsSession] = useState(config.pointsStudySession || 15);
  const [ptsDailyTarget, setPtsDailyTarget] = useState(
    config.pointsDailyTarget || 25
  );
  const [ptsWeeklyTarget, setPtsWeeklyTarget] = useState(
    config.pointsWeeklyTarget || 50
  );
  const [ptsStreak7, setPtsStreak7] = useState(config.pointsStreak7 || 30);

  const [saving, setSaving] = useState(false);
  const [configSavedMsg, setConfigSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setCfgTitle(config.title);
    setCfgStart(config.startDate.slice(0, 10));
    setCfgEnd(config.endDate.slice(0, 10));
    setCfgDailyHours(config.dailyGoalHours || 6);
    setCfgDailyQuestions(config.dailyGoalQuestions || 50);
    setCfgPointMultiplier(config.pointMultiplier || 1);
    setCfgGroupTarget(config.groupQuestionTarget || 5000);
    setPtsReview(config.pointsDailyReview || 10);
    setPtsSession(config.pointsStudySession || 15);
    setPtsDailyTarget(config.pointsDailyTarget || 25);
    setPtsWeeklyTarget(config.pointsWeeklyTarget || 50);
    setPtsStreak7(config.pointsStreak7 || 30);
  }, [config]);

  const effectivePts = (base: number) =>
    Math.max(1, Math.round(base * (Number(cfgPointMultiplier) || 1)));

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setConfigSavedMsg(null);

    try {
      const safeMultiplier = Math.max(
        0.5,
        Math.min(10, Number(Number(cfgPointMultiplier || 1).toFixed(2)))
      );
      const safeDailyQuestions = Math.max(
        1,
        Math.min(5000, Math.round(Number(cfgDailyQuestions) || 50))
      );

      await setDoc(doc(db, 'config', 'marathon'), {
        communityId: COMMUNITY_ID,
        title: cfgTitle.trim().slice(0, 120) || 'MA² MARATHON — 3RD MARCH 2027',
        startDate: `${cfgStart}T00:00:00`,
        endDate: `${cfgEnd}T23:59:59`,
        dailyGoalHours: Math.max(1, Math.min(24, Number(cfgDailyHours) || 6)),
        dailyGoalQuestions: safeDailyQuestions,
        pointMultiplier: safeMultiplier,
        groupQuestionTarget: Math.max(
          10,
          Math.min(1000000, Math.round(Number(cfgGroupTarget) || 5000))
        ),
        pointsDailyReview: Math.max(
          1,
          Math.min(1000, Math.round(Number(ptsReview) || 10))
        ),
        pointsStudySession: Math.max(
          1,
          Math.min(1000, Math.round(Number(ptsSession) || 15))
        ),
        pointsDailyTarget: Math.max(
          1,
          Math.min(1000, Math.round(Number(ptsDailyTarget) || 25))
        ),
        pointsWeeklyTarget: Math.max(
          1,
          Math.min(5000, Math.round(Number(ptsWeeklyTarget) || 50))
        ),
        pointsStreak7: Math.max(
          1,
          Math.min(5000, Math.round(Number(ptsStreak7) || 30))
        ),
        timezone: config.timezone || 'Asia/Kolkata',
        updatedBy: currentMember.uid,
        updatedAt: serverTimestamp(),
      });

      setConfigSavedMsg(
        `Synced to /config/marathon (${safeMultiplier}x Global Multiplier · ${safeDailyQuestions} Qs/day · ${cfgDailyHours}h/day)`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'config/marathon');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSaveConfig}
      className="bg-[#0D1326] border border-[#F5C451]/35 rounded-2xl sm:rounded-3xl p-5 sm:p-7 space-y-6 shadow-2xl"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-[#F5C451] font-bold">
            <Settings className="w-4 h-4" />
            <span>GLOBAL FIRESTORE CONFIGURATION (/config/marathon)</span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold font-display text-white">
            Marathon Point Multipliers & Daily Goal Requirements
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Configure global scoring multipliers, required daily study hours, minimum daily
            question requirements, and marathon timeline.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <span className="px-3 py-1.5 rounded-xl bg-[#F5C451]/15 border border-[#F5C451]/40 font-mono text-xs font-bold text-[#F5C451] flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" />
            <span>{cfgPointMultiplier}x MULTIPLIER ACTIVE</span>
          </span>
        </div>
      </div>

      {configSavedMsg && (
        <div className="p-3.5 rounded-xl bg-[#10B981]/15 border border-[#10B981]/40 text-xs text-[#10B981] font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{configSavedMsg}</span>
        </div>
      )}

      {/* Section 1: Global Point Multiplier Engine & Daily Goal Requirements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Global Point Multiplier Selector */}
        <div className="lg:col-span-5 p-4 sm:p-5 rounded-2xl bg-[#05080F] border border-[#F5C451]/30 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-mono text-[#F5C451] font-bold">
              <Zap className="w-4 h-4" />
              <span>GLOBAL POINT MULTIPLIER</span>
            </div>
            <span className="font-mono text-sm font-extrabold text-white">
              {cfgPointMultiplier}x
            </span>
          </div>

          <p className="text-xs text-[#94A3B8] leading-relaxed">
            Boost all marathon point rewards during exam sprints, revision weekends, or special
            challenge weeks.
          </p>

          <div className="grid grid-cols-5 gap-1.5">
            {[1, 1.25, 1.5, 2, 3].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setCfgPointMultiplier(preset)}
                className={`min-h-[38px] rounded-xl font-mono text-xs font-bold border transition-all cursor-pointer ${
                  Number(cfgPointMultiplier) === preset
                    ? 'bg-gradient-to-r from-[#F5C451] to-[#EAB308] text-[#05080F] border-[#F5C451] shadow-md'
                    : 'bg-[#0D1326] border-white/10 text-[#CBD5E1] hover:text-white'
                }`}
              >
                {preset}x
              </button>
            ))}
          </div>

          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">
              Custom Multiplier (0.5x – 10.0x)
            </label>
            <input
              type="number"
              step="0.25"
              min={0.5}
              max={10}
              value={cfgPointMultiplier}
              onChange={(e) => setCfgPointMultiplier(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-xl bg-[#0D1326] border border-white/15 font-mono text-xs text-[#F5C451]"
            />
          </div>
        </div>

        {/* Daily Goal Requirements & Marathon Targets */}
        <div className="lg:col-span-7 p-4 sm:p-5 rounded-2xl bg-[#05080F] border border-white/15 space-y-4">
          <div className="flex items-center gap-2 text-xs font-mono text-[#10B981] font-bold">
            <Target className="w-4 h-4" />
            <span>DAILY GOAL REQUIREMENTS & MARATHON WINDOW</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-[#CBD5E1] mb-1">
                Daily Goal Hours (hrs/day)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min={1}
                  max={24}
                  step="0.5"
                  value={cfgDailyHours}
                  onChange={(e) => setCfgDailyHours(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#0D1326] border border-white/15 font-mono text-xs text-[#10B981]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-[#CBD5E1] mb-1">
                Daily Question Requirement
              </label>
              <input
                type="number"
                min={1}
                max={5000}
                value={cfgDailyQuestions}
                onChange={(e) => setCfgDailyQuestions(Number(e.target.value))}
                className="w-full px-3.5 py-2 rounded-xl bg-[#0D1326] border border-white/15 font-mono text-xs text-[#F5C451]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#CBD5E1] mb-1">
                Squad Marathon Target (Qs)
              </label>
              <input
                type="number"
                min={10}
                max={1000000}
                value={cfgGroupTarget}
                onChange={(e) => setCfgGroupTarget(Number(e.target.value))}
                className="w-full px-3.5 py-2 rounded-xl bg-[#0D1326] border border-white/15 font-mono text-xs text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/10">
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">
                Marathon Title
              </label>
              <input
                type="text"
                value={cfgTitle}
                onChange={(e) => setCfgTitle(e.target.value)}
                maxLength={120}
                className="w-full px-3.5 py-2 rounded-xl bg-[#0D1326] border border-white/15 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={cfgStart}
                onChange={(e) => setCfgStart(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#0D1326] border border-white/15 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">
                Target End Date
              </label>
              <input
                type="date"
                value={cfgEnd}
                onChange={(e) => setCfgEnd(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#0D1326] border border-white/15 font-mono text-xs text-[#F5C451]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Base Points & Live Effective Multiplied Output */}
      <div className="space-y-3 pt-2 border-t border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-mono text-[#00E5FF] font-bold">
            <Flame className="w-4 h-4" />
            <span>BASE SCORING MATRIX & EFFECTIVE MULTIPLIED REWARDS</span>
          </div>
          <span className="text-[11px] text-[#94A3B8] font-mono">
            Effective = Base × {cfgPointMultiplier}x
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="p-3 rounded-xl bg-[#05080F] border border-white/10 space-y-1.5">
            <label className="block text-[11px] text-[#CBD5E1]">
              Daily Review Pts
            </label>
            <input
              type="number"
              min={1}
              max={1000}
              value={ptsReview}
              onChange={(e) => setPtsReview(Number(e.target.value))}
              className="w-full px-3 py-1.5 rounded-lg bg-[#0D1326] border border-white/15 font-mono text-xs text-white"
            />
            <div className="text-[11px] font-mono text-[#10B981]">
              Effective: +{effectivePts(ptsReview)} pts
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#05080F] border border-white/10 space-y-1.5">
            <label className="block text-[11px] text-[#CBD5E1]">
              Study Session Pts
            </label>
            <input
              type="number"
              min={1}
              max={1000}
              value={ptsSession}
              onChange={(e) => setPtsSession(Number(e.target.value))}
              className="w-full px-3 py-1.5 rounded-lg bg-[#0D1326] border border-white/15 font-mono text-xs text-white"
            />
            <div className="text-[11px] font-mono text-[#10B981]">
              Effective: +{effectivePts(ptsSession)} pts
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#05080F] border border-white/10 space-y-1.5">
            <label className="block text-[11px] text-[#CBD5E1]">
              Daily Target Pts
            </label>
            <input
              type="number"
              min={1}
              max={1000}
              value={ptsDailyTarget}
              onChange={(e) => setPtsDailyTarget(Number(e.target.value))}
              className="w-full px-3 py-1.5 rounded-lg bg-[#0D1326] border border-white/15 font-mono text-xs text-white"
            />
            <div className="text-[11px] font-mono text-[#10B981]">
              Effective: +{effectivePts(ptsDailyTarget)} pts
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#05080F] border border-white/10 space-y-1.5">
            <label className="block text-[11px] text-[#CBD5E1]">
              Weekly Target Pts
            </label>
            <input
              type="number"
              min={1}
              max={5000}
              value={ptsWeeklyTarget}
              onChange={(e) => setPtsWeeklyTarget(Number(e.target.value))}
              className="w-full px-3 py-1.5 rounded-lg bg-[#0D1326] border border-white/15 font-mono text-xs text-white"
            />
            <div className="text-[11px] font-mono text-[#10B981]">
              Effective: +{effectivePts(ptsWeeklyTarget)} pts
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#05080F] border border-white/10 space-y-1.5 col-span-2 sm:col-span-1">
            <label className="block text-[11px] text-[#CBD5E1]">
              7-Day Streak Pts
            </label>
            <input
              type="number"
              min={1}
              max={5000}
              value={ptsStreak7}
              onChange={(e) => setPtsStreak7(Number(e.target.value))}
              className="w-full px-3 py-1.5 rounded-lg bg-[#0D1326] border border-white/15 font-mono text-xs text-[#F5C451]"
            />
            <div className="text-[11px] font-mono text-[#F5C451] font-bold">
              Effective: +{effectivePts(ptsStreak7)} pts
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
          <Clock className="w-3.5 h-3.5 text-[#F5C451]" />
          <span>
            Changes synchronize instantaneously across all squad members via Firestore.
          </span>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#F5C451] to-[#EAB308] text-[#05080F] font-bold text-xs hover:opacity-95 transition-opacity flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-lg shadow-[#F5C451]/15"
        >
          <Sparkles className="w-4 h-4" />
          <span>
            {saving
              ? 'Syncing Configuration...'
              : 'Save Multipliers & Daily Goal Requirements'}
          </span>
        </button>
      </div>
    </form>
  );
};
