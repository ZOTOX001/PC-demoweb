import { QuoteForm } from '@/components/QuoteForm';
import { SiteFooter } from '@/components/SiteFooter';
import { notFound } from 'next/navigation';
import { getPrimaryStore } from '@/lib/db';
import { getWhatsAppDigits } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Request a Quote | Brand Name' };

export default function QuotePage() {
  const store = getPrimaryStore();
  if (!store) notFound();
  const demo = !getWhatsAppDigits(store);
  return <>
    <main className="shell retail-catalog quote-page">
      <header className="workspace-heading quote-page-heading">
        <h1>Request a Quote</h1>
        <p>Tell us what you want to build and what you’d like to spend.</p>
      </header>
      <div className="quote-page-layout">
        <section className="quote-page-details" aria-labelledby="quote-details-title">
          <h2 id="quote-details-title">Your PC requirements</h2>
          <QuoteForm store={store} lines={[]} general />
        </section>
        <aside className="quote-page-next" aria-labelledby="quote-next-title">
          <div className="quote-page-photo" aria-hidden="true" />
          <div>
            <h2 id="quote-next-title">What happens next</h2>
            <p>{demo
              ? 'Review and copy a sample WhatsApp message with your requirements.'
              : 'Review the prefilled message in WhatsApp and send it when you’re ready. The store will confirm price, availability, and delivery.'}</p>
          </div>
        </aside>
      </div>
    </main>
    <SiteFooter store={store} />
  </>;
}
