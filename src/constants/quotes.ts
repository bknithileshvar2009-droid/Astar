import { MarathonConfig } from '../types';

export const GENERATED_ASSETS = {
  logoMaSquared: '/src/assets/images/logo_ma_squared_1796693364138.jpg',
  heroCommand: '/src/assets/images/hero_marathon_command_1796657657670.jpg',
  badgeChampion: '/src/assets/images/badge_consistency_champion_1796657660811.jpg',
  badgeFinisher: '/src/assets/images/badge_marathon_finisher_1796657660158.jpg',
  avatarCaptain: '/src/assets/images/avatar_study_captain_1796657665369.jpg',
};

export interface BuiltInQuote {
  id: string;
  text: string;
  category: 'daily' | 'exam' | 'comeback' | 'group';
  authorName: string;
}

export const BUILT_IN_TANGLISH_QUOTES: BuiltInQuote[] = [
  {
    id: 'tq-1',
    text: 'Namma speed mukkiyam illa... namma consistency dhaan mukkiyam!',
    category: 'daily',
    authorName: 'Mass Motivation Engine',
  },
  {
    id: 'tq-2',
    text: 'Innaiku kashtapattu padi, naalaiku result pesattum!',
    category: 'exam',
    authorName: 'Mass Motivation Engine',
  },
  {
    id: 'tq-3',
    text: 'Competition friends kooda illa... namma yesterday version kooda!',
    category: 'daily',
    authorName: 'Mass Motivation Engine',
  },
  {
    id: 'tq-4',
    text: 'Target perusa irundha bayapadadha, daily konjam konjama achieve pannu!',
    category: 'daily',
    authorName: 'Mass Motivation Engine',
  },
  {
    id: 'tq-5',
    text: 'Oru naal miss aanaalum paravala, next day comeback strong ah irukkanum!',
    category: 'comeback',
    authorName: 'Mass Motivation Engine',
  },
  {
    id: 'tq-6',
    text: 'Nambikkai irundha vazhi irukkum! Focus ah vidadha!',
    category: 'exam',
    authorName: 'Mass Motivation Engine',
  },
  {
    id: 'tq-7',
    text: 'All is well! Confidence ah iru, work ah continue pannu!',
    category: 'daily',
    authorName: 'Mass Motivation Engine',
  },
  {
    id: 'tq-8',
    text: 'Namma squad serndhu padicha, entha exam-um namma kaiyila dhaan!',
    category: 'group',
    authorName: 'Mass Motivation Engine',
  },
  {
    id: 'tq-9',
    text: 'Zero distraction, full action — innaiku question target finish pannama thoonga koodadhu!',
    category: 'exam',
    authorName: 'Mass Motivation Engine',
  },
  {
    id: 'tq-10',
    text: 'Failure vandha smile pannu, next mock test la record break pannu!',
    category: 'comeback',
    authorName: 'Mass Motivation Engine',
  },
  {
    id: 'tq-11',
    text: 'Oruத்தன் சோர்ந்து போனா இன்னொருத்தன் தோள் கொடுப்பான் — idhu dhaan Elite Squad!',
    category: 'group',
    authorName: 'Mass Motivation Engine',
  },
];

export const TARGET_EXAM_DATE_ISO = '2027-03-03T23:59:59';
export const TARGET_EXAM_LABEL = '3rd March 2027';

export const DEFAULT_MARATHON_CONFIG: MarathonConfig = {
  communityId: 'elite-marathon',
  title: 'MA² MARATHON — 3RD MARCH 2027',
  startDate: '2026-12-01T00:00:00',
  endDate: TARGET_EXAM_DATE_ISO,
  dailyGoalHours: 6,
  dailyGoalQuestions: 50,
  pointMultiplier: 1,
  groupQuestionTarget: 5000,
  pointsDailyReview: 10,
  pointsStudySession: 15,
  pointsDailyTarget: 25,
  pointsWeeklyTarget: 50,
  pointsStreak7: 30,
  timezone: 'Asia/Kolkata',
  updatedBy: 'system',
};

export function getTodayDateString(timezone = 'Asia/Kolkata'): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(new Date());
  } catch {
    const now = new Date();
    return now.toISOString().slice(0, 10);
  }
}

export function getYesterdayDateString(timezone = 'Asia/Kolkata'): string {
  try {
    const yesterday = new Date(Date.now() - 86400000);
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(yesterday);
  } catch {
    const yesterday = new Date(Date.now() - 86400000);
    return yesterday.toISOString().slice(0, 10);
  }
}

export function getFormattedDayHeader(timezone = 'Asia/Kolkata'): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date());
  } catch {
    return new Date().toDateString();
  }
}

export function getLastNDates(days: number, timezone = 'Asia/Kolkata'): string[] {
  const result: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    try {
      const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
      result.push(formatter.format(d));
    } catch {
      result.push(d.toISOString().slice(0, 10));
    }
  }
  return result;
}
