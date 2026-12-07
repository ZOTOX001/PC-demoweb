'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Cpu,
  HelpCircle,
  MessageSquare,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { StoreSubnav } from '@/components/StoreSubnav';
import {
  Button,
  Dialog,
  DialogContent,
  Input,
  Select,
  SimpleTooltip,
  Textarea,
} from '@/components/ui/primitives';
import { CATEGORY_SHORT_LABELS, formatINR, JARGON_GLOSSARY } from '@/lib/format';
import { authHeaders, useAuthStore, useBuilderStore } from '@/lib/store';
import { BuildPartsSelection, PrebuiltPC, Store } from '@/lib/types';

interface RecommendedOption {
  tier: string;
  title: string;
  partIds: string[];
  selectedSlots: BuildPartsSelection;
  parts: {
    partId: string;
    category: string;
    name: string;
    brand: string;
    price: number;
    stockQty: number;
  }[];
  totalPrice: number;
  whyItSuitsYou: string;
  handlesWell: string[];
  tradeoffNote: string;
  compatibilityReport: {
    canCheckout: boolean;
    estimatedWattage: number;
    recommendedPsuWatts: number;
    warnings: { message: string }[];
  };
  capabilities: {
    performanceScore: number;
    performanceTier: string;
  };
  repairsApplied: string[];
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const STARTER_PROMPTS = [
  "I'm a 12th-grade student, need a PC for coding and some Valorant, budget 50k",
  'Video editing in Premiere Pro and 1440p AAA gaming, budget ₹1.4 lakh, prefer NVIDIA',
  'Compact quiet workstation for local AI models & Blender 3D under ₹2.2 lakh',
];

export function AiRecommenderWorkspace({ store }: { store: Store }) {
  const router = useRouter();
  const { user, openAuthModal } = useAuthStore();
  const { loadBuildPreset } = useBuilderStore();

  const [mode, setMode] = useState<'guided' | 'chat'>('guided');
  const [loading, setLoading] = useState(false);

  // Guided Form State
  const [purpose, setPurpose] = useState<'gaming' | 'study' | 'office' | 'editing' | 'coding' | 'ai_ml' | 'mixed'>('gaming');
  const [softwareOrGames, setSoftwareOrGames] = useState('Valorant, GTA V, VS Code');
  const [budgetINR, setBudgetINR] = useState(85000);
  const [preferredBrand, setPreferredBrand] = useState<'any' | 'amd' | 'intel' | 'nvidia'>('any');
  const [needsPeripherals, setNeedsPeripherals] = useState(false);
  const [priority, setPriority] = useState<'upgradable' | 'compact'>('upgradable');
  const [timeline, setTimeline] = useState('This week');

  // Chat Mode State
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [followUpQuestions, setFollowUpQuestions] = useState<string[]>([]);

  // Results State
  const [assistantSummary, setAssistantSummary] = useState('');
  const [options, setOptions] = useState<RecommendedOption[]>([]);
  const [matchingPrebuilts, setMatchingPrebuilts] = useState<PrebuiltPC[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const resultsAnchorRef = useRef<HTMLDivElement | null>(null);

  // Quick Booking Modal
  const [bookingOption, setBookingOption] = useState<RecommendedOption | null>(null);
  const [bookingDate, setBookingDate] = useState(() =>
    new Date(Date.now() + 86400_000 * 3).toISOString().slice(0, 10)
  );
  const [bookingNotes, setBookingNotes] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);

  function scrollToResults() {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() => {
      resultsAnchorRef.current?.scrollIntoView({
        behavior: prefersReduced ? 'auto' : 'smooth',
        block: 'start',
      });
    });
  }

