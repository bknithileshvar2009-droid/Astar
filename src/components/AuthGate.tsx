import React, { useEffect, useRef, useState } from 'react';
import { User, signInWithPopup, signOut } from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Shield,
  Lock,
  KeyRound,
  LogOut,
  CheckCircle2,
  Clock,
  AlertCircle,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  OWNER_EMAIL,
  ADMIN_EMAILS,
  isAdminEmail,
  COMMUNITY_ID,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { MemberProfile } from '../types';
import {
  BUILT_IN_TANGLISH_QUOTES,
  DEFAULT_MARATHON_CONFIG,
  GENERATED_ASSETS,
  getTodayDateString,
} from '../constants/quotes';
import { BrandLogo } from './BrandLogo';

interface AuthGateProps {
  user: User | null;
  memberProfile: MemberProfile | null;
  authLoading: boolean;
  profileLoading: boolean;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  user,
  memberProfile,
  authLoading,
  profileLoading,
}) => {
  const [inviteCode, setInviteCode] = useState(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('invite')?.trim().toUpperCase() || '';
    if (fromUrl) {
      try {
        localStorage.setItem('ma2_invite_code', fromUrl);
      } catch {
        // ignore storage errors
      }
      return fromUrl;
    }
    try {
      return localStorage.getItem('ma2_invite_code') || '';
    } catch {
      return '';
    }
  });
  const [username, setUsername] = useState(user?.displayName || '');
  const [dailyTarget, setDailyTarget] = useState(50);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const autoBootstrappedUidRef = useRef<string | null>(null);

  const isOwnerUser =
    isAdminEmail(user?.email) && user?.emailVerified === true;

  useEffect(() => {
    if (user?.displayName && !username) {
      setUsername(user.displayName);
    }
  }, [user?.displayName, username]);

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In failed.');
    }
  };

  const handleBootstrapOwner = async () => {
    if (!user || !isOwnerUser) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const cleanName = (
        username.trim() ||
        user.displayName ||
        (user.email?.split('@')[0] ?? 'Marathon Admin')
      ).slice(0, 50);
      const avatar = (user.photoURL || GENERATED_ASSETS.avatarCaptain).slice(0, 500);

      // 1. Create or promote Admin Profile in /members/{uid} first so the user unlocks immediately
      const memberRef = doc(db, 'members', user.uid);
      const memberSnap = await getDoc(memberRef);
      if (!memberSnap.exists()) {
        await setDoc(memberRef, {
          uid: user.uid,
          communityId: COMMUNITY_ID,
          username: cleanName,
          avatarUrl: avatar,
          role: 'owner',
          status: 'approved',
          inviteCodeUsed: 'OWNER-FOUNDER',
          totalPoints: 100,
          questionsCompleted: 120,
          studyHoursTotal: 14,
          currentStreak: 3,
          longestStreak: 5,
          lastReviewDate: '',
          dailyQuestionTarget: 60,
          weeklyQuestionTarget: 400,
          focusSessionsCompleted: 4,
          activeStudySubject: 'Algorithms & Core Revision',
          isStudyingNow: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(memberRef, {
          role: 'owner',
          status: 'approved',
          username: cleanName,
          updatedAt: serverTimestamp(),
        });
      }

      // 2. Create isolated PII record in /users_private/{uid} only if not already created
      const privRef = doc(db, 'users_private', user.uid);
      const privSnap = await getDoc(privRef);
      if (!privSnap.exists()) {
        await setDoc(privRef, {
          uid: user.uid,
          email: (user.email || OWNER_EMAIL).slice(0, 160),
          createdAt: serverTimestamp(),
        });
      }

      // 3. Seed community defaults ONLY if not already initialized by another Admin
      const configRef = doc(db, 'config', 'marathon');
      const configSnap = await getDoc(configRef);
      if (!configSnap.exists()) {
        await setDoc(configRef, {
          ...DEFAULT_MARATHON_CONFIG,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      }

      // 4. Create 4 Private Invitation Codes if they don't exist yet
      const defaultInvites = [
        { code: 'ELITE-SQUAD-01', invitedName: 'Friend Slot 1' },
        { code: 'ELITE-SQUAD-02', invitedName: 'Friend Slot 2' },
        { code: 'ELITE-SQUAD-03', invitedName: 'Friend Slot 3' },
        { code: 'ELITE-SQUAD-04', invitedName: 'Friend Slot 4' },
      ];
      for (const inv of defaultInvites) {
        const invRef = doc(db, 'invitations', inv.code);
        const invSnap = await getDoc(invRef);
        if (!invSnap.exists()) {
          await setDoc(invRef, {
            code: inv.code,
            communityId: COMMUNITY_ID,
            invitedName: inv.invitedName,
            status: 'active',
            createdBy: user.uid,
            usedByUid: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      // 5. Seed initial timetable session for today if it doesn't exist
      const today = getTodayDateString();
      const sessionRef = doc(db, 'timetable_sessions', `session_${today}_morning`);
      const sessionSnap = await getDoc(sessionRef);
      if (!sessionSnap.exists()) {
        await setDoc(sessionRef, {
          communityId: COMMUNITY_ID,
          date: today,
          subject: 'Core Concept Sprint',
          topic: 'High-Weightage Problem Solving & PYQ Marathon',
          startTime: '06:00',
          endTime: '08:30',
          description:
            'Morning high-focus problem set. Target 40 questions with zero phone usage.',
          assignedTo: 'all',
          assignedToName: 'Whole Squad',
          status: 'pending',
          createdByUid: user.uid,
          createdByName: cleanName,
          lastEditedByUid: user.uid,
          lastEditedByName: cleanName,
          version: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // 6. Seed initial announcement if it doesn't exist
      const annRef = doc(db, 'announcements', 'welcome_notice');
      const annSnap = await getDoc(annRef);
      if (!annSnap.exists()) {
        await setDoc(annRef, {
          communityId: COMMUNITY_ID,
          title: 'Welcome to MA² — Elite Study Marathon Command Center',
          content:
            'We are not studying alone. Share your timetable sessions, log your honest daily review every night, and keep the squad streak alive!',
          priority: 'exam',
          targetMetric: '5,000 Group Questions · 100% Daily Review Consistency',
          authorUid: user.uid,
          authorName: cleanName,
          createdAt: serverTimestamp(),
        });
      }

      // 7. Seed initial approved Tanglish quotes if they don't exist
      for (const q of BUILT_IN_TANGLISH_QUOTES.slice(0, 4)) {
        const qRef = doc(db, 'quotes', q.id);
        const qSnap = await getDoc(qRef);
        if (!qSnap.exists()) {
          await setDoc(qRef, {
            communityId: COMMUNITY_ID,
            text: q.text,
            category: q.category,
            authorUid: user.uid,
            authorName: cleanName,
            status: 'approved',
            likesCount: 5,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to initialize Admin profile.'
      );
      handleFirestoreError(err, OperationType.WRITE, 'members');
    } finally {
      setSubmitting(false);
    }
  };

  // Automatically bootstrap verified Admin accounts (kmmbabu@gmail.com & bknithileshvar2009@gmail.com)
  // so they immediately enter the MA² Command Center without getting stuck on the setup screen
  useEffect(() => {
    if (
      !authLoading &&
      !profileLoading &&
      user &&
      isOwnerUser &&
      !memberProfile &&
      autoBootstrappedUidRef.current !== user.uid
    ) {
      autoBootstrappedUidRef.current = user.uid;
      handleBootstrapOwner();
    }
  }, [authLoading, profileLoading, user, isOwnerUser, memberProfile]);

  const handleRedeemInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleanCode = inviteCode.trim().toUpperCase();
    const cleanUsername = (username.trim() || user.displayName || 'Elite Scholar').slice(0, 50);

    if (!/^[A-Z0-9_-]{3,64}$/.test(cleanCode)) {
      setErrorMsg('Please enter a valid invitation code (e.g. ELITE-SQUAD-01).');
      return;
    }
    if (cleanUsername.length < 2) {
      setErrorMsg('Username must be at least 2 characters.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const invRef = doc(db, 'invitations', cleanCode);
      const invSnap = await getDoc(invRef);

      if (!invSnap.exists()) {
        setErrorMsg('Invalid invitation code. Ask the Owner for an active invite code.');
        setSubmitting(false);
        return;
      }

      const invData = invSnap.data();
      if (invData.status !== 'active') {
        setErrorMsg(`This invitation code has already been ${invData.status}.`);
        setSubmitting(false);
        return;
      }

      const batch = writeBatch(db);
      const memberRef = doc(db, 'members', user.uid);
      const avatar = (user.photoURL || GENERATED_ASSETS.avatarCaptain).slice(0, 500);
      const safeDailyTarget = Math.min(Math.max(Number(dailyTarget) || 50, 5), 1000);

      batch.set(memberRef, {
        uid: user.uid,
        communityId: COMMUNITY_ID,
        username: cleanUsername,
        avatarUrl: avatar,
        role: 'member',
        status: 'pending',
        inviteCodeUsed: cleanCode,
        totalPoints: 0,
        questionsCompleted: 0,
        studyHoursTotal: 0,
        currentStreak: 0,
        longestStreak: 0,
        lastReviewDate: '',
        dailyQuestionTarget: safeDailyTarget,
        weeklyQuestionTarget: safeDailyTarget * 7,
        focusSessionsCompleted: 0,
        activeStudySubject: 'Ready to Begin',
        isStudyingNow: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const privRef = doc(db, 'users_private', user.uid);
      batch.set(privRef, {
        uid: user.uid,
        email: (user.email || 'private@member.local').slice(0, 160),
        createdAt: serverTimestamp(),
      });

      batch.update(invRef, {
        status: 'used',
        usedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      try {
        localStorage.removeItem('ma2_invite_code');
      } catch {
        // ignore
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not redeem invitation code. Please verify your code.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || profileLoading) {
    return (
      <div className="min-h-screen bg-[#060913] text-[#F1F5F9] flex flex-col items-center justify-center p-6 gap-4">
        <BrandLogo size="lg" showSubtitle />
        <p className="text-sm font-medium text-[#94A3B8]">
          Verifying MA² Private Squad Credentials...
        </p>
      </div>
    );
  }

  // Case 1: Not Signed In
  if (!user) {
    return (
      <div className="min-h-screen bg-[#060913] text-[#F1F5F9] flex items-center justify-center p-4 md:p-8">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 bg-[#0D1326] border border-[#1E293B] rounded-3xl overflow-hidden shadow-2xl">
          {/* Left Visual Command Showcase */}
          <div className="lg:col-span-7 relative min-h-[280px] lg:min-h-[540px] flex flex-col justify-between p-8 overflow-hidden bg-[#080D1A]">
            <img
              src={GENERATED_ASSETS.heroCommand}
              alt="MA² Elite Study Marathon Command Center"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-45"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#060913] via-[#060913]/60 to-transparent" />

            <div className="relative z-10 flex items-center justify-between">
              <BrandLogo size="md" showSubtitle />
              <span className="text-xs font-mono tracking-wider text-[#F5C451]">
                INVITATION-ONLY · 3–5 FRIENDS
              </span>
            </div>

            <div className="relative z-10 space-y-4 my-auto py-8">
              <h1
                className="text-3xl md:text-5xl font-extrabold font-display tracking-tight text-white leading-tight"
                style={{ textWrap: 'balance' }}
              >
                MA² — Our Target. Our Marathon. Our Success.
              </h1>
              <p className="text-sm md:text-base text-[#94A3B8] max-w-xl leading-relaxed">
                A private, high-accountability study competition platform built exclusively for an
                invited circle of friends. Real-time shared timetables, live marathon countdowns to
                3rd March 2027, honest daily reviews, and Tanglish mass motivation.
              </p>
              <div className="pt-2 border-t border-[#1E293B]/80 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#CBD5E1]">
                <span>Real-Time Shared Timetable</span>
                <span aria-hidden="true">·</span>
                <span>Countdown to 3rd March 2027</span>
                <span aria-hidden="true">·</span>
                <span>Zero Public Access</span>
              </div>
            </div>

            <div className="relative z-10 bg-[#060913]/85 backdrop-blur-md border border-[#1E293B] rounded-2xl p-4">
              <p className="text-xs font-mono text-[#F5C451] mb-1">MASS MOTIVATION</p>
              <p className="text-sm font-semibold text-[#F1F5F9] italic">
                &ldquo;Namma speed mukkiyam illa... namma consistency dhaan mukkiyam!&rdquo;
              </p>
            </div>
          </div>

          {/* Right Private Authentication Portal */}
          <div className="lg:col-span-5 p-8 md:p-10 flex flex-col justify-center bg-[#0D1326]">
            <div className="mb-6">
              <BrandLogo size="lg" showSubtitle />
            </div>

            <h2 className="text-2xl font-bold font-display text-white mb-2">
              MA² Private Squad Gate
            </h2>
            <p className="text-sm text-[#94A3B8] mb-6 leading-relaxed">
              Public registration is disabled. Sign in with your Google account to verify your
              admin credentials or redeem a private friend invitation link.
            </p>

            {inviteCode && (
              <div className="mb-6 p-3.5 rounded-xl bg-[#F5C451]/10 border border-[#F5C451]/40 text-xs text-[#F8FAFC] space-y-1">
                <div className="font-mono text-[#F5C451] font-bold">
                  INVITE LINK DETECTED: {inviteCode}
                </div>
                <p className="text-[#CBD5E1]">
                  Sign in with Google below and your invitation code will be automatically pre-filled.
                </p>
              </div>
            )}

            {errorMsg && (
              <div className="mb-6 p-3.5 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#FCA5A5] flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              onClick={handleGoogleLogin}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-[#F5C451] to-[#EAB308] text-[#040711] font-bold text-sm hover:opacity-95 transition-all flex items-center justify-center gap-3 shadow-lg shadow-[#F5C451]/15 cursor-pointer"
            >
              <Shield className="w-4 h-4" />
              <span>Authenticate with Google</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="mt-8 pt-6 border-t border-[#1E293B] space-y-2.5 text-xs text-[#64748B]">
              <p className="text-[#94A3B8] font-medium">Access Protocol:</p>
              <p>1. Admins ({ADMIN_EMAILS.join(', ')}) receive full administrator controls.</p>
              <p>2. Invited friends must enter an active invite code issued by an Admin.</p>
              <p>3. Study data remains strictly encrypted and isolated to approved members.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Case 2: Signed in, but no memberProfile exists yet
  if (!memberProfile) {
    return (
      <div className="min-h-screen bg-[#060913] text-[#F1F5F9] flex items-center justify-center p-4 md:p-8">
        <div className="max-w-lg w-full bg-[#0D1326] border border-[#1E293B] rounded-3xl p-6 md:p-8 space-y-6 shadow-2xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#00E5FF]/10 border border-[#00E5FF]/30 flex items-center justify-center">
                <KeyRound className="w-5 h-5 text-[#00E5FF]" />
              </div>
              <div>
                <h2 className="text-xl font-bold font-display text-white">
                  {isOwnerUser ? 'Initialize Owner Command' : 'Redeem Private Invitation'}
                </h2>
                <p className="text-xs text-[#94A3B8]">{user.email}</p>
              </div>
            </div>
            <button
              onClick={() => signOut(auth)}
              className="min-h-[40px] px-3 py-1.5 text-xs text-[#94A3B8] hover:text-white border border-[#1E293B] rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#FCA5A5] flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isOwnerUser ? (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-[#060913] border border-[#00E5FF]/30 space-y-2">
                <p className="text-xs font-mono text-[#00E5FF]">ADMINISTRATOR VERIFIED</p>
                <p className="text-sm text-[#CBD5E1] leading-relaxed">
                  Welcome, Squad Founder! Click below to initialize your private marathon command
                  center, default scoring rules, and 4 invitation codes (`ELITE-SQUAD-01` to
                  `ELITE-SQUAD-04`) for your friends.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Your Display Callsign / Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  maxLength={50}
                  placeholder="e.g. Babu (Captain)"
                  className="w-full px-4 py-3 rounded-xl bg-[#060913] border border-[#1E293B] text-sm text-white focus:outline-none focus:border-[#00E5FF]"
                />
              </div>

              <button
                onClick={handleBootstrapOwner}
                disabled={submitting}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#00E5FF] text-[#060913] font-bold text-sm hover:bg-[#00E5FF]/90 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'Initializing Command Center...'
                    : 'Launch Elite Study Marathon'}
                </span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleRedeemInvite} className="space-y-4">
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                This community is strictly private. Enter the invitation code shared by the Owner
                to request squad membership. Once submitted, the Owner will approve your profile.
              </p>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Private Invitation Code
                </label>
                <input
                  type="text"
                  required
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="e.g. ELITE-SQUAD-01"
                  maxLength={64}
                  className="w-full px-4 py-3 rounded-xl bg-[#060913] border border-[#1E293B] font-mono text-sm text-[#00E5FF] focus:outline-none focus:border-[#00E5FF]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Your Study Username
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. Karthik"
                  minLength={2}
                  maxLength={50}
                  className="w-full px-4 py-3 rounded-xl bg-[#060913] border border-[#1E293B] text-sm text-white focus:outline-none focus:border-[#00E5FF]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Daily Question Target
                </label>
                <input
                  type="number"
                  min={5}
                  max={500}
                  value={dailyTarget}
                  onChange={(e) => setDailyTarget(Number(e.target.value))}
                  className="w-full px-4 py-3 rounded-xl bg-[#060913] border border-[#1E293B] font-mono text-sm text-white focus:outline-none focus:border-[#00E5FF]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#00E5FF] text-[#060913] font-bold text-sm hover:bg-[#00E5FF]/90 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{submitting ? 'Verifying Code...' : 'Submit Invitation & Request Access'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Case 3: Profile exists, but status is pending, suspended, or rejected
  if (memberProfile.status !== 'approved' && !isOwnerUser) {
    return (
      <div className="min-h-screen bg-[#060913] text-[#F1F5F9] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#0D1326] border border-[#1E293B] rounded-3xl p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-[#F59E0B]/10 border border-[#F59E0B]/30 flex items-center justify-center mx-auto">
            <Clock className="w-7 h-7 text-[#F59E0B]" />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-mono text-[#F59E0B]">
              STATUS: {memberProfile.status.toUpperCase()}
            </p>
            <h2 className="text-2xl font-bold font-display text-white">
              {memberProfile.status === 'pending'
                ? 'Awaiting Owner Approval'
                : memberProfile.status === 'suspended'
                ? 'Membership Suspended'
                : 'Invitation Request Declined'}
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              {memberProfile.status === 'pending'
                ? `Vanakkam ${memberProfile.username}! Your invitation code (${memberProfile.inviteCodeUsed}) was verified. As soon as the Owner approves your profile in the Admin Panel, this screen will unlock automatically in real time.`
                : 'Your access to the private Elite Study Marathon community is currently restricted by the Owner.'}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#060913] border border-[#1E293B] text-left text-xs text-[#94A3B8] space-y-1">
            <p>
              Member: <span className="text-white font-medium">{memberProfile.username}</span>
            </p>
            <p>
              Invite Used:{' '}
              <span className="font-mono text-[#00E5FF]">{memberProfile.inviteCodeUsed}</span>
            </p>
          </div>

          <button
            onClick={() => signOut(auth)}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#1E293B] text-xs font-medium text-[#94A3B8] hover:text-white hover:bg-[#1E293B]/40 transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    );
  }

  return null;
};
