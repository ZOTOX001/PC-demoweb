'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { ArrowUpRight, ListChecks, MessageSquare, Send } from 'lucide-react';
import { AdvisorForm, AdvisorPhoto } from './AdvisorForm';
import { AdvisorResult, type Advice } from './AdvisorResult';
import { SiteFooter } from './SiteFooter';
import { Button, Textarea } from './ui/primitives';
import type { Preferences, RequestInput } from '@/lib/pcAdvisor';
import type { Store } from '@/lib/types';
import './advisor.css';

type Messages = NonNullable<RequestInput['messages']>;
const initial: Preferences = {
  purpose: 'gaming',
  budgetINR: 85000,
  softwareOrGames: '',
  priority: 'upgradable',
  preferredBrand: 'any',
  needsPeripherals: false,
  timeline: 'Just planning',
};
const examples = [
  'I play Valorant and GTA V. My budget is ₹85,000.',
  'I need a PC for college and coding under ₹60,000.',
  'I edit video in Premiere Pro. I can spend 1.5 lakh.',
];

/** Keep the customer's answers intact when switching modes or revising a match. */
export function AiRecommenderWorkspace({
  store,
  configured,
}: {
  store: Store;
  configured: boolean;
}) {
  const [mode, setMode] = useState<RequestInput['mode']>('guided');
  const [preferences, setPreferences] = useState(initial);
  const [messages, setMessages] = useState<Messages>([]);
  const [draft, setDraft] = useState('');
  const [result, setResult] = useState<Advice | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [source, setSource] = useState<Advice['source']>(configured ? 'gemini' : 'local');
  const editor = useRef<HTMLTextAreaElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLHeadingElement>(null);

  function edit(modeToOpen: RequestInput['mode']) {
    setMode(modeToOpen);
    setError('');
    setResult(null);
    requestAnimationFrame(() => {
      top.current?.focus({ preventScroll: true });
      top.current?.scrollIntoView({ block: 'start' });
    });
  }
  function focusChat() {
    requestAnimationFrame(() => {
      editor.current?.focus({ preventScroll: true });
      editor.current?.scrollIntoView({ block: 'center' });
    });
  }
  async function submit() {
    if (loading) return;
    const content = draft.trim();
    if (mode === 'chat' && !content) return;
    const history: Messages = [...messages, { role: 'user', content }];
    const request: RequestInput =
      mode === 'guided'
        ? { mode, storeSlug: store.slug, guided: preferences }
        : { mode, storeSlug: store.slug, messages: history.slice(-20) };
    setError('');
    setResult(null);
    setLoading(true);
    try {
      const response = await fetch('/api/ai/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(35000),
      });
      const data: Advice & { error?: string } = await response.json();
      if (!response.ok || !Array.isArray(data.options)) {
        setError(data.error || 'We couldn’t check inventory. Please try again.');
        return;
      }
      setSource(data.source);
      if (mode === 'chat') {
        const reply = [
          data.assistantMessage,
          ...(data.followUpQuestions ?? []).filter((q) => !data.assistantMessage.includes(q)),
        ].join(' ');
        setMessages([...history, { role: 'assistant', content: reply.slice(0, 1200) }]);
        setDraft('');
        if (data.needsFollowUp) {
          focusChat();
          return;
        }
      }
      setResult(data);
    } catch {
      setError('Couldn’t reach the store. Your answers are still here. Please try again.');
    } finally {
      setLoading(false);
      requestAnimationFrame(() => {
        if (feedback.current?.textContent) {
          feedback.current.focus({ preventScroll: true });
          if (feedback.current.querySelector('[role=alert]'))
            feedback.current.scrollIntoView({ block: 'center' });
          else top.current?.scrollIntoView({ block: 'start' });
        }
      });
    }
  }
  const offline = source === 'local';
  const heading = (
    <header className="advisor-heading">
      <div>
        <h1 tabIndex={-1} ref={top}>
          Find my PC
        </h1>
        <p>
          Tell us what you do and what you’d like to spend. We’ll suggest a compatible build from the catalogue.
        </p>
      </div>
      <div className="advisor-tabs" role="group" aria-label="How to describe your PC">
        <button
          type="button"
          disabled={loading}
          aria-pressed={mode === 'guided'}
          onClick={() => edit('guided')}
        >
          <ListChecks />
          Guided questions
        </button>
        <button type="button" disabled={loading} aria-pressed={mode === 'chat'} onClick={() => edit('chat')}>
          <MessageSquare />
          Chat
        </button>
      </div>
    </header>
  );
  return (
    <>
      <main className="advisor">
        {(result || mode !== 'guided') && heading}
        {!result && mode === 'guided' && (
          <AdvisorForm
            heading={heading}
            value={preferences}
            onChange={setPreferences}
            loading={loading}
            configured={!offline}
            fee={store.assemblyFee}
            onSubmit={submit}
          />
        )}
        {!result && mode === 'chat' && (
          <div className="advisor-layout">
            <section className="advisor-chat">
              <div className="conversation" role="log" aria-label="Advisor conversation">
                <h2>What do you have in mind?</h2>
                <p>
                  {offline
                    ? 'AI is offline. For a local store match, tell us your main use and budget.'
                    : 'Tell us your main use and budget in your own words. You can edit an example below.'}
                </p>
                {!messages.length && (
                  <div className="advisor-examples">
                    {examples.map((example) => (
                      <button
                        key={example}
                        disabled={loading}
                        onClick={() => {
                          setDraft(example);
                          focusChat();
                        }}
                      >
                        {example}
                        <ArrowUpRight />
                      </button>
                    ))}
                  </div>
                )}
                {messages.map((m, index) => (
                  <div className={'chat-line ' + m.role} key={index}>
                    <small>{m.role === 'user' ? 'You' : 'Advisor'}</small>
                    <p>{m.content}</p>
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit();
                }}
              >
                <Textarea
                  ref={editor}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={1200}
                  aria-label="Your message"
                  placeholder="Describe your PC needs"
                  disabled={loading}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      void submit();
                    }
                  }}
                />
                <div>
                  {messages.length > 0 && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setDraft('');
                        setMessages([]);
                        setError('');
                        focusChat();
                      }}
                    >
                      Start a new chat
                    </button>
                  )}
                  <Button disabled={!draft.trim() || loading} type="submit">
                    {loading ? 'Checking…' : 'Send'}
                    <Send />
                  </Button>
                </div>
              </form>
            </section>
            <aside className="advisor-summary">
              <AdvisorPhoto />
              <div>
                <h2>{offline ? 'Local store matching' : 'Chat with the AI advisor'}</h2>
                <p>
                  {offline
                    ? 'AI is offline. This chat recognizes common uses like gaming or coding and budgets like ₹80,000 or 1 lakh. It can’t check individual game requirements.'
                    : 'Mention the games or software you use. The advisor can ask a follow-up if it needs more detail.'}
                </p>
                <p>Prices include assembly. Monitors and accessories are separate.</p>
                <Button variant="outline" disabled={loading} onClick={() => edit('guided')}>
                  Use guided questions
                </Button>
              </div>
            </aside>
          </div>
        )}
        <div tabIndex={-1} ref={feedback} className="advisor-feedback" aria-live="polite">
          {error && <p role="alert">{error}</p>}
          {result && <AdvisorResult advice={result} store={store} onEdit={() => edit(mode)} />}
        </div>
        <div className="advisor-bottom">
          Already know which parts you want?{' '}
          <Link href="/builder">
            Open PC builder <ArrowUpRight />
          </Link>
        </div>
      </main>
      <SiteFooter store={store} />
    </>
  );
}