  async function executeGuidedRecommend() {
    setLoading(true);
    setErrorMsg('');
    scrollToResults();
    try {
      const res = await fetch('/api/ai/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeSlug: store.slug,
          mode: 'guided',
          guided: {
            purpose,
            softwareOrGames,
            budgetINR,
            preferredBrand,
            needsPeripherals,
            priority,
            timeline,
          },
        }),
      });
      const rawText = await res.text();
      let data: {
        error?: string;
        assistantMessage?: string;
        options?: RecommendedOption[];
        matchingPrebuilts?: PrebuiltPC[];
      } = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = { error: `Server returned status ${res.status}. Please try again.` };
      }
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not generate a PC recommendation right now.');
        toast.error(data.error || 'Recommendation failed');
        scrollToResults();
        return;
      }
      const nextOptions = data.options || [];
      if (nextOptions.length === 0) {
        setErrorMsg(
          'No compatible in-stock PC was returned for that request. Please try again or adjust your budget.'
        );
        toast.error('No verified build returned');
        scrollToResults();
        return;
      }
      setAssistantSummary(data.assistantMessage || '');
      setOptions(nextOptions);
      setMatchingPrebuilts(data.matchingPrebuilts || []);
      toast.success(
        nextOptions.length === 1
          ? 'Your compatibility-verified PC is ready'
          : `Found ${nextOptions.length} compatibility-verified builds`
      );
      scrollToResults();
    } catch {
      setErrorMsg('Connection interrupted while generating your PC. Please try again.');
      toast.error('Connection interrupted');
      scrollToResults();
    } finally {
      setLoading(false);
    }
  }

  async function runGuidedRecommend(e: React.FormEvent) {
    e.preventDefault();
    await executeGuidedRecommend();
  }

  async function sendChatMessage(textOverride?: string, resendHistory?: ChatMessage[]) {
    let nextMessages: ChatMessage[];
    if (resendHistory) {
      nextMessages = resendHistory;
    } else {
      const text = (textOverride ?? chatInput).trim();
      if (!text) return;
      nextMessages = [...messages, { role: 'user', content: text }];
      setMessages(nextMessages);
      setChatInput('');
    }
    setLoading(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/ai/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeSlug: store.slug,
          mode: 'chat',
          messages: nextMessages,
        }),
      });
      const rawText = await res.text();
      let data: {
        error?: string;
        assistantMessage?: string;
        followUpQuestions?: string[];
        needsFollowUp?: boolean;
        options?: RecommendedOption[];
        matchingPrebuilts?: PrebuiltPC[];
      } = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = { error: `Server returned status ${res.status}. Please try again.` };
      }
      if (!res.ok) {
        setErrorMsg(data.error || 'Advisor service error');
        toast.error(data.error || 'Advisor error');
        scrollToResults();
        return;
      }
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data.assistantMessage || 'Here is my recommendation:' },
      ]);
      setFollowUpQuestions(data.followUpQuestions || []);
      if (!data.needsFollowUp) {
        const nextOptions = data.options || [];
        if (nextOptions.length === 0) {
          setErrorMsg(
            'No compatible in-stock PC was returned for that request. Please try again.'
          );
          scrollToResults();
          return;
        }
        setAssistantSummary(data.assistantMessage || '');
        setOptions(nextOptions);
        setMatchingPrebuilts(data.matchingPrebuilts || []);
        scrollToResults();
      }
    } catch {
      setErrorMsg('Connection interrupted while contacting the advisor. Please try again.');
      scrollToResults();
    } finally {
      setLoading(false);
    }
  }

  function handleCustomizeInBuilder(opt: RecommendedOption) {
    loadBuildPreset(store.slug, opt.selectedSlots, true);
    toast.success(`Loaded "${opt.title}" into PC Builder`);
    router.push(`/store/${store.slug}/builder`);
  }

  async function submitBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !bookingOption) {
      openAuthModal('login');
      return;
    }
    setBookingBusy(true);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          storeId: store.id,
          customerName: user.name,
          customerPhone: user.phone,
          customerEmail: user.email,
          buildSummary: `${bookingOption.title} (${bookingOption.tier}) — ${bookingOption.parts.length} parts`,
          partIds: bookingOption.partIds,
          estimatedTotal: bookingOption.totalPrice + store.assemblyFee,
          preferredDate: bookingDate,
          notes: bookingNotes || 'Recommended via GamingPcWala Finder',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Booking failed');
        return;
      }
      setBookingOption(null);
      toast.success(`Booked ${data.booking.bookingNumber} for ${bookingDate}`);
      router.push('/account');
    } finally {
      setBookingBusy(false);
    }
  }

  return (
    <div>
      <StoreSubnav store={store} />

      <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#22252C] pb-5">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8E94A0]">
              Guided Hardware Advisor · Live Inventory at {store.name}
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F1F3F5] sm:text-3xl">
              Find My PC
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[#9A9FA8]">
              Tell us what you play, study, or create. Every recommendation is picked strictly from{' '}
              {store.name}&apos;s live in-stock parts, checked by our compatibility engine, and
              priced with real store rates.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-[#22252C] bg-[#131417] p-1">
            <button
              type="button"
              onClick={() => setMode('guided')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                mode === 'guided'
                  ? 'bg-[#F1F3F5] text-[#0B0B0D]'
                  : 'text-[#9A9FA8] hover:text-[#F1F3F5]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Guided Form
            </button>
            <button
              type="button"
              onClick={() => setMode('chat')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                mode === 'chat'
                  ? 'bg-[#F1F3F5] text-[#0B0B0D]'
                  : 'text-[#9A9FA8] hover:text-[#F1F3F5]'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Free-Text Chat
            </button>
          </div>
        </div>

        {/* Input Section */}
        <section className="mt-7">
          {mode === 'guided' ? (
            <form
              onSubmit={runGuidedRecommend}
              className="rounded-xl border border-[#22252C] bg-[#131417] p-6 sm:p-8 space-y-6"
            >
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#D4D7DD]">
                    1. Primary Purpose
                  </label>
                  <Select
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value as typeof purpose)}
                  >
                    <option value="gaming">Gaming</option>
                    <option value="study">School / College Study</option>
                    <option value="coding">Programming & Software Dev</option>
                    <option value="editing">Video / Photo Editing</option>
                    <option value="office">Office & Multitasking</option>
                    <option value="ai_ml">AI / ML & 3D Rendering</option>
                    <option value="mixed">Mixed (Work + Gaming)</option>
                  </Select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#D4D7DD]">
                    2. Games or Software You Use
                  </label>
                  <Input
                    value={softwareOrGames}
                    onChange={(e) => setSoftwareOrGames(e.target.value)}
                    placeholder="e.g. Valorant, VS Code, Premiere Pro, Blender"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#D4D7DD]">
                      3. Budget Target (INR)
                    </label>
                    <span className="font-mono text-sm font-bold tabular-nums text-[#EF4444]">
                      {formatINR(budgetINR)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={35000}
                    max={350000}
                    step={5000}
                    value={budgetINR}
                    onChange={(e) => setBudgetINR(Number(e.target.value))}
                    className="mt-2 w-full accent-[#C81E2B] cursor-pointer"
                  />
                  <div className="mt-1 flex justify-between font-mono text-[11px] text-[#8E94A0]">
                    <span>₹35k</span>
                    <span>₹1.5L</span>
                    <span>₹3.5L</span>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#D4D7DD]">
                    4. Preferred Brand (Optional)
                  </label>
                  <Select
                    value={preferredBrand}
                    onChange={(e) => setPreferredBrand(e.target.value as typeof preferredBrand)}
                  >
                    <option value="any">No Preference (Best Value)</option>
                    <option value="amd">AMD Processors / GPUs</option>
                    <option value="intel">Intel Processors</option>
                    <option value="nvidia">NVIDIA GeForce RTX GPUs</option>
                  </Select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#D4D7DD]">
                    5. Size vs. Upgradability
                  </label>
                  <Select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as typeof priority)}
                  >
                    <option value="upgradable">Easy Future Upgrades (Mid-Tower)</option>
                    <option value="compact">Compact Desk Footprint (mATX / ITX)</option>
                  </Select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#D4D7DD]">
                    6. Timeline & Peripherals
                  </label>
                  <div className="flex items-center gap-3">
                    <Select
                      value={timeline}
                      onChange={(e) => setTimeline(e.target.value)}
                      className="flex-1"
                    >
                      <option value="This week">Buying this week</option>
                      <option value="This month">Within a month</option>
                      <option value="Just planning">Just planning</option>
                    </Select>
                    <label className="flex items-center gap-1.5 text-xs text-[#D4D7DD] whitespace-nowrap cursor-pointer">
                      <input
                        type="checkbox"
                        checked={needsPeripherals}
                        onChange={(e) => setNeedsPeripherals(e.target.checked)}
                        className="h-4 w-4 rounded accent-[#C81E2B]"
                      />
                      Monitor too
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex justify-end border-t border-[#22252C] pt-5">
                <Button type="submit" size="lg" disabled={loading}>
                  <Cpu className="h-4 w-4" />
                  {loading ? 'Finding Best Compatible PC...' : 'Generate Verified PC'}
                </Button>
              </div>
            </form>
          ) : (
            <div className="rounded-xl border border-[#22252C] bg-[#131417] p-6 space-y-4">
              {messages.length === 0 ? (
                <div className="space-y-3">
                  <p className="text-sm font-medium text-[#F1F3F5]">
                    Describe what you need in plain words—no specs required:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => sendChatMessage(prompt)}
                        className="rounded-lg border border-[#262930] bg-[#101114] px-3.5 py-2 text-left text-xs text-[#D4D7DD] transition-colors hover:border-[#C81E2B] hover:bg-[#1A1C21] cursor-pointer"
                      >
                        &ldquo;{prompt}&rdquo;
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                  {messages.map((m, i) => (
                    <div
                      key={i}
                      className={`rounded-xl p-3.5 text-sm ${
                        m.role === 'user'
                          ? 'ml-auto max-w-2xl bg-[#C81E2B] text-white'
                          : 'mr-auto max-w-2xl border border-[#262930] bg-[#101114] text-[#D4D7DD]'
                      }`}
                    >
                      {m.content}
                    </div>
                  ))}
                  {followUpQuestions.length > 0 && (
                    <div className="mr-auto max-w-2xl rounded-xl border border-[#C81E2B]/40 bg-[#C81E2B]/10 p-3.5 text-xs text-[#F1F3F5]">
                      <p className="font-semibold">Quick follow-up:</p>
                      <ul className="mt-1 space-y-1 text-[#D4D7DD]">
                        {followUpQuestions.map((q, idx) => (
                          <li key={idx}>· {q}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendChatMessage();
                }}
                className="flex gap-2 border-t border-[#22252C] pt-4"
              >
                <Input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="e.g. I'm a college student doing Python, Docker and CS2, budget 75k..."
                  disabled={loading}
                />
                <Button type="submit" disabled={loading || !chatInput.trim()}>
                  <Send className="h-4 w-4" />
                  {loading ? 'Thinking...' : 'Ask'}
                </Button>
              </form>
            </div>
          )}
        </section>

        {/* Auto-scroll anchor for loading, errors, and recommendation spotlight */}
        <div ref={resultsAnchorRef} className="scroll-mt-24" />

        {errorMsg && (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#C81E2B]/50 bg-[#C81E2B]/10 p-5 text-sm text-[#F87171]">
            <p className="flex-1">{errorMsg}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => {
                if (mode === 'guided') {
                  void executeGuidedRecommend();
                } else if (messages.length > 0) {
                  void sendChatMessage(undefined, messages);
                }
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Try Again
            </Button>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && (
          <div className="mt-8 rounded-xl border border-[#22252C] bg-[#131417] p-6 sm:p-8">
            <div className="flex items-center justify-between border-b border-[#22252C] pb-4">
              <div className="space-y-2">
                <div className="h-3 w-44 animate-pulse rounded bg-[#22252C]" />
                <div className="h-6 w-72 animate-pulse rounded bg-[#22252C]" />
              </div>
              <span className="text-xs font-medium text-[#9A9FA8]">
                Matching live stock at {store.name}...
              </span>
            </div>
            <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <div className="h-10 w-44 animate-pulse rounded bg-[#22252C]" />
                <div className="h-20 w-full animate-pulse rounded bg-[#1A1C21]" />
                <div className="h-10 w-full animate-pulse rounded bg-[#22252C]" />
              </div>
              <div className="space-y-3 lg:col-span-7">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="h-9 w-full animate-pulse rounded bg-[#1A1C21]" />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Verified Recommendations */}
        {!loading && options.length > 0 && (
          <section className="mt-8 space-y-8">
            {assistantSummary && (
              <div className="rounded-xl border border-[#22252C] bg-[#131417] px-5 py-4 text-sm text-[#D4D7DD]">
                {assistantSummary}
              </div>
            )}

            {options.length === 1 ? (
              (() => {
                const opt = options[0];
                return (
                  <article className="rounded-xl border border-[#22252C] bg-[#131417] p-6 sm:p-8">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#22252C] pb-4 text-xs">
                      <div className="flex items-center gap-2 text-[#8E94A0]">
                        <span className="font-mono font-semibold uppercase tracking-wider text-[#EF4444]">
                          {opt.tier}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{opt.parts.length} in-stock parts at {store.name}</span>
                      </div>
                      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" />
                        Verified Compatible
                      </span>
                    </div>

                    <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
                      {/* Left column: Summary, fit explanation, price, and primary CTAs */}
                      <div className="flex flex-col justify-between space-y-6 lg:col-span-5 lg:border-r lg:border-[#22252C] lg:pr-8">
                        <div className="space-y-5">
                          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F1F3F5] text-balance">
                            {opt.title}
                          </h2>

                          <div className="flex flex-wrap items-baseline justify-between gap-3 border-y border-[#22252C] py-4">
                            <div>
                              <p className="text-xs text-[#8E94A0]">Live store hardware total</p>
                              <p className="mt-0.5 font-mono text-3xl font-bold tabular-nums text-[#F1F3F5]">
                                {formatINR(opt.totalPrice)}
                              </p>
                            </div>
                            <div className="text-right font-mono text-xs tabular-nums text-[#9A9FA8]">
                              <p>~{opt.compatibilityReport.estimatedWattage}W load</p>
                              <p className="mt-0.5">
                                Score {opt.capabilities.performanceScore}/100
                              </p>
                            </div>
                          </div>

                          <div className="space-y-4">
                            <div>
                              <p className="text-xs font-semibold text-[#F1F3F5]">
                                Why this PC suits you
                              </p>
                              <p className="mt-1.5 text-sm leading-relaxed text-[#9A9FA8]">
                                {opt.whyItSuitsYou}
                              </p>
                            </div>

                            {opt.handlesWell.length > 0 && (
                              <div>
                                <p className="text-xs font-semibold text-[#F1F3F5]">
                                  Handles smoothly
                                </p>
                                <p className="mt-1 text-sm text-[#D4D7DD]">
                                  {opt.handlesWell.join(' · ')}
                                </p>
                              </div>
                            )}

                            {opt.tradeoffNote && (
                              <div>
                                <p className="text-xs font-semibold text-[#F1F3F5]">Good to know</p>
                                <p className="mt-1 text-xs leading-relaxed text-[#8E94A0]">
                                  {opt.tradeoffNote}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="space-y-2.5 border-t border-[#22252C] pt-5">
                          <Button
                            variant="primary"
                            size="lg"
                            className="w-full"
                            onClick={() => handleCustomizeInBuilder(opt)}
                          >
                            <Wrench className="h-4 w-4" />
                            Customize in Builder
                          </Button>
                          <Button
                            variant="outline"
                            size="lg"
                            className="w-full"
                            onClick={() => {
                              if (!user) {
                                openAuthModal('login');
                                toast.info('Sign in to book this build for store pickup');
                                return;
                              }
                              setBookingOption(opt);
                            }}
                          >
                            <Calendar className="h-4 w-4" />
                            Book This Build
                          </Button>
                        </div>
                      </div>

                      {/* Right column: Full itemized in-stock parts breakdown */}
                      <div className="lg:col-span-7">
                        <div className="flex items-center justify-between gap-2 pb-3">
                          <h3 className="text-xs font-semibold text-[#D4D7DD]">
                            Included In-Stock Parts (hover ? to learn)
                          </h3>
                          <span className="font-mono text-xs tabular-nums text-[#8E94A0]">
                            Store Assembly +{formatINR(store.assemblyFee)} optional
                          </span>
                        </div>

                        <div className="divide-y divide-[#22252C] border-t border-[#22252C]">
                          {opt.parts.map((part) => {
                            const glossary = JARGON_GLOSSARY[part.category];
                            return (
                              <div
                                key={part.partId}
                                className="flex items-center justify-between gap-4 py-3 text-sm"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 text-xs text-[#8E94A0]">
                                    <span className="font-mono text-[11px] font-medium text-[#9A9FA8]">
                                      {CATEGORY_SHORT_LABELS[part.category]}
                                    </span>
                                    {glossary && (
                                      <SimpleTooltip
                                        trigger={
                                          <button
                                            type="button"
                                            aria-label={`Explain ${glossary.title}`}
                                            className="text-[#8E94A0] hover:text-[#EF4444] cursor-pointer transition-colors"
                                          >
                                            <HelpCircle className="h-3.5 w-3.5" />
                                          </button>
                                        }
                                        content={
                                          <div>
                                            <p className="font-semibold text-[#F1F3F5]">{glossary.title}</p>
                                            <p className="mt-0.5 text-[#D4D7DD]">
                                              {glossary.summary}
                                            </p>
                                          </div>
                                        }
                                      />
                                    )}
                                    <span aria-hidden="true">·</span>
                                    <span>{part.brand}</span>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-emerald-400">{part.stockQty} in stock</span>
                                  </div>
                                  <p className="mt-0.5 truncate font-medium text-[#F1F3F5]">
                                    {part.name}
                                  </p>
                                </div>
                                <span className="font-mono text-sm font-semibold tabular-nums text-[#F1F3F5] shrink-0">
                                  {formatINR(part.price)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })()
            ) : (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {options.map((opt, idx) => (
                  <div
                    key={`${opt.tier}-${idx}`}
                    className="flex flex-col justify-between rounded-xl border border-[#22252C] bg-[#131417] p-6"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold uppercase tracking-wider text-[#EF4444]">
                          {opt.tier}
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Verified Compatible
                        </span>
                      </div>

                      <h2 className="mt-1.5 font-display text-xl font-bold text-[#F1F3F5]">
                        {opt.title}
                      </h2>

                      <div className="mt-3 flex items-baseline justify-between border-y border-[#22252C] py-3">
                        <span className="font-mono text-2xl font-bold tabular-nums text-[#F1F3F5]">
                          {formatINR(opt.totalPrice)}
                        </span>
                        <span className="font-mono text-xs tabular-nums text-[#8E94A0]">
                          ~{opt.compatibilityReport.estimatedWattage}W · Score{' '}
                          {opt.capabilities.performanceScore}/100
                        </span>
                      </div>

                      <div className="mt-4 space-y-3">
                        <div>
                          <p className="text-xs font-semibold text-[#F1F3F5]">Why this suits you</p>
                          <p className="mt-1 text-xs leading-relaxed text-[#9A9FA8]">
                            {opt.whyItSuitsYou}
                          </p>
                        </div>

                        {opt.handlesWell.length > 0 && (
                          <div>
                            <p className="text-xs font-semibold text-[#F1F3F5]">Handles smoothly</p>
                            <p className="mt-1 text-xs text-[#D4D7DD]">
                              {opt.handlesWell.join(' · ')}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Itemized Parts with Beginner Jargon Tooltips */}
                      <div className="mt-5 border-t border-[#22252C] pt-4">
                        <p className="mb-2 text-xs font-semibold text-[#D4D7DD]">
                          Included In-Stock Parts (hover ? to learn)
                        </p>
                        <div className="space-y-2">
                          {opt.parts.map((part) => {
                            const glossary = JARGON_GLOSSARY[part.category];
                            return (
                              <div
                                key={part.partId}
                                className="flex items-start justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0 flex-1">
                                  <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-[#8E94A0]">
                                    {CATEGORY_SHORT_LABELS[part.category]}
                                    {glossary && (
                                      <SimpleTooltip
                                        trigger={
                                          <button
                                            type="button"
                                            aria-label={`Explain ${glossary.title}`}
                                            className="text-[#8E94A0] hover:text-[#EF4444] cursor-pointer"
                                          >
                                            <HelpCircle className="h-3 w-3" />
                                          </button>
                                        }
                                        content={
                                          <div>
                                            <p className="font-semibold text-[#F1F3F5]">{glossary.title}</p>
                                            <p className="mt-0.5 text-[#D4D7DD]">
                                              {glossary.summary}
                                            </p>
                                          </div>
                                        }
                                      />
                                    )}
                                  </span>
                                  <p className="truncate font-medium text-[#F1F3F5]">{part.name}</p>
                                </div>
                                <span className="font-mono tabular-nums text-[#D4D7DD] shrink-0">
                                  {formatINR(part.price)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 space-y-2 border-t border-[#22252C] pt-4">
                      <Button
                        variant="primary"
                        className="w-full"
                        onClick={() => handleCustomizeInBuilder(opt)}
                      >
                        <Wrench className="h-4 w-4" />
                        Customize in Builder
                      </Button>
                      <Button
                        variant="outline"
                        className="w-full"
                        onClick={() => {
                          if (!user) {
                            openAuthModal('login');
                            toast.info('Sign in to book this build for store pickup');
                            return;
                          }
                          setBookingOption(opt);
                        }}
                      >
                        <Calendar className="h-4 w-4" />
                        Book This Build
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Matching Store Prebuilt PCs */}
            {matchingPrebuilts.length > 0 && (
              <div className="border-t border-[#22252C] pt-8">
                <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">
                  Ready-to-Pick-Up Prebuilt PCs at {store.name} Within Budget
                </h2>
                <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2">
                  {matchingPrebuilts.map((pb) => (
                    <div
                      key={pb.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#22252C] bg-[#131417] p-5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-[11px] uppercase tracking-wider text-[#8E94A0]">
                          Readymade PC · {pb.useCaseTags.join(' / ')}
                        </p>
                        <h3 className="mt-1 font-display text-base font-semibold text-[#F1F3F5]">
                          {pb.name}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs text-[#9A9FA8]">{pb.description}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-lg font-bold tabular-nums text-[#F1F3F5]">
                          {formatINR(pb.price)}
                        </p>
                        <Link
                          href={`/store/${store.slug}/product/${pb.id}?type=prebuilt`}
                          className="mt-2 inline-block"
                        >
                          <Button size="sm" variant="dark">
                            View Prebuilt
                          </Button>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Booking Modal for Recommended Build */}
        <Dialog open={bookingOption !== null} onOpenChange={(o) => !o && setBookingOption(null)}>
          <DialogContent
            title={`Book ${bookingOption?.title || 'Build'} at ${store.name}`}
            description="Reserve all parts in stock and schedule store assembly pickup."
          >
            <form onSubmit={submitBooking} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                  Preferred Pickup Date
                </label>
                <Input
                  type="date"
                  required
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Notes</label>
                <Textarea
                  value={bookingNotes}
                  onChange={(e) => setBookingNotes(e.target.value)}
                  placeholder="Any software preferences or pickup timing..."
                />
              </div>
              {bookingOption && (
                <div className="rounded-lg border border-[#22252C] bg-[#101114] p-3 text-xs text-[#9A9FA8]">
                  Parts: {formatINR(bookingOption.totalPrice)} + Assembly{' '}
                  {formatINR(store.assemblyFee)} ={' '}
                  <strong className="font-mono text-[#F1F3F5]">
                    {formatINR(bookingOption.totalPrice + store.assemblyFee)}
                  </strong>
                </div>
              )}
              <Button type="submit" className="w-full" disabled={bookingBusy}>
                {bookingBusy ? 'Booking...' : 'Confirm Store Booking'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}
