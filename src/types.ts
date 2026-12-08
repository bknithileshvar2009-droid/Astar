import { Timestamp } from 'firebase/firestore';

export type MemberRole = 'owner' | 'member';
export type MemberStatus = 'approved' | 'pending' | 'suspended' | 'rejected';

export interface MemberProfile {
  uid: string;
  communityId: 'elite-marathon';
  username: string;
  avatarUrl: string;
  role: MemberRole;
  status: MemberStatus;
  inviteCodeUsed: string;
  totalPoints: number;
  questionsCompleted: number;
  studyHoursTotal: number;
  currentStreak: number;
  longestStreak: number;
  lastReviewDate: string;
  dailyQuestionTarget: number;
  weeklyQuestionTarget: number;
  focusSessionsCompleted: number;
  activeStudySubject: string;
  isStudyingNow: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Invitation {
  code: string;
  communityId: 'elite-marathon';
  invitedName: string;
  status: 'active' | 'used' | 'revoked';
  createdBy: string;
  usedByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MarathonConfig {
  communityId: 'elite-marathon';
  title: string;
  startDate: string;
  endDate: string;
  dailyGoalHours: number;
  dailyGoalQuestions?: number;
  pointMultiplier?: number;
  groupQuestionTarget: number;
  pointsDailyReview: number;
  pointsStudySession: number;
  pointsDailyTarget: number;
  pointsWeeklyTarget: number;
  pointsStreak7: number;
  timezone: string;
  updatedBy: string;
  updatedAt?: Timestamp;
}

export interface TimetableSession {
  id: string;
  communityId: 'elite-marathon';
  date: string;
  subject: string;
  topic: string;
  startTime: string;
  endTime: string;
  description: string;
  assignedTo: string;
  assignedToName: string;
  status: 'pending' | 'completed' | 'missed';
  createdByUid: string;
  createdByName: string;
  lastEditedByUid: string;
  lastEditedByName: string;
  version: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TimetableHistory {
  id: string;
  communityId: 'elite-marathon';
  sessionId: string;
  sessionTopic: string;
  action: 'created' | 'updated' | 'status_changed' | 'deleted';
  editorUid: string;
  editorName: string;
  summary: string;
  createdAt?: Timestamp;
}

export interface DailyReview {
  id: string;
  communityId: 'elite-marathon';
  uid: string;
  username: string;
  avatarUrl: string;
  date: string;
  questionsCompleted: number;
  subjectsStudied: string[];
  studyHours: number;
  completedTimetable: boolean;
  achievements: string;
  tomorrowTarget: string;
  productivityRating: number;
  pointsAwarded: number;
  flaggedByAdmin: boolean;
  createdAt?: Timestamp;
}

export interface PointTransaction {
  id: string;
  communityId: 'elite-marathon';
  uid: string;
  username: string;
  reason: string;
  category:
    | 'daily_review'
    | 'study_session'
    | 'daily_target'
    | 'weekly_target'
    | 'streak_bonus'
    | 'challenge'
    | 'admin_adjustment';
  points: number;
  date: string;
  actorUid: string;
  createdAt?: Timestamp;
}

export interface ActivityEvent {
  id: string;
  communityId: 'elite-marathon';
  uid: string;
  username: string;
  avatarUrl: string;
  type: 'questions' | 'timetable' | 'streak' | 'record' | 'review' | 'challenge' | 'focus';
  message: string;
  pointsEarned: number;
  fireCount: number;
  clapCount: number;
  trophyCount: number;
  motivationCount: number;
  lastReactedByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MotivationalQuote {
  id: string;
  communityId: 'elite-marathon';
  text: string;
  category: 'daily' | 'exam' | 'comeback' | 'group';
  authorUid: string;
  authorName: string;
  status: 'approved' | 'pending';
  likesCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Announcement {
  id: string;
  communityId: 'elite-marathon';
  title: string;
  content: string;
  priority: 'normal' | 'exam' | 'urgent';
  targetMetric: string;
  authorUid: string;
  authorName: string;
  createdAt?: Timestamp;
}

export interface AppNotification {
  id: string;
  communityId: 'elite-marathon';
  targetUid: string;
  type: 'timetable' | 'review' | 'streak' | 'achievement' | 'leaderboard' | 'announcement';
  title: string;
  body: string;
  actorUid: string;
  actorName: string;
  createdAt?: Timestamp;
}

export interface PersonalGoal {
  id: string;
  uid: string;
  title: string;
  category: 'daily' | 'weekly' | 'milestone';
  targetValue: number;
  currentValue: number;
  unit: string;
  dueDate: string;
  completed: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type NavTab =
  | 'dashboard'
  | 'marathon'
  | 'timetable'
  | 'review'
  | 'leaderboard'
  | 'activity'
  | 'motivation'
  | 'analytics'
  | 'focus'
  | 'admin';
