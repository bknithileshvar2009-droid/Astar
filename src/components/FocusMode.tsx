import React, { useEffect, useState } from 'react';
import {
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Play,
  Pause,
  RotateCcw,
  Coffee,
  Brain,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import {
  COMMUNITY_ID,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { MemberProfile } from '../types';

interface FocusModeProps {
  currentMember: MemberProfile;
}

export const FocusMode: React.FC<FocusModeProps> = ({ currentMember }) => {
  const [presetMinutes, setPresetMinutes] = useState<25 | 50 | 90>(25);
  const [mode, setMode] = useState<'focus' | 'break'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [focusTopic, setFocusTopic] = useState(
    currentMember.activeStudySubject || 'Deep Problem Solving'
  );
  const [loggingSession, setLoggingSession] = useState(false);
  const [sessionBanner, setSessionBanner] = useState<string | null>(null);

  const totalSeconds =
    mode === 'focus'
      ? presetMinutes * 60
      : presetMinutes === 25
      ? 5 * 60
      : 10 * 60;

  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isRunning]);

  const selectPreset = (mins: 25 | 50 | 90, nextMode: 'focus' | 'break' = 'focus') => {
    setIsRunning(false);
    setPresetMinutes(mins);
    setMode(nextMode);
    if (nextMode === 'focus') {
      setSecondsLeft(mins * 60);
    } else {
      setSecondsLeft(mins === 25 ? 5 * 60 : 10 * 60);
    }
  };

  const handleCompleteFocusBlock = async () => {
    setLoggingSession(true);
    setSessionBanner(null);
    try {
      const nextCount = (currentMember.focusSessionsCompleted || 0) + 1;
      const cleanTopic = (focusTopic.trim() || 'Pomodoro Focus Sprint').slice(0, 80);

      await updateDoc(doc(db, 'members', currentMember.uid), {
        focusSessionsCompleted: nextCount,
        activeStudySubject: cleanTopic,
        isStudyingNow: true,
        updatedAt: serverTimestamp(),
      });

      const actId = `act_foc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await setDoc(doc(db, 'activity_feed', actId), {
        communityId: COMMUNITY_ID,
        uid: currentMember.uid,
        username: currentMember.username,
        avatarUrl: currentMember.avatarUrl,
        type: 'focus',
        message: `Completed a ${presetMinutes}-minute Pomodoro Focus Session on "${cleanTopic}"! (Total: ${nextCount} sessions)`,
        pointsEarned: 0,
        fireCount: 1,
        clapCount: 0,
        trophyCount: 0,
        motivationCount: 0,
        lastReactedByUid: currentMember.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setSessionBanner(
        `Focus session #${nextCount} logged! Take a 5–10 minute hydration & eye break before your next sprint.`
      );
      selectPreset(presetMinutes, 'break');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `members/${currentMember.uid}`);
    } finally {
      setLoggingSession(false);
    }
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const progressPct = Math.round(
    ((totalSeconds - secondsLeft) / Math.max(1, totalSeconds)) * 100
  );

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-[#0D1326] border border-[#1E293B] rounded-3xl p-6 md:p-10 text-center space-y-8">
        <div className="space-y-2">
          <p className="text-xs font-mono text-[#00E5FF]">
            DISTRACTION-FREE POMODORO CHAMBER
          </p>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-white">
            Elite Focus Mode
          </h1>
          <p className="text-xs text-[#94A3B8]">
            Completed Focus Sessions:{' '}
            <strong className="text-[#00E5FF] font-mono tabular-nums">
              {currentMember.focusSessionsCompleted}
            </strong>
          </p>
        </div>

        {/* Preset Selector */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            onClick={() => selectPreset(25, 'focus')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              presetMinutes === 25 && mode === 'focus'
                ? 'bg-[#00E5FF] text-[#060913] border-[#00E5FF]'
                : 'bg-[#060913] border-[#1E293B] text-[#94A3B8] hover:text-white'
            }`}
          >
            25m Pomodoro / 5m Break
          </button>
          <button
            onClick={() => selectPreset(50, 'focus')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              presetMinutes === 50 && mode === 'focus'
                ? 'bg-[#00E5FF] text-[#060913] border-[#00E5FF]'
                : 'bg-[#060913] border-[#1E293B] text-[#94A3B8] hover:text-white'
            }`}
          >
            50m Deep Work / 10m Break
          </button>
          <button
            onClick={() => selectPreset(90, 'focus')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              presetMinutes === 90 && mode === 'focus'
                ? 'bg-[#00E5FF] text-[#060913] border-[#00E5FF]'
                : 'bg-[#060913] border-[#1E293B] text-[#94A3B8] hover:text-white'
            }`}
          >
            90m Exam Block
          </button>
          <button
            onClick={() => selectPreset(presetMinutes, 'break')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors flex items-center gap-1.5 cursor-pointer ${
              mode === 'break'
                ? 'bg-[#10B981] text-[#060913] border-[#10B981]'
                : 'bg-[#060913] border-[#1E293B] text-[#94A3B8] hover:text-white'
            }`}
          >
            <Coffee className="w-3.5 h-3.5" />
            <span>Break Timer</span>
          </button>
        </div>

        {/* Big Monospace Timer Display */}
        <div className="py-6 space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-[#F59E0B]">
            {mode === 'focus' ? (
              <>
                <Brain className="w-4 h-4" />
                <span>ACTIVE FOCUS BLOCK ({progressPct}%)</span>
              </>
            ) : (
              <>
                <Coffee className="w-4 h-4 text-[#10B981]" />
                <span className="text-[#10B981]">RECHARGE BREAK REMINDER</span>
              </>
            )}
          </div>

          <div className="text-6xl md:text-8xl font-extrabold font-mono tabular-nums text-white tracking-tight">
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </div>

          <div className="max-w-md mx-auto w-full h-2 bg-[#060913] rounded-full overflow-hidden border border-[#1E293B]">
            <div
              className="h-full bg-gradient-to-r from-[#2563EB] to-[#00E5FF] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Active Focus Topic */}
        <div className="max-w-md mx-auto text-left">
          <label className="block text-xs text-[#94A3B8] mb-1">
            Focus Session Subject / Target
          </label>
          <input
            type="text"
            maxLength={80}
            value={focusTopic}
            onChange={(e) => setFocusTopic(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-[#060913] border border-[#1E293B] text-xs text-white text-center focus:outline-none focus:border-[#00E5FF]"
          />
        </div>

        {sessionBanner && (
          <div className="max-w-md mx-auto p-3.5 rounded-xl bg-[#10B981]/10 border border-[#10B981]/40 text-xs text-[#10B981] flex items-center justify-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{sessionBanner}</span>
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => setIsRunning(!isRunning)}
            className="min-h-[48px] px-6 py-3 rounded-xl bg-[#00E5FF] text-[#060913] font-bold text-sm hover:bg-[#00E5FF]/90 transition-colors flex items-center gap-2 cursor-pointer"
          >
            {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{isRunning ? 'Pause Timer' : 'Start Focus Timer'}</span>
          </button>

          <button
            onClick={() => selectPreset(presetMinutes, mode)}
            className="min-h-[48px] px-4 py-3 rounded-xl bg-[#060913] border border-[#1E293B] text-xs font-semibold text-[#94A3B8] hover:text-white flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset</span>
          </button>

          <button
            onClick={handleCompleteFocusBlock}
            disabled={loggingSession}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-[#10B981]/20 border border-[#10B981]/50 text-[#10B981] font-bold text-xs hover:bg-[#10B981]/30 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {loggingSession ? 'Logging...' : 'Log Completed Focus Session'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
