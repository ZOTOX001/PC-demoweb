'use client';

import { useState, type FormEvent } from 'react';
import { MessageCircle } from 'lucide-react';
import { Button, Dialog, DialogContent, Input, Select } from '@/components/ui/primitives';
import { buildWhatsAppUrl, getPhoneHref, getWhatsAppDigits } from '@/lib/whatsapp';
import { PRICE_NOTICE } from '@/lib/quotation';
import type { Store } from '@/lib/types';

export function QuoteForm({ store, lines, general = false, action = 'Request Quote on WhatsApp' }: {
  store: Store;
  lines: string[];
  general?: boolean;
  action?: string;
}) {
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');
  const [copied, setCopied] = useState(false);
  const configured = Boolean(getWhatsAppDigits(store));
  const phone = getPhoneHref(store.phone);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? '').trim();
    const name = value('name');
    const mobile = value('mobile');
    if (!name || !/^\+?[\d\s().-]+$/.test(mobile) || !/^\d{10,15}$/.test(mobile.replace(/\D/g, ''))) {
      setError('Enter your name and a valid mobile number with 10 to 15 digits.');
      return;
    }
    const message = [
      '*PC quotation request*',
      `Name: ${name}`,
      `Mobile: ${mobile}`,
      '',
      ...lines,
      ...(general ? [
        `Budget: ${value('budget')}`,
        `Usage: ${value('usage')}`,
        `Preferred processor: ${value('processor')}`,
        ...(value('software') ? [`Games or software: ${value('software')}`] : []),
      ] : []),
      ...(value('requirements') ? [`Additional requirements: ${value('requirements')}`] : []),
      '',
      'Please confirm final pricing and availability.',
    ].join('\n');
    const url = buildWhatsAppUrl(message, store);
    if (url) window.location.assign(url);
    else {
      setCopied(false);
      setPreview(message);
    }
  }

  return <form className="quote-form" onSubmit={submit} onChange={() => { setError(''); setPreview(''); }}>
    <div className="quote-fields">
      <label>Customer name<Input name="name" autoComplete="name" maxLength={80} required /></label>
      <label>Mobile number<Input name="mobile" type="tel" autoComplete="tel" maxLength={24} required /></label>
      {general && <>
        <label>Budget range<Select name="budget" defaultValue="" required>
          <option value="" disabled>Select a budget</option>
          <option>Under ₹50,000</option><option>₹50,000–₹75,000</option><option>₹75,000–₹1,00,000</option>
          <option>₹1,00,000–₹1,50,000</option><option>₹1,50,000–₹2,00,000</option><option>Above ₹2,00,000</option>
        </Select></label>
        <label>PC usage<Select name="usage" defaultValue="" required>
          <option value="" disabled>Select a use</option>
          {['Gaming', 'Editing', 'Streaming', 'Workstation', 'Office'].map(use => <option key={use}>{use}</option>)}
        </Select></label>
        <label>Preferred processor<Select name="processor" defaultValue="No Preference">
          <option>No Preference</option><option>Intel</option><option>AMD</option>
        </Select></label>
        <label>Games or software (optional)<Input name="software" maxLength={180} /></label>
      </>}
    </div>
    <label>Additional requirements (optional)<textarea name="requirements" rows={3} maxLength={500} /></label>
    <p className="quote-notice">{PRICE_NOTICE}</p>
    {!configured && <p className="quote-notice">Demo recipient +1 202 555 0142. The message opens as a preview.{phone && <> <a href={phone}>Call the store</a> to request pricing.</>}</p>}
    {error && <p role="alert">{error}</p>}
    <Button type="submit" variant="primary"><MessageCircle size={17} /> {configured ? action : 'Preview WhatsApp Quote'}</Button>
    {preview && <section className="grid gap-2" aria-label="Demo WhatsApp message">
      <p role="status">Demo quotation ready. No message was sent.</p>
      <textarea aria-label="Generated quotation message" readOnly rows={6} value={preview} onFocus={event => event.currentTarget.select()} />
      <Button type="button" variant="outline" onClick={async () => {
        try {
          await navigator.clipboard.writeText(preview);
          setCopied(true);
        } catch {
          setError('Select the message to copy it manually.');
        }
      }}>{copied ? 'Copied' : 'Copy quotation'}</Button>
    </section>}
  </form>;
}

export function QuoteDialog({ open, onOpenChange, store, title, lines, action }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  store: Store;
  title: string;
  lines: string[];
  action?: string;
}) {
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent title={title} description="The store confirms final pricing and availability on WhatsApp." className="quote-dialog light-workspace-dialog">
      <ul className="quote-lines">{lines.map((line, index) => <li key={index}>{line}</li>)}</ul>
      <QuoteForm store={store} lines={lines} action={action} />
    </DialogContent>
  </Dialog>;
}
