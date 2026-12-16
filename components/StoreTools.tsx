'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Bot, Cpu, Headphones, MessageCircle, Home, LayoutGrid, Send, Compass } from 'lucide-react';
import { Dialog, DialogContent, DialogTrigger } from './ui/primitives';
import { buildWhatsAppUrl, getPhoneHref } from '@/lib/whatsapp';
import type { Store } from '@/lib/types';

const destinations = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/shop', label: 'Shop', icon: LayoutGrid },
  { href: '/builder', label: 'Build a PC', icon: Cpu },
  { href: '/find-my-pc', label: 'Find My PC', icon: Compass },
];
const answers = [
  { match: /order|track|deliver|ship|pickup/i, text: 'Ask the store about delivery or showroom pickup in your quotation.', href: '/quote', action: 'Request a quote' },
  { match: /compatib|build|fit|socket/i, text: 'Start with a part you already have in mind. The builder checks the other parts as you add them and shows the total.', href: '/builder', action: 'Open PC builder' },
  { match: /prebuilt|pre-built|assembled|ready/i, text: 'Browse complete PCs with their parts list, specifications and indicative pricing.', href: '/prebuilts', action: 'See complete PCs' },
  { match: /budget|recommend|choose|gaming|games|price|cost|\d/i, text: 'Tell the PC finder your budget and the games or software you use. It can suggest a build from store inventory.', href: '/find-my-pc', action: 'Find a PC for me' },
  { match: /part|upgrade|graphic|gpu|cpu|ram|ssd/i, text: 'Use the component shop to filter by category, compare options and request current pricing.', href: '/shop', action: 'Browse parts' },
];
type ChatEntry = { question: string; text: string; href?: string; action?: string };

function ShoppingChat() {
  const [chat, setChat] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState('');
  const history = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (history.current) history.current.scrollTop = history.current.scrollHeight;
  }, [chat]);
  function ask(value: string) {
    const question = value.trim();
    if (!question) return;
    const answer = answers.find(item => item.match.test(question));
    setChat(previous => [...previous, { question, text: answer?.text ?? 'I can help with choosing a PC, checking part compatibility, or tracking an order. Which would you like to do?', href: answer?.href, action: answer?.action }]);
    setInput('');
  }
  return <>
    <div ref={history} className="chat-log" role="log" aria-label="Chat messages">
      <p className="chat-reply">What would you like help with?</p>
      {chat.map((entry, i) => <div key={i}>
        <p className="chat-question">{entry.question}</p>
        <p className="chat-reply">{entry.text}{entry.href && <Link href={entry.href}>{entry.action} →</Link>}</p>
      </div>)}
    </div>
    <div className="chat-choices">{['Choose a PC', 'Check compatibility', 'Track an order'].map(label =>
      <button key={label} onClick={() => ask(label)}>{label}</button>)}</div>
    <form className="chat-compose" onSubmit={e => { e.preventDefault(); ask(input); }}>
      <input aria-label="Your question" placeholder="Ask a shopping question…" maxLength={400} value={input} onChange={e => setInput(e.target.value)} />
      <button disabled={!input.trim()} aria-label="Send question"><Send size={18} /></button>
    </form>
  </>;
}

function ContactDesk() {
  const [store, setStore] = useState<Store>();
  const [query, setQuery] = useState('');
  const [preview, setPreview] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/stores', { signal: controller.signal }).then(res => res.json()).then(data => setStore(data.stores?.[0])).catch(() => {});
    return () => controller.abort();
  }, []);
  const phone = getPhoneHref(store?.phone);
  const whatsapp = buildWhatsAppUrl(query.trim() || 'Hello, I have a question about a PC.', store);
  return <div className="contact-desk">
    {phone && <a href={phone}>Call the showroom · {store?.phone}</a>}
    <form onSubmit={event => { event.preventDefault(); setPreview(true); }}>
      <label htmlFor="store-enquiry">Your enquiry</label>
      <textarea id="store-enquiry" required maxLength={800} rows={3} placeholder="Tell us about your build or the part you need…" value={query} onChange={e => { setQuery(e.target.value); setPreview(false); }} />
      {whatsapp ? <a className="desk-action" href={whatsapp} target="_blank" rel="noreferrer">Continue on WhatsApp</a> :
        <button className="desk-action" disabled={!query.trim()}>Preview demo enquiry</button>}
    </form>
    {preview && <p role="status">Demo preview only. Your enquiry has not been sent.<br /><strong>{query}</strong></p>}
  </div>;
}

export function StoreTools({ store }: { store?: Store }) {
  const pathname = usePathname();
  const whatsapp = buildWhatsAppUrl("Hello, I’d like to enquire about a PC quotation.", store);
  const [panel, setPanel] = useState<'chat' | 'contact' | null>(null);
  useEffect(() => setPanel(null), [pathname]);
  return <div className="no-print">
    <nav aria-label="Mobile shopping" className="mobile-dock">
      {destinations.map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}><Icon />{label}</Link>)}
    </nav>
    <div className="help-tools">
      <Link className="help-launch whatsapp-enquiry" aria-label="WhatsApp enquiry"
        href={whatsapp || '/quote'} target={whatsapp ? '_blank' : undefined} rel={whatsapp ? 'noreferrer' : undefined}>
        <MessageCircle size={19} /><span>WhatsApp</span>
      </Link>
      {(['contact', 'chat'] as const).map(kind => <Dialog key={kind} open={panel === kind} onOpenChange={open => setPanel(open ? kind : null)}>
        <DialogTrigger asChild><button className={'help-launch ' + kind} aria-label={kind === 'chat' ? 'Open demo AI help chat' : 'Contact the store'}>
          {kind === 'chat' ? <Bot /> : <Headphones />}<span>{kind === 'chat' ? 'Ask AI' : 'Enquiry'}</span>
        </button></DialogTrigger>
        <DialogContent className="help-panel" title={kind === 'chat' ? 'Shopping assistant' : 'Contact the store'} description={kind === 'chat' ? 'Demo AI chat · automated shopping help' : 'Ask about a part, a build or a delivery.'}>
          {kind === 'chat' ? <ShoppingChat /> : <ContactDesk />}
        </DialogContent>
      </Dialog>)}
    </div>
  </div>;
}
