import React, { useState } from 'react';
import {
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Sparkles,
  Shuffle,
  Flame,
  Plus,
  Quote,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import {
  COMMUNITY_ID,
  db,
  handleFirestoreError,
  OperationType,
  OWNER_EMAIL,
} from '../firebase';
import { auth } from '../firebase';
import { MemberProfile, MotivationalQuote } from '../types';
import { BUILT_IN_TANGLISH_QUOTES } from '../constants/quotes';

interface MassMotivationProps {
  currentMember: MemberProfile;
  quotes: MotivationalQuote[];
}

export const MassMotivation: React.FC<MassMotivationProps> = ({
  currentMember,
  quotes,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<
    'all' | 'daily' | 'exam' | 'comeback' | 'group'
  >('all');
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [newQuoteText, setNewQuoteText] = useState('');
  const [newQuoteCat, setNewQuoteCat] = useState<'daily' | 'exam' | 'comeback' | 'group'>(
    'daily'
  );
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const isOwner =
    currentMember.role === 'owner' ||
    auth.currentUser?.email?.toLowerCase() === OWNER_EMAIL.toLowerCase();

  // Merge built-in quotes with approved Firestore quotes (avoiding duplicates by text)
  const approvedFirestoreQuotes = quotes.filter((q) => q.status === 'approved');
  const existingTexts = new Set(approvedFirestoreQuotes.map((q) => q.text));
  const combinedQuotes = [
    ...approvedFirestoreQuotes.map((q) => ({
      id: q.id,
      text: q.text,
      category: q.category,
      authorName: q.authorName,
      likesCount: q.likesCount,
      fromFirestore: true,
    })),
    ...BUILT_IN_TANGLISH_QUOTES.filter((b) => !existingTexts.has(b.text)).map((b) => ({
      id: b.id,
      text: b.text,
      category: b.category,
      authorName: b.authorName,
      likesCount: 7,
      fromFirestore: false,
    })),
  ];

  const filteredQuotes = combinedQuotes.filter((q) =>
    selectedCategory === 'all' ? true : q.category === selectedCategory
  );

  const currentSpotlight =
    filteredQuotes[spotlightIndex % Math.max(1, filteredQuotes.length)] ||
    combinedQuotes[0];

  const handleRandomQuote = () => {
    if (filteredQuotes.length <= 1) return;
    const nextIdx = (spotlightIndex + 1 + Math.floor(Math.random() * (filteredQuotes.length - 1))) % filteredQuotes.length;
    setSpotlightIndex(nextIdx);
  };

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanText = newQuoteText.trim().slice(0, 320);
    if (cleanText.length < 5) return;

    setSubmitting(true);
    setSubmittedNotice(null);

    try {
      const qId = `qt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const initialStatus = isOwner ? 'approved' : 'pending';
      await setDoc(doc(db, 'quotes', qId), {
        communityId: COMMUNITY_ID,
        text: cleanText,
        category: newQuoteCat,
        authorUid: currentMember.uid,
        authorName: currentMember.username,
        status: initialStatus,
        likesCount: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewQuoteText('');
      setSubmittedNotice(
        isOwner
          ? 'Your Tanglish quote is live in the Mass Motivation Engine!'
          : 'Quote submitted! It will appear once approved by the Owner.'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'quotes');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBoostQuote = async (quoteId: string, currentLikes: number, fromFirestore: boolean) => {
    if (!fromFirestore) return;
    try {
      await updateDoc(doc(db, 'quotes', quoteId), {
        likesCount: currentLikes + 1,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `quotes/${quoteId}`);
    }
  };

  const myPendingQuotes = quotes.filter(
    (q) => q.status === 'pending' && q.authorUid === currentMember.uid
  );

  return (
    <div className="space-y-8">
      {/* Spotlight Hero Stage */}
      <div className="relative rounded-3xl bg-gradient-to-br from-[#0D1326] via-[#131C38] to-[#080D1A] border border-[#1E293B] p-8 md:p-12 overflow-hidden">
        <div className="relative z-10 max-w-3xl space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#F59E0B]">
            <Flame className="w-4 h-4" />
            <span>MASS MOTIVATION ENGINE · ORIGINAL TANGLISH ENERGY</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#00E5FF]">
              {currentSpotlight.category.toUpperCase()} VIBE
            </span>
          </div>

          <blockquote
            className="text-2xl md:text-4xl font-extrabold font-display text-white leading-tight tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            &ldquo;{currentSpotlight.text}&rdquo;
          </blockquote>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <p className="text-xs text-[#94A3B8]">
              Contributed by <span className="text-white font-semibold">{currentSpotlight.authorName}</span>
            </p>

            <button
              onClick={handleRandomQuote}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#00E5FF] text-[#060913] font-bold text-xs hover:bg-[#00E5FF]/90 transition-colors flex items-center gap-2 cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
              <span>Fire Next Mass Quote</span>
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#0D1326] border border-[#1E293B] rounded-2xl">
          {[
            { id: 'all', label: 'All Quotes' },
            { id: 'daily', label: 'Daily Discipline' },
            { id: 'exam', label: 'Special Exam Motivation' },
            { id: 'comeback', label: 'Comeback Strong' },
            { id: 'group', label: 'Squad Unity' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setSelectedCategory(
                  tab.id as 'all' | 'daily' | 'exam' | 'comeback' | 'group'
                );
                setSpotlightIndex(0);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                selectedCategory === tab.id
                  ? 'bg-[#00E5FF] text-[#060913]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 2-Column Layout: Quote Grid + Submit Your Own Tanglish Quote */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredQuotes.map((q) => (
            <div
              key={q.id}
              className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-5 flex flex-col justify-between space-y-4 hover:border-[#334155] transition-colors"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[#F59E0B]">{q.category.toUpperCase()}</span>
                  <Quote className="w-4 h-4 text-[#64748B]" />
                </div>
                <p className="text-base font-bold font-display text-white leading-snug">
                  &ldquo;{q.text}&rdquo;
                </p>
              </div>

              <div className="pt-3 border-t border-[#1E293B] flex items-center justify-between text-xs text-[#94A3B8]">
                <span>By {q.authorName}</span>
                {q.fromFirestore ? (
                  <button
                    onClick={() => handleBoostQuote(q.id, q.likesCount, q.fromFirestore)}
                    className="px-2.5 py-1 rounded-lg bg-[#060913] border border-[#1E293B] hover:border-[#00E5FF] text-[#00E5FF] font-mono flex items-center gap-1 cursor-pointer"
                  >
                    <Flame className="w-3.5 h-3.5 text-[#F59E0B]" />
                    <span>{q.likesCount}</span>
                  </button>
                ) : (
                  <span className="font-mono text-[#64748B]">CORE QUOTE</span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Right Column: Submit Original Tanglish Quote */}
        <div className="lg:col-span-4 space-y-4">
          <form
            onSubmit={handleSubmitQuote}
            className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2 text-xs font-mono text-[#00E5FF]">
              <Sparkles className="w-4 h-4" />
              <span>CONTRIBUTE SQUAD FIRE</span>
            </div>
            <h2 className="text-lg font-bold font-display text-white">
              Submit Original Tanglish Quote
            </h2>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Write an original, high-confidence Tanglish motivational line for the squad. Quotes
              submitted by friends are reviewed by the Owner before publishing.
            </p>

            {submittedNotice && (
              <div className="p-3 rounded-xl bg-[#10B981]/10 border border-[#10B981]/30 text-xs text-[#10B981] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{submittedNotice}</span>
              </div>
            )}

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Category</label>
              <select
                value={newQuoteCat}
                onChange={(e) =>
                  setNewQuoteCat(
                    e.target.value as 'daily' | 'exam' | 'comeback' | 'group'
                  )
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#060913] border border-[#1E293B] text-xs text-white"
              >
                <option value="daily">Daily Discipline</option>
                <option value="exam">Special Exam Motivation</option>
                <option value="comeback">Comeback Motivation</option>
                <option value="group">Group Motivation</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">
                Your Original Tanglish Quote
              </label>
              <textarea
                rows={3}
                required
                minLength={5}
                maxLength={320}
                value={newQuoteText}
                onChange={(e) => setNewQuoteText(e.target.value)}
                placeholder="e.g. Mock test score kammiya irundha feel pannadha, final exam la mass kaatu!"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#060913] border border-[#1E293B] text-xs text-white focus:outline-none focus:border-[#00E5FF]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#00E5FF] text-[#060913] font-bold text-xs hover:bg-[#00E5FF]/90 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{submitting ? 'Submitting...' : 'Submit Quote'}</span>
            </button>
          </form>

          {myPendingQuotes.length > 0 && (
            <div className="bg-[#0D1326] border border-[#1E293B] rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono text-[#F59E0B]">
                <Clock className="w-4 h-4" />
                <span>YOUR PENDING SUBMISSIONS ({myPendingQuotes.length})</span>
              </div>
              {myPendingQuotes.map((pq) => (
                <div
                  key={pq.id}
                  className="p-3 rounded-xl bg-[#060913] border border-[#1E293B] text-xs text-[#CBD5E1]"
                >
                  &ldquo;{pq.text}&rdquo;
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
