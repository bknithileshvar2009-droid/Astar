/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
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
  Menu,
  X,
  Share2,
  Copy,
  Check,
} from 'lucide-react';
import {
  auth,
  COMMUNITY_ID,
  db,
  handleFirestoreError,
  isAdminEmail,
  OperationType,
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
import { BrandLogo } from './components/BrandLogo';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [myProfile, setMyProfile] = useState<MemberProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showNotifDrawer, setShowNotifDrawer] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [selectedInviteCode, setSelectedInviteCode] = useState('ELITE-SQUAD-01');
  const [inviteCopied, setInviteCopied] = useState<'link' | 'msg' | null>(null);

  // Swipe-to-close gesture state for mobile menu (left drawer) & notifications (right drawer)
  const [menuDragX, setMenuDragX] = useState(0);
  const [isDraggingMenu, setIsDraggingMenu] = useState(false);
  const menuGestureRef = useRef<{
    startX: number;
    startY: number;
    startTime: number;
    locked: 'horizontal' | 'vertical' | null;
    active: boolean;
  }>({ startX: 0, startY: 0, startTime: 0, locked: null, active: false });

  const [notifDragX, setNotifDragX] = useState(0);
  const [isDraggingNotif, setIsDraggingNotif] = useState(false);
  const notifGestureRef = useRef<{
    startX: number;
    startY: number;
    startTime: number;
    locked: 'horizontal' | 'vertical' | null;
    active: boolean;
  }>({ startX: 0, startY: 0, startTime: 0, locked: null, active: false });

  // Reset drag offsets and support Escape key dismissal for accessibility
  useEffect(() => {
    if (!showMobileMenu) {
      setMenuDragX(0);
      setIsDraggingMenu(false);
    }
    if (!showNotifDrawer) {
      setNotifDragX(0);
      setIsDraggingNotif(false);
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showMobileMenu) setShowMobileMenu(false);
        if (showNotifDrawer) setShowNotifDrawer(false);
        if (showInviteModal) setShowInviteModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showMobileMenu, showNotifDrawer, showInviteModal]);

  // Left Drawer (Mobile Menu) Swipe-Left-to-Close Handlers
  const handleMenuSwipeStart = (clientX: number, clientY: number) => {
    menuGestureRef.current = {
      startX: clientX,
      startY: clientY,
      startTime: Date.now(),
      locked: null,
      active: true,
    };
    setIsDraggingMenu(true);
  };

  const handleMenuSwipeMove = (clientX: number, clientY: number) => {
    const g = menuGestureRef.current;
    if (!g.active) return;
    const dx = clientX - g.startX;
    const dy = clientY - g.startY;

    if (!g.locked) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      g.locked = Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical';
    }

    if (g.locked === 'horizontal') {
      // Left drawer only drags leftward (dx <= 0)
      setMenuDragX(Math.min(0, dx));
    }
  };

  const handleMenuSwipeEnd = () => {
    const g = menuGestureRef.current;
    if (!g.active) return;
    g.active = false;
    setIsDraggingMenu(false);

    const elapsed = Math.max(1, Date.now() - g.startTime);
    const distance = Math.abs(menuDragX);
    const velocity = distance / elapsed; // px per ms

    if (menuDragX < -65 || (menuDragX < -25 && velocity >= 0.45)) {
      setShowMobileMenu(false);
      setMenuDragX(0);
    } else {
      setMenuDragX(0);
    }
  };

  // Right Drawer (Notification Centre) Swipe-Right-to-Close Handlers
  const handleNotifSwipeStart = (clientX: number, clientY: number) => {
    notifGestureRef.current = {
      startX: clientX,
      startY: clientY,
      startTime: Date.now(),
      locked: null,
      active: true,
    };
    setIsDraggingNotif(true);
  };

  const handleNotifSwipeMove = (clientX: number, clientY: number) => {
    const g = notifGestureRef.current;
    if (!g.active) return;
    const dx = clientX - g.startX;
    const dy = clientY - g.startY;

    if (!g.locked) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      g.locked = Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical';
    }

    if (g.locked === 'horizontal') {
      // Right drawer only drags rightward (dx >= 0)
      setNotifDragX(Math.max(0, dx));
    }
  };

  const handleNotifSwipeEnd = () => {
    const g = notifGestureRef.current;
    if (!g.active) return;
    g.active = false;
    setIsDraggingNotif(false);

    const elapsed = Math.max(1, Date.now() - g.startTime);
    const distance = Math.abs(notifDragX);
    const velocity = distance / elapsed;

    if (notifDragX > 65 || (notifDragX > 25 && velocity >= 0.45)) {
      setShowNotifDrawer(false);
      setNotifDragX(0);
    } else {
      setNotifDragX(0);
    }
  };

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
    isAdminEmail(user?.email) && user?.emailVerified === true;

  // Auto-promote existing profile if signed in as an admin email
  useEffect(() => {
    if (!authReady || !uid || !isOwnerUser || !myProfile) return;
    if (myProfile.role !== 'owner' || myProfile.status !== 'approved') {
      updateDoc(doc(db, 'members', uid), {
        role: 'owner',
        status: 'approved',
        updatedAt: serverTimestamp(),
      }).catch((err) =>
        handleFirestoreError(err, OperationType.UPDATE, `members/${uid}`)
      );
    }
  }, [authReady, uid, isOwnerUser, myProfile]);

  const isApprovedAccess =
    Boolean(uid) &&
    Boolean(myProfile) &&
    (myProfile?.status === 'approved' || isOwnerUser);

  // 3. Attach Real-Time Community Listeners ONLY when approved
  useEffect(() => {
    if (!authReady || !uid || !isApprovedAccess) return;

    const unsubConfig = onSnapshot(
      doc(db, 'config', 'marathon'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as MarathonConfig;
          setConfig(data);
          if (isOwnerUser && data.endDate?.startsWith('2027-01-15')) {
            updateDoc(doc(db, 'config', 'marathon'), {
              endDate: '2027-03-03T23:59:59',
              title: 'MA² MARATHON — 3RD MARCH 2027',
              updatedBy: uid,
              updatedAt: serverTimestamp(),
            }).catch(() => {});
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'config/marathon')
    );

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
  }, [authReady, uid, isApprovedAccess, isOwnerUser]);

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

  const essentialMenuItems: {
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'timetable', label: 'Shared Timetable', icon: Calendar },
    { id: 'review', label: 'Daily Review', icon: ClipboardCheck },
    { id: 'leaderboard', label: 'Leaderboard & Streaks', icon: Trophy },
    { id: 'motivation', label: 'Mass Motivation', icon: Flame },
    { id: 'focus', label: 'Focus Timer', icon: Timer },
    { id: 'marathon', label: 'Marathon Countdown', icon: Flag },
    { id: 'activity', label: 'Activity Wall', icon: Activity },
    { id: 'analytics', label: 'Analytics & Goals', icon: BarChart3 },
    ...(canAccessAdmin
      ? [{ id: 'admin' as NavTab, label: 'Owner Admin Panel', icon: Shield }]
      : []),
  ];

  const handleSelectNav = (tab: NavTab) => {
    setActiveTab(tab);
    setShowMobileMenu(false);
  };

  const currentMenuMeta =
    essentialMenuItems.find((item) => item.id === activeTab) ||
    essentialMenuItems[0];

  return (
    <ErrorBoundary>
      <div className="min-h-screen w-full overflow-x-hidden text-[#F8FAFC] pb-12">
        {/* Adaptive Web + Mobile Luxury Command Header (No Bottom Menu) */}
        <header className="sticky top-0 z-30 bg-[#05080F]/90 backdrop-blur-xl border-b border-[#F5C451]/20 px-3 sm:px-6 lg:px-8 py-2.5">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
            {/* Left: Hamburger Drawer Trigger + MA² Logo + Mobile Section Label */}
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <button
                onClick={() => setShowMobileMenu(true)}
                aria-label="Open Navigation Menu"
                className="min-h-[42px] min-w-[42px] px-2.5 rounded-xl bg-gradient-to-b from-[#131C31] to-[#0A0F1D] border border-[#F5C451]/35 hover:border-[#F5C451] text-[#F5C451] flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer shrink-0"
              >
                <Menu className="w-5 h-5" />
                <span className="hidden xs:inline text-xs font-bold tracking-wide text-[#F8FAFC]">
                  Menu
                </span>
              </button>

              <button
                onClick={() => handleSelectNav('dashboard')}
                className="flex items-center gap-2 text-left cursor-pointer min-w-0"
              >
                <BrandLogo size="sm" showSubtitle={false} />
                <div className="hidden sm:block leading-tight">
                  <div className="text-sm font-extrabold font-display tracking-tight text-white">
                    MA<sup className="text-[#F5C451] text-[10px]">2</sup>
                  </div>
                  <div className="text-[10px] font-mono text-[#F5C451] truncate">
                    {currentMenuMeta.label.toUpperCase()}
                  </div>
                </div>
              </button>
            </div>

            {/* Center: Web Desktop Glass Switcher */}
            <nav className="hidden lg:flex items-center gap-1 p-1 rounded-2xl bg-[#070B14]/90 border border-[#F5C451]/20">
              {[
                { id: 'dashboard' as NavTab, label: 'Dashboard' },
                { id: 'marathon' as NavTab, label: '3 Mar 2027' },
                { id: 'timetable' as NavTab, label: 'Timetable' },
                { id: 'review' as NavTab, label: 'Daily Review' },
                { id: 'leaderboard' as NavTab, label: 'Leaderboard' },
                { id: 'motivation' as NavTab, label: 'Motivation' },
              ].map((link) => {
                const isCurrent = activeTab === link.id;
                return (
                  <button
                    key={link.id}
                    onClick={() => handleSelectNav(link.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      isCurrent
                        ? 'bg-gradient-to-r from-[#F5C451] to-[#EAB308] text-[#05080F] font-bold shadow-sm'
                        : 'text-[#CBD5E1] hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {link.label}
                  </button>
                );
              })}
            </nav>

            {/* Right: Mobile-Fit Quick Actions (Share Invite + Alerts + Primary Action) */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <button
                onClick={() => setShowInviteModal(true)}
                title="Share Squad Invite Link"
                className="min-h-[40px] px-2.5 sm:px-3.5 py-2 rounded-xl bg-[#0D1326] border border-[#F5C451]/40 hover:border-[#F5C451] text-xs font-semibold text-[#F5C451] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">Invite Link</span>
              </button>

              <button
                onClick={() => setShowNotifDrawer(true)}
                title="Squad Alerts"
                className="min-h-[40px] px-2.5 sm:px-3 py-2 rounded-xl bg-[#0D1326] border border-[#1E293B] hover:border-[#F5C451] text-xs text-[#F8FAFC] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Bell className="w-4 h-4 text-[#00E5FF] shrink-0" />
                <span className="font-mono tabular-nums text-[11px]">
                  {notifications.length}
                </span>
              </button>

              <button
                onClick={() =>
                  handleSelectNav(hasSubmittedTodayReview ? 'focus' : 'review')
                }
                className="min-h-[40px] px-3 sm:px-4 py-2 text-xs font-bold text-[#05080F] bg-gradient-to-r from-[#F5C451] to-[#EAB308] rounded-xl hover:opacity-95 transition-opacity whitespace-nowrap cursor-pointer shadow-md shadow-[#F5C451]/15"
              >
                {hasSubmittedTodayReview ? 'Focus' : 'Log Review'}
              </button>
            </div>
          </div>

          {/* Mobile Active Section Breadcrumb Strip (Replaces Cluttered Bottom Bar) */}
          <div className="lg:hidden mt-2 pt-2 border-t border-white/10 flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-2 text-[#CBD5E1] truncate">
              <span className="font-mono text-[#F5C451] font-bold">ACTIVE VIEW:</span>
              <span className="font-semibold text-white truncate">
                {currentMenuMeta.label}
              </span>
            </div>
            <button
              onClick={() => setShowMobileMenu(true)}
              className="font-mono text-[#00E5FF] font-semibold hover:underline shrink-0 cursor-pointer"
            >
              Switch Section →
            </button>
          </div>
        </header>

        {/* Slide-Out Luxury Hamburger Navigation Drawer (with Swipe-Left-to-Close Gesture) */}
        {showMobileMenu && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Squad Navigation Menu"
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex touch-pan-y"
          >
            <div
              onTouchStart={(e) => {
                const t = e.touches[0];
                if (t) handleMenuSwipeStart(t.clientX, t.clientY);
              }}
              onTouchMove={(e) => {
                const t = e.touches[0];
                if (t) handleMenuSwipeMove(t.clientX, t.clientY);
              }}
              onTouchEnd={handleMenuSwipeEnd}
              onTouchCancel={handleMenuSwipeEnd}
              onPointerDown={(e) => {
                if (e.pointerType === 'touch' || e.pointerType === 'pen') return;
                handleMenuSwipeStart(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (e.pointerType === 'touch' || e.pointerType === 'pen') return;
                handleMenuSwipeMove(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                if (e.pointerType === 'touch' || e.pointerType === 'pen') return;
                handleMenuSwipeEnd();
              }}
              style={{
                transform: `translateX(${menuDragX}px)`,
                opacity: Math.max(0.45, 1 - Math.abs(menuDragX) / 340),
                transition: isDraggingMenu
                  ? 'none'
                  : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
              }}
              className="relative w-[86vw] max-w-xs bg-[#090E1A] border-r border-[#F5C451]/30 h-full p-5 flex flex-col justify-between overflow-y-auto shadow-2xl select-none"
            >
              {/* Right-Edge Visual Touch Drag Pill Affordance */}
              <div
                aria-hidden="true"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-1 h-12 rounded-full bg-white/15 pointer-events-none"
              />

              <div className="space-y-5">
                {/* Drawer Header */}
                <div className="flex items-center justify-between pb-4 border-b border-white/10">
                  <div className="flex items-center gap-3 min-w-0">
                    <BrandLogo size="sm" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-mono text-[#F5C451] tracking-wider">
                        MA² COMMAND MENU
                      </p>
                      <h2 className="text-sm font-bold font-display text-white truncate">
                        {myProfile.username}
                      </h2>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowMobileMenu(false)}
                    aria-label="Close Menu"
                    className="min-h-[38px] min-w-[38px] rounded-xl bg-[#05080F] border border-white/15 flex items-center justify-center text-[#94A3B8] hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Necessary Navigation Items */}
                <div className="space-y-1.5">
                  {essentialMenuItems.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => handleSelectNav(item.id)}
                        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-3 transition-all cursor-pointer ${
                          active
                            ? 'bg-gradient-to-r from-[#F5C451] to-[#EAB308] text-[#05080F] font-bold shadow-md'
                            : 'text-[#CBD5E1] hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </div>
                        {active && (
                          <span className="text-[10px] font-mono uppercase">Active</span>
                        )}
                      </button>
                    );
                  })}

                  <button
                    onClick={() => {
                      setShowMobileMenu(false);
                      setShowInviteModal(true);
                    }}
                    className="w-full min-h-[44px] mt-3 px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-3 bg-[#F5C451]/10 border border-[#F5C451]/40 text-[#F5C451] hover:bg-[#F5C451]/20 transition-colors cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 shrink-0" />
                    <span>Share Squad Invite Link</span>
                  </button>
                </div>
              </div>

              {/* Drawer Footer: Member Telemetry, Swipe Hint & Sign Out */}
              <div className="pt-4 border-t border-white/10 space-y-3">
                <div className="p-3 rounded-xl bg-[#05080F] border border-white/10 flex items-center justify-between text-xs font-mono">
                  <span className="text-[#F5C451] font-bold">
                    {myProfile.totalPoints} PTS
                  </span>
                  <span className="text-[#10B981] font-bold">
                    {myProfile.currentStreak}D STREAK
                  </span>
                </div>
                <button
                  onClick={() => signOut(auth)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#05080F] border border-white/15 hover:border-[#EF4444] text-xs font-semibold text-[#94A3B8] hover:text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4 text-[#EF4444]" />
                  <span>Sign Out</span>
                </button>
                <p className="text-[10px] font-mono text-center text-[#64748B]">
                  ← Swipe left anywhere on drawer to close
                </p>
              </div>
            </div>
            <div
              className="flex-1"
              onClick={() => setShowMobileMenu(false)}
            />
          </div>
        )}

        {/* End-of-Day Automatic Daily Review Reminder Banner if not yet completed */}
        {!hasSubmittedTodayReview && activeTab !== 'review' && (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4">
            <div className="bg-gradient-to-r from-[#17130A] via-[#11182B] to-[#0D1326] border border-[#F5C451]/45 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
              <div className="text-xs text-[#F8FAFC] leading-relaxed">
                <span className="font-mono text-[#F5C451] font-bold">
                  DAILY REVIEW PENDING ({todayStr}):
                </span>{' '}
                Complete tonight&apos;s check-in to claim +{config.pointsDailyReview} points and
                keep your {myProfile.currentStreak}-day consistency streak alive.
              </div>
              <button
                onClick={() => setActiveTab('review')}
                className="w-full sm:w-auto min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#F5C451] to-[#EAB308] text-[#05080F] font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer"
              >
                Complete Review Now
              </button>
            </div>
          </div>
        )}

        {/* Main Responsive Workspace Viewport */}
        <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6">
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

        {/* Notification Centre Drawer (with Swipe-Right-to-Close Gesture) */}
        {showNotifDrawer && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Squad Notification Centre"
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end touch-pan-y"
          >
            <div
              className="flex-1"
              onClick={() => setShowNotifDrawer(false)}
            />
            <div
              onTouchStart={(e) => {
                const t = e.touches[0];
                if (t) handleNotifSwipeStart(t.clientX, t.clientY);
              }}
              onTouchMove={(e) => {
                const t = e.touches[0];
                if (t) handleNotifSwipeMove(t.clientX, t.clientY);
              }}
              onTouchEnd={handleNotifSwipeEnd}
              onTouchCancel={handleNotifSwipeEnd}
              onPointerDown={(e) => {
                if (e.pointerType === 'touch' || e.pointerType === 'pen') return;
                handleNotifSwipeStart(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (e.pointerType === 'touch' || e.pointerType === 'pen') return;
                handleNotifSwipeMove(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                if (e.pointerType === 'touch' || e.pointerType === 'pen') return;
                handleNotifSwipeEnd();
              }}
              style={{
                transform: `translateX(${notifDragX}px)`,
                opacity: Math.max(0.45, 1 - Math.abs(notifDragX) / 360),
                transition: isDraggingNotif
                  ? 'none'
                  : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
              }}
              className="relative w-[88vw] max-w-md bg-[#090E1A] border-l border-[#F5C451]/30 h-full p-5 sm:p-6 flex flex-col justify-between shadow-2xl select-none"
            >
              {/* Left-Edge Visual Touch Drag Pill Affordance */}
              <div
                aria-hidden="true"
                className="absolute left-1.5 top-1/2 -translate-y-1/2 w-1 h-12 rounded-full bg-white/15 pointer-events-none"
              />

              <div className="space-y-4 overflow-y-auto pr-1">
                <div className="flex items-center justify-between pb-4 border-b border-white/10">
                  <div>
                    <p className="text-xs font-mono text-[#F5C451]">SQUAD TELEMETRY ALERTS</p>
                    <h2 className="text-lg font-bold font-display text-white">
                      Notification Centre
                    </h2>
                  </div>
                  <button
                    onClick={() => setShowNotifDrawer(false)}
                    aria-label="Close Notification Centre"
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-[#05080F] border border-white/15 flex items-center justify-center text-[#94A3B8] hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-3.5 rounded-xl bg-[#05080F] border border-[#F5C451]/30 space-y-1">
                  <div className="text-xs font-mono text-[#F5C451]">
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
                        className="p-3.5 rounded-xl bg-[#05080F] border border-white/10 space-y-1"
                      >
                        <div className="flex items-center justify-between text-[11px] font-mono text-[#F5C451]">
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

              <div className="space-y-2 pt-3">
                <button
                  onClick={() => setShowNotifDrawer(false)}
                  className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-[#F5C451] to-[#EAB308] text-xs font-bold text-[#05080F] cursor-pointer"
                >
                  Close Notification Centre
                </button>
                <p className="text-[10px] font-mono text-center text-[#64748B]">
                  Swipe right anywhere on drawer to close →
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Share Squad Invite Link Modal */}
        {showInviteModal && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
            <div className="w-full max-w-md bg-[#090E1A] border border-[#F5C451]/40 rounded-3xl p-5 sm:p-6 space-y-4 sm:space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-3">
                  <BrandLogo size="sm" />
                  <div>
                    <p className="text-[11px] font-mono text-[#F5C451]">PRIVATE SQUAD INVITE</p>
                    <h2 className="text-lg font-bold font-display text-white">
                      Share MA² Invite Link
                    </h2>
                  </div>
                </div>
                <button
                  onClick={() => setShowInviteModal(false)}
                  className="min-h-[38px] min-w-[38px] rounded-xl bg-[#05080F] border border-white/15 flex items-center justify-center text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                Select or enter a private invitation code below. When your friend opens the shared
                link, the invitation code is automatically pre-filled on the login screen.
              </p>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#CBD5E1]">
                  Select Friend Slot Code
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    'ELITE-SQUAD-01',
                    'ELITE-SQUAD-02',
                    'ELITE-SQUAD-03',
                    'ELITE-SQUAD-04',
                  ].map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setSelectedInviteCode(code)}
                      className={`px-3 py-2.5 rounded-xl font-mono text-xs border transition-colors cursor-pointer ${
                        selectedInviteCode === code
                          ? 'bg-[#F5C451]/15 border-[#F5C451] text-[#F5C451] font-bold'
                          : 'bg-[#05080F] border-white/10 text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {code}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                  Or Enter Custom Invite Code
                </label>
                <input
                  type="text"
                  value={selectedInviteCode}
                  onChange={(e) => setSelectedInviteCode(e.target.value.toUpperCase())}
                  maxLength={32}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080F] border border-white/15 font-mono text-xs text-[#F5C451]"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-[#05080F] border border-white/10 space-y-1.5">
                <div className="text-[11px] font-mono text-[#94A3B8]">DIRECT INVITE URL</div>
                <div className="text-xs font-mono text-[#00E5FF] break-all">
                  {`${window.location.origin}/?invite=${encodeURIComponent(
                    selectedInviteCode.trim() || 'ELITE-SQUAD-01'
                  )}`}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const code = selectedInviteCode.trim() || 'ELITE-SQUAD-01';
                    const url = `${window.location.origin}/?invite=${encodeURIComponent(code)}`;
                    navigator.clipboard?.writeText(url);
                    setInviteCopied('link');
                    setTimeout(() => setInviteCopied(null), 2400);
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#F5C451] to-[#EAB308] text-[#05080F] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  {inviteCopied === 'link' ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Link Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copy Invite Link</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const code = selectedInviteCode.trim() || 'ELITE-SQUAD-01';
                    const url = `${window.location.origin}/?invite=${encodeURIComponent(code)}`;
                    const message = `Join our private MA² Elite Study Marathon (Countdown to 3rd March 2027)!\nInvite Code: ${code}\nDirect Link: ${url}`;
                    if (navigator.share) {
                      navigator
                        .share({
                          title: 'MA² Elite Study Marathon Invite',
                          text: message,
                          url,
                        })
                        .catch(() => {});
                    } else {
                      navigator.clipboard?.writeText(message);
                      setInviteCopied('msg');
                      setTimeout(() => setInviteCopied(null), 2400);
                    }
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#00E5FF]/15 border border-[#00E5FF]/40 text-[#00E5FF] hover:bg-[#00E5FF]/25 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  {inviteCopied === 'msg' ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Message Copied!</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-4 h-4" />
                      <span>Share Invite Message</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
