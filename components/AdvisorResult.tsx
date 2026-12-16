import { indicativePrice, estimateTotal, PRICE_NOTICE } from '@/lib/quotation';
import { ContactLink } from './ContactLink';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowRight, Calendar, CheckCircle2, MessageCircle, Phone } from 'lucide-react';
import { Button } from './ui/primitives';
import { QuoteDialog } from './QuoteForm';
import { HardwareImage } from './HardwareImage';
import type { RecommendedOption } from '@/lib/pcAdvisor';
import type { PrebuiltPC, Store } from '@/lib/types';
import { useBuilderStore } from '@/lib/store';
import { CATEGORY_SHORT_LABELS, formatINR, JARGON_GLOSSARY } from '@/lib/format';
import { buildCustomPcQuoteMessage, buildWhatsAppUrl, getPhoneHref } from '@/lib/whatsapp';

export interface Advice {
  source: 'local' | 'gemini';
  budgetINR?: number;
  needsFollowUp: boolean;
  assistantMessage: string;
  followUpQuestions: string[];
  options: RecommendedOption[];
  matchingPrebuilts: PrebuiltPC[];
}

function BuildResult({
  option,
  store,
  budget,
}: {
  option: RecommendedOption;
  store: Store;
  budget: number;
}) {
  const router = useRouter();
  const { loadBuildPreset, setBudget } = useBuilderStore();
  const [booking, setBooking] = useState(false);
  const total = option.totalPrice + store.assemblyFee;
  const quote = buildWhatsAppUrl(
    buildCustomPcQuoteMessage({
      buildName: option.title,
      parts: option.parts,
      assemblyRequested: true,
      assemblyFee: store.assemblyFee,
      grandTotal: total,
    }),
    store
  );
  function customize() {
    loadBuildPreset(store.slug, option.selectedSlots, true);
    setBudget(store.slug, budget);
    router.push('/builder');
  }
  return (
    <article className="advisor-layout advisor-build">
      <div className="advisor-explanation">
        <h2>{option.title}</h2>
        <p>{option.whyItSuitsYou}</p>
        {option.handlesWell.length > 0 && <p>Suggested for {option.handlesWell.join(', ')}</p>}
        {option.tradeoffNote && <p>{option.tradeoffNote}</p>}
        <div className="advisor-parts">
          {option.parts.map((part) => (
            <div key={part.partId}>
              <div className="advisor-thumb">
                <HardwareImage category={part.category} alt="" />
              </div>
              <details>
                <summary>
                  <small>
                    {CATEGORY_SHORT_LABELS[part.category]}
                  </small>
                  {part.name}
                </summary>
                <p>{JARGON_GLOSSARY[part.category]?.summary}</p>
              </details>
              <span>{indicativePrice(part.price)}</span>
            </div>
          ))}
        </div>
      </div>
      <aside className="advisor-summary">
        <div>
          <span className="fit-label">
            <CheckCircle2 />
            Compatibility checked
          </span>
          <h3>{indicativePrice(total)}</h3>
          <p>
            {total === budget
              ? 'Exactly on budget'
              : formatINR(Math.abs(budget - total)) +
                (total > budget ? ' over budget' : ' under budget')}{' '}
            including assembly
          </p>
          <dl>
            <div>
              <dt>Parts</dt>
              <dd>{indicativePrice(option.totalPrice)}</dd>
            </div>
            <div>
              <dt>Assembly</dt>
              <dd>{indicativePrice(store.assemblyFee)}</dd>
            </div>
            <div>
              <dt>Estimated power draw</dt>
              <dd>{option.compatibilityReport.estimatedWattage} W</dd>
            </div>
          </dl>
          {option.compatibilityReport.warnings.map((w) => (
            <p key={w.message}>{w.message}</p>
          ))}
          {option.repairsApplied.length > 0 && (
            <details>
              <summary>Compatibility adjustments</summary>
              {option.repairsApplied.map((note) => (
                <p key={note}>{note}</p>
              ))}
            </details>
          )}
          <Button size="lg" onClick={customize}>
            Customize in PC builder <ArrowRight />
          </Button>
          <Button variant="outline" onClick={() => setBooking(true)}>
            <Calendar />
            Request a Quote
          </Button>
          <div className="advisor-contact">
            <ContactLink href={quote} target="_blank" rel="noreferrer">
              <MessageCircle />
              Get Quote on WhatsApp
            </ContactLink>
            <ContactLink href={getPhoneHref(store.phone)}>
              <Phone />
              Call store
            </ContactLink>
          </div>
        </div>
      </aside>
      <QuoteDialog open={booking} onOpenChange={setBooking} store={store}
        title="Request a Quote"
        lines={[option.title, ...option.parts.map(part => `1 × ${part.name}`),
          `Estimated budget: ${indicativePrice(total)}`, 'Workshop assembly requested']}
        action="Get Quote on WhatsApp"
      />
    </article>
  );
}

export function AdvisorResult({
  advice,
  store,
  onEdit,
}: {
  advice: Advice;
  store: Store;
  onEdit: () => void;
}) {
  return (
    <section className="advisor-result">
      <header>
        <span>
          {advice.source === 'local' ? 'Local store match · No AI used' : 'AI recommendation'}
          {advice.budgetINR ? ' · ' + formatINR(advice.budgetINR) + ' budget' : ''}
        </span>
        <button onClick={onEdit}>Edit request</button>
      </header>
      {advice.assistantMessage && <p>{advice.assistantMessage}</p>}
      {advice.options.map((option) => (
        <BuildResult
          key={option.partIds.join('-')}
          option={option}
          store={store}
          budget={advice.budgetINR ?? option.totalPrice + store.assemblyFee}
        />
      ))}
      {!advice.options.length && (
        <Link className="underline" href="/builder">
          Choose individual parts
        </Link>
      )}
      {advice.matchingPrebuilts.length > 0 && (
        <section className="advisor-alternatives">
          <h2>Ready-made PCs within budget</h2>
          {advice.matchingPrebuilts.map((pb) => (
            <Link key={pb.id} href={'/product/' + pb.id + '?type=prebuilt'}>
              <div>
                {pb.name}
                <p>{pb.description}</p>
              </div>
              <span>{indicativePrice(pb.price)}</span>
              <ArrowRight />
            </Link>
          ))}
        </section>
      )}
    </section>
  );
}
