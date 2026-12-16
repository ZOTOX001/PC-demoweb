'use client';

import { indicativePrice } from '@/lib/quotation';
import { useState } from 'react';
import Link from 'next/link';
import { Pause, Play, Truck } from 'lucide-react';
import type { Review, StorePartItem } from '@/lib/types';

export function ShelfBanner({ pick, reviews }: { pick?: StorePartItem; reviews:Review[] }) {
  const [paused,setPaused] = useState(false);
  const average = reviews.length ? reviews.reduce((total,r) => total+r.rating,0)/reviews.length : 0;
  const messages = ['Insured pan-India delivery', 'Showroom pickup', ...(reviews.length ? [average.toFixed(1)+'/5 from demo store reviews'] : [])];
  return <aside className={'shelf-promo '+(pick?'spotlight':'shipping')} data-paused={paused}>
    {pick ? <><div className="spotlight-photo" /><div className="shelf-promo-copy"><small>Component spotlight</small><h3>{pick.part.model}</h3>
      <Link href={'/product/'+pick.part.id}>Explore the card · {indicativePrice(pick.inventory.price)} →</Link></div></> :
      <><div className="shipping-head"><Truck/><h3>From our showroom to your door.</h3><Link href="#store-reviews">Store reviews →</Link></div>
        <div className="delivery-window" aria-label={messages.join('. ')}><div className="delivery-track" aria-hidden="true">{[0,1].map(copy=>
          <div key={copy}>{messages.map(label=><span key={label}>{label.includes('/5') && <b>{'★'.repeat(Math.round(average))} </b>}{label}</span>)}</div>)}</div></div></>}
    <button className="shelf-motion" aria-pressed={paused} aria-label={(paused?'Play':'Pause')+' '+(pick?'spotlight':'delivery')+' animation'} onClick={()=>setPaused(!paused)}>{paused?<Play size={15}/>:<Pause size={15}/>}</button>
  </aside>;
}
