/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  LayoutDashboard,
  Flag,
  Calendar,
  ClipboardCheck,
  Trophy,
  Activity,
  Flame,
  BarChart3,
  Timer,
  Shield,
  Bell,
  LogOut,
  X,
} from 'lucide-react';
import {
  auth,
  COMMUNITY_ID,
  db,
  handleFirestoreError,
  OperationType,
  OWNER_EMAIL,
} from './firebase';
import {
  ActivityEvent,
  Announcement,
  AppNotification,
  DailyReview,
  MarathonConfig,
  MemberProfile,
  MotivationalQuote,
  NavTab,
  PersonalGoal,
  PointTransaction,
  TimetableHistory,
  TimetableSession,
} from './types';
import { DEFAULT_MARATHON_CONFIG, getTodayDateString } from './constants/quotes';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { DashboardHome } from './components/DashboardHome';
import { MarathonSection } from './components/MarathonSection';
import { SharedTimetable } from './components/SharedTimetable';
import { DailyReviewSystem } from './components/DailyReviewSystem';
import { LeaderboardAndStreak } from './components/LeaderboardAndStreak';
import { ActivityWall } from './components/ActivityWall';
import { MassMotivation } from './components/MassMotivation';
import { AnalyticsAndGoals } from './components/AnalyticsAndGoals';
import { FocusMode } from './components/FocusMode';
import { AdminPanel } from './components/AdminPanel';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [myProfile, setMyProfile] = useState<MemberProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [showNotifDrawer, setShowNotifDrawer] = useState(false);

  // Real-time community state
  const [config, setConfig] = useState<MarathonConfig>(DEFAULT_MARATHON_CONFIG);
  const [members, setMembers] = useState<MemberProfile[]>([]);
  const [sessions, setSessions] = useState<TimetableSession[]>([]);
  const [timetableHistory, setTimetableHistory] = useState<TimetableHistory[]>([]);
  const [reviews, setReviews] = useState<DailyReview[]>([]);
  const [transactions, setTransactions] = useState<PointTransaction[]>([]);
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [quotes, setQuotes] = useState<MotivationalQuote[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [personalGoals, setPersonalGoals] = useState<PersonalGoal[]>([]);

  // 1. Auth Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setMyProfile(null);
      }
    });
    return unsub;
  }, []);

  // 2. Listen to Current User's Member Profile
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;
    setProfileLoading(true);
    const ref = doc(db, 'members', uid);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          setMyProfile(snap.data() as MemberProfile);
        } else {
          setMyProfile(null);
        }
        setProfileLoading(false);
      },
      (err) => {
        setProfileLoading(false);
        handleFirestoreError(err, OperationType.GET, `members/${uid}`);
      }
    );
    return unsub;
  }, [authReady, uid]);

  const isOwnerUser =
    Boolean(user?.email) &&
    user?.email?.toLowerCase() === OWNER_EMAIL.toLowerCase() &&
    user?.emailVerified === true;

  const isApprovedAccess =
    Boolean(uid) &&
    Boolean(myProfile) &&
    (myProfile?.status === 'approved' || isOwnerUser);

  // 3. Attach Real-Time Community Listeners ONLY when approved
  useEffect(() => {
    if (!authReady || !uid || !isApprovedAccess) return;

    // Config listener
    const unsubConfig = onSnapshot(
      doc(db, 'config', 'marathon'),
      (snap) => {
        if (snap.exists()) {
          setConfig(snap.data() as MarathonConfig);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'config/marathon')
    );

    // Members listener
    const qMembers = query(
      collection(db, 'members'),
      where('communityId', '==', COMMUNITY_ID),
      limit(20)
    );
    const unsubMembers = onSnapshot(
      qMembers,
      (snap) => {
        const list: MemberProfile[] = [];
        snap.forEach((d) => list.push(d.data() as MemberProfile));
        setMembers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'members')
    );

    // Timetable Sessions listener
    const qSessions = query(
      collection(db, 'timetable_sessions'),
      where('communityId', '==', COMMUNITY_ID),
      limit(50)
    );
    const unsubSessions = onSnapshot(
      qSessions,
      (snap) => {
        const list: TimetableSession[] = [];
        snap.forEach((d) =>
          list.push({ id: d.id, ...(d.data() as Omit<TimetableSession, 'id'>) })
        );
        setSessions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'timetable_sessions')
    );

    // Timetable History listener
    const qHistory = query(
      collection(db, 'timetable_history'),
      where('communityId', '==', COMMUNITY_ID),
      limit(40)
    );
    const unsubHistory = onSnapshot(
      qHistory,
      (snap) => {
        const list: TimetableHistory[] = [];
        snap.forEach((d) =>
          list.push({ id: d.id, ...(d.data() as Omit<TimetableHistory, 'id'>) })
        );
        list.sort(
          (a, b) =>
            (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)
        );
        setTimetableHistory(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'timetable_history')
    );

    // Daily Reviews listener
    const qReviews = query(
      collection(db, 'daily_reviews'),
      where('communityId', '==', COMMUNITY_ID),
      limit(50)
    );
    const unsubReviews = onSnapshot(
      qReviews,
      (snap) => {
        const list: DailyReview[] = [];
        snap.forEach((d) =>
          list.push({ id: d.id, ...(d.data() as Omit<DailyReview, 'id'>) })
        );
        list.sort((a, b) => b.date.localeCompare(a.date));
        setReviews(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'daily_reviews')
    );

    // Point Transactions listener
    const qTx = query(
      collection(db, 'point_transactions'),
      where('communityId', '==', COMMUNITY_ID),
      limit(50)
    );
    const unsubTx = onSnapshot(
      qTx,
      (snap) => {
        const list: PointTransaction[] = [];
        snap.forEach((d) =>
          list.push({ id: d.id, ...(d.data() as Omit<PointTransaction, 'id'>) })
        );
        list.sort(
          (a, b) =>
            (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)
        );
        setTransactions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'point_transactions')
    );

    // Activity Feed listener
    const qAct = query(
      collection(db, 'activity_feed'),
      where('communityId', '==', COMMUNITY_ID),
      limit(40)
    );
    const unsubAct = onSnapshot(
      qAct,
      (snap) => {
        const list: ActivityEvent[] = [];
        snap.forEach((d) =>
          list.push({ id: d.id, ...(d.data() as Omit<ActivityEvent, 'id'>) })
        );
        list.sort(
          (a, b) =>
            (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)
        );
        setActivities(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'activity_feed')
    );

    // Quotes listener
    const qQuotes = query(
      collection(db, 'quotes'),
      where('communityId', '==', COMMUNITY_ID),
      limit(40)
    );
    const unsubQuotes = onSnapshot(
      qQuotes,
      (snap) => {
        const list: MotivationalQuote[] = [];
        snap.forEach((d) =>
          list.push({ id: d.id, ...(d.data() as Omit<MotivationalQuote, 'id'>) })
        );
        setQuotes(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'quotes')
    );

    // Announcements listener
    const qAnn = query(
      collection(db, 'announcements'),
      where('communityId', '==', COMMUNITY_ID),
      limit(20)
    );
    const unsubAnn = onSnapshot(
      qAnn,
      (snap) => {
        const list: Announcement[] = [];
        snap.forEach((d) =>
          list.push({ id: d.id, ...(d.data() as Omit<Announcement, 'id'>) })
        );
        list.sort(
          (a, b) =>
            (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)
        );
        setAnnouncements(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'announcements')
    );

    // Notifications listener
    const qNotif = query(
      collection(db, 'notifications'),
      where('communityId', '==', COMMUNITY_ID),
      limit(30)
    );
    const unsubNotif = onSnapshot(
      qNotif,
      (snap) => {
        const list: AppNotification[] = [];
        snap.forEach((d) =>
          list.push({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) })
        );
        list.sort(
          (a, b) =>
            (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)
        );
        setNotifications(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    // Personal Goals listener (scoped strictly to current user's uid)
    const qGoals = query(
      collection(db, 'personal_goals'),
      where('uid', '==', uid),
      limit(30)
    );
    const unsubGoals = onSnapshot(
      qGoals,
      (snap) => {
        const list: PersonalGoal[] = [];
        snap.forEach((d) =>
          list.push({ id: d.id, ...(d.data() as Omit<PersonalGoal, 'id'>) })
        );
        setPersonalGoals(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'personal_goals')
    );

    return () => {
      unsubConfig();
      unsubMembers();
      unsubSessions();
      unsubHistory();
      unsubReviews();
      unsubTx();
      unsubAct();
      unsubQuotes();
      unsubAnn();
      unsubNotif();
      unsubGoals();
    };
  }, [authReady, uid, isApprovedAccess]);

  // If user is not authenticated, has no profile, or is pending approval, render AuthGate
  if (
    !authReady ||
    profileLoading ||
    !user ||
    !myProfile ||
    (!isApprovedAccess && myProfile.status !== 'approved')
  ) {
    return (
      <ErrorBoundary>
        <AuthGate
          user={user}
          memberProfile={myProfile}
          authLoading={!authReady}
          profileLoading={profileLoading}
        />
      </ErrorBoundary>
    );
  }

  const todayStr = getTodayDateString(config.timezone);
  const hasSubmittedTodayReview = reviews.some(
    (r) => r.uid === myProfile.uid && r.date === todayStr
  );
  const canAccessAdmin = myProfile.role === 'owner' || isOwnerUser;

  const secondaryWorkspaceTabs: {
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'dashboard', label: 'Home Command', icon: LayoutDashboard },
    { id: 'marathon', label: 'Marathon Countdown', icon: Flag },
    { id: 'timetable', label: 'Shared Timetable', icon: Calendar },
    { id: 'review', label: 'Daily Review', icon: ClipboardCheck },
    { id: 'leaderboard', label: 'Leaderboard & Streaks', icon: Trophy },
    { id: 'activity', label: 'Activity Wall', icon: Activity },
    { id: 'motivation', label: 'Mass Motivation', icon: Flame },
    { id: 'analytics', label: 'Analytics & Goals', icon: BarChart3 },
    { id: 'focus', label: 'Focus Timer', icon: Timer },
    ...(canAccessAdmin
      ? [{ id: 'admin' as NavTab, label: 'Owner Admin', icon: Shield }]
      : []),
  ];

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#060913] text-[#F1F5F9] pb-24 md:pb-12">
        {/* Strict 3-Zone Top Navigation Bar Contract */}
        <header className="sticky top-0 z-30 h-14 bg-[#060913]/90 backdrop-blur-md border-b border-[#1E293B] px-4 md:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            onClick={() => setActiveTab('dashboard')}
            className="text-base md:text-lg font-extrabold font-display tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            ELITE STUDY MARATHON
          </button>

          {/* Zone 2: 5 concise single-line text navigation links */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#94A3B8]">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'dashboard' ? 'text-[#00E5FF] underline underline-offset-4' : ''
              }`}
            >
              Dashboard
            </button>
            <button
              onClick={() => setActiveTab('marathon')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'marathon' ? 'text-[#00E5FF] underline underline-offset-4' : ''
              }`}
            >
              Marathon
            </button>
            <button
              onClick={() => setActiveTab('timetable')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'timetable' ? 'text-[#00E5FF] underline underline-offset-4' : ''
              }`}
            >
              Timetable
            </button>
            <button
              onClick={() => setActiveTab('review')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'review' ? 'text-[#00E5FF] underline underline-offset-4' : ''
              }`}
            >
              Daily Review
            </button>
            <button
              onClick={() => setActiveTab('leaderboard')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'leaderboard' ? 'text-[#00E5FF] underline underline-offset-4' : ''
              }`}
            >
              Leaderboard
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              onClick={() =>
                setActiveTab(hasSubmittedTodayReview ? 'focus' : 'review')
              }
              className="px-4 py-2 text-xs font-bold text-[#060913] bg-[#00E5FF] rounded-lg hover:bg-[#00E5FF]/90 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {hasSubmittedTodayReview ? 'Launch Focus Timer' : 'Submit Daily Review'}
            </button>
          </div>
        </header>

        {/* Workspace Secondary Toolbar & Utility Strip (Below Header) */}
        <div className="max-w-7xl mx-auto px-4 md:px-8 pt-4">
          <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-2 flex flex-wrap items-center justify-between gap-2">
            {/* All 10 Workspace Modules */}
            <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
              {secondaryWorkspaceTabs.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#00E5FF] text-[#060913]'
                        : 'text-[#94A3B8] hover:text-white hover:bg-[#1E293B]/50'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Notification Centre Trigger & Sign Out */}
            <div className="flex items-center gap-2 ml-auto shrink-0">
              <button
                onClick={() => setShowNotifDrawer(true)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#060913] border border-[#1E293B] hover:border-[#00E5FF] text-xs text-[#F1F5F9] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5 text-[#00E5FF]" />
                <span>Alerts ({notifications.length})</span>
              </button>

              <button
                onClick={() => signOut(auth)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#060913] border border-[#1E293B] hover:border-[#EF4444] text-xs text-[#94A3B8] hover:text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </div>
        </div>

        {/* End-of-Day Automatic Daily Review Reminder Banner if not yet completed */}
        {!hasSubmittedTodayReview && activeTab !== 'review' && (
          <div className="max-w-7xl mx-auto px-4 md:px-8 pt-4">
            <div className="bg-[#0D1326] border border-[#F59E0B]/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-[#F1F5F9]">
                <span className="font-mono text-[#F59E0B] font-bold">
                  DAILY REVIEW REMINDER:
                </span>{' '}
                You haven&apos;t logged your {todayStr} daily study review yet. Complete it to earn
                +{config.pointsDailyReview} points and protect your {myProfile.currentStreak}-day
                streak!
              </div>
              <button
                onClick={() => setActiveTab('review')}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#F59E0B] text-[#060913] font-bold text-xs whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
              >
                Complete Review Now
              </button>
            </div>
          </div>
        )}

        {/* Main Workspace Viewport */}
        <main className="max-w-7xl mx-auto px-4 md:px-8 pt-6">
          {activeTab === 'dashboard' && (
            <DashboardHome
              currentMember={myProfile}
              members={members}
              config={config}
              sessions={sessions}
              reviews={reviews}
              quotes={quotes}
              announcements={announcements}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'marathon' && (
            <MarathonSection
              currentMember={myProfile}
              members={members}
              config={config}
              sessions={sessions}
              reviews={reviews}
            />
          )}

          {activeTab === 'timetable' && (
            <SharedTimetable
              currentMember={myProfile}
              members={members}
              config={config}
              sessions={sessions}
              history={timetableHistory}
            />
          )}

          {activeTab === 'review' && (
            <DailyReviewSystem
              currentMember={myProfile}
              config={config}
              reviews={reviews}
            />
          )}

          {activeTab === 'leaderboard' && (
            <LeaderboardAndStreak
              currentMember={myProfile}
              members={members}
              config={config}
              reviews={reviews}
              transactions={transactions}
              sessions={sessions}
            />
          )}

          {activeTab === 'activity' && (
            <ActivityWall currentMember={myProfile} activities={activities} />
          )}

          {activeTab === 'motivation' && (
            <MassMotivation currentMember={myProfile} quotes={quotes} />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsAndGoals
              currentMember={myProfile}
              members={members}
              config={config}
              reviews={reviews}
              personalGoals={personalGoals}
            />
          )}

          {activeTab === 'focus' && <FocusMode currentMember={myProfile} />}

          {activeTab === 'admin' && canAccessAdmin && (
            <AdminPanel
              currentMember={myProfile}
              members={members}
              config={config}
              reviews={reviews}
              quotes={quotes}
              announcements={announcements}
              notifications={notifications}
            />
          )}
        </main>

        {/* Notification Centre Drawer (Feature 11.G) */}
        {showNotifDrawer && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end">
            <div className="w-full max-w-md bg-[#0D1326] border-l border-[#1E293B] h-full p-6 flex flex-col justify-between">
              <div className="space-y-4 overflow-y-auto pr-1">
                <div className="flex items-center justify-between pb-4 border-b border-[#1E293B]">
                  <div>
                    <p className="text-xs font-mono text-[#00E5FF]">SQUAD TELEMETRY ALERTS</p>
                    <h2 className="text-lg font-bold font-display text-white">
                      Notification Centre
                    </h2>
                  </div>
                  <button
                    onClick={() => setShowNotifDrawer(false)}
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-[#060913] border border-[#1E293B] flex items-center justify-center text-[#94A3B8] hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Built-in Daily Reminders */}
                <div className="p-3.5 rounded-xl bg-[#060913] border border-[#00E5FF]/30 space-y-1">
                  <div className="text-xs font-mono text-[#00E5FF]">
                    STREAK & REVIEW REMINDER
                  </div>
                  <p className="text-xs text-[#CBD5E1]">
                    {hasSubmittedTodayReview
                      ? `Your ${myProfile.currentStreak}-day streak is locked in for ${todayStr}. Great job!`
                      : `Don't break your ${myProfile.currentStreak}-day consistency streak! Submit your daily review before midnight.`}
                  </p>
                </div>

                {notifications.length === 0 ? (
                  <p className="text-xs text-[#94A3B8] pt-4">
                    No live squad notifications yet. Timetable updates, streak milestones, and
                    announcements appear here automatically.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className="p-3.5 rounded-xl bg-[#060913] border border-[#1E293B] space-y-1"
                      >
                        <div className="flex items-center justify-between text-[11px] font-mono text-[#F59E0B]">
                          <span>{n.type.toUpperCase()}</span>
                          <span className="text-[#64748B]">
                            {n.createdAt?.toDate
                              ? n.createdAt.toDate().toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : 'Live'}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-white">{n.title}</div>
                        <p className="text-xs text-[#94A3B8] leading-relaxed">{n.body}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                onClick={() => setShowNotifDrawer(false)}
                className="w-full min-h-[44px] mt-4 rounded-xl bg-[#1E293B] text-xs font-bold text-white hover:bg-[#334155] cursor-pointer"
              >
                Close Notification Centre
              </button>
            </div>
          </div>
        )}

        {/* Mobile-First Fixed Bottom Tab Bar (5 Core Destinations, <= 15% Viewport Cap) */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#0D1326]/95 backdrop-blur-md border-t border-[#1E293B] grid grid-cols-5 items-center px-2">
          {[
            { id: 'dashboard' as NavTab, label: 'Home', icon: LayoutDashboard },
            { id: 'timetable' as NavTab, label: 'Timetable', icon: Calendar },
            { id: 'review' as NavTab, label: 'Review', icon: ClipboardCheck },
            { id: 'leaderboard' as NavTab, label: 'Rankings', icon: Trophy },
            { id: 'motivation' as NavTab, label: 'Motivation', icon: Flame },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition-colors cursor-pointer ${
                  active ? 'text-[#00E5FF]' : 'text-[#94A3B8]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium tracking-tight mt-1">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </ErrorBoundary>
  );
}
