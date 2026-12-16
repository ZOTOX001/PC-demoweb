'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const interval = 3200;
const features = [
  { label: 'PC builder', title: 'Build a compatible PC.', description: 'Choose your first part. See which components fit and what the full build costs.', action: 'Try the builder', href: '/builder', photo: '/photos/graphics-card.jpg' },
  { label: 'PC finder', title: 'Find a PC for your budget.', description: 'Pick your games, your workload and your budget to get a suggested setup.', action: 'Try the PC finder', href: '/find-my-pc', photo: '/photos/gaming-room.jpg' },
  { label: 'Parts shop', title: 'Compare your upgrades.', description: 'Browse catalogue hardware, compare specifications and add your pick to your quote basket.', action: 'Explore components', href: '/shop', photo: '/photos/desktop.jpg' },
];

export function StorePromotions() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(true);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const feature = features[index];
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPaused(preference.matches);
    sync();
    preference.addEventListener('change', sync);
    return () => preference.removeEventListener('change', sync);
  }, []);
  const moving = !paused;
  useEffect(() => {
    if (!moving) return;
    const timer = setInterval(() => setIndex(n => (n + 1) % features.length), interval);
    return () => clearInterval(timer);
  }, [moving]);
  function select(n: number) {
    setPaused(true);
    setIndex((n + features.length) % features.length);
  }
  return <>
    <section className="feature-stage demo-stage" aria-label="Store feature tour" aria-roledescription="carousel"
    onFocusCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(true); }}
    onTouchStart={event => { const point = event.touches[0]; touch.current = { x: point.clientX, y: point.clientY }; }}
    onTouchEnd={event => {
      if (!touch.current) return;
      const point = event.changedTouches[0];
      const dx = point.clientX - touch.current.x;
      if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(point.clientY - touch.current.y) * 1.5) select(index + (dx < 0 ? 1 : -1));
      touch.current = null;
    }}>
    <div className="stage-photos" aria-hidden="true">
      <div style={{ transform: 'translateX(-' + index * 100 + '%)' }}>
        {features.map((item, i) => <div key={item.href}><Image src={item.photo} fill priority={i === 0} alt="" sizes="(max-width:760px) 100vw, 70vw" /></div>)}
      </div>
    </div>
    <div className="stage-inner shell">
      <div className="stage-copy" key={feature.href}>
        <p className="stage-label"><span /> Explore the demo</p>
        <h1>{feature.title}</h1>
        <p className="stage-description">{feature.description}</p>
        <div className="stage-actions"><Link href={feature.href}>{feature.action} <ArrowRight size={17} /></Link></div>
      </div>

    </div>
    <div className="stage-nav shell">
      <div className="tour-progress" aria-label={'Slide ' + (index + 1) + ' of ' + features.length}>{features.map((item, i) => <button key={item.href} aria-label={item.label} aria-pressed={index === i} onClick={() => select(i)}><span className={index === i ? 'current' : ''}/></button>)}</div>
      {features.length > 1 && <div className="stage-controls"><button aria-label="Previous banner" onClick={() => select(index - 1)}><ChevronLeft /></button>
        <button aria-label={paused ? 'Play banners' : 'Pause banners'} onClick={() => setPaused(p => !p)}>{paused ? <Play /> : <Pause />}</button>
        <button aria-label="Next banner" onClick={() => select(index + 1)}><ChevronRight /></button></div>}
    </div>
  </section></>;
}
