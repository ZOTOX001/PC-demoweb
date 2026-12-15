'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Clock, MapPin, Navigation, Star, PackageCheck, Plus, Minus, ShieldCheck } from 'lucide-react';
import type { Review, Store } from '@/lib/types';

export function ShowroomDetails({store,reviews}:{store:Store; reviews:Review[]}) {
  const [zoom,setZoom] = useState(1);
  const address = store.address?.trim();
  const located = Boolean(address && address.toLowerCase() !== 'store showroom');
  const query = located ? [address,store.city].filter(Boolean).join(', ') : 'India';
  const location = encodeURIComponent(query);
  const average = reviews.length ? (reviews.reduce((sum,r) => sum+r.rating,0)/reviews.length).toFixed(1) : null;
  const mapReviews = reviews.slice(0, 6);
  return <>
    <section className="shop-reviews" id="store-reviews">
      <div className="rating-summary"><small><ShieldCheck size={14}/> Sample storefront reviews</small><h2>What shoppers say</h2>
        {average && <p><Star size={19} fill="currentColor"/> <strong>{average} / 5</strong> · {reviews.length} customer ratings</p>}
        <div className="summary-stars" aria-hidden="true">★★★★★</div>
        <Link href="/shop#write-review">Write a review →</Link>
      </div>
      <div className="review-grid">
        {mapReviews.length ? mapReviews.map((review,index) => {
          const displayName = review.userName || 'Demo shopper';
          const initials = displayName.split(/\s+/).map(part=>part[0]).join('').slice(0,2).toUpperCase();
          const userTag = `@demo-user-${String(index + 1).padStart(2,'0')}`;
          return <article className="review-card" key={review.id}>
            <div className="review-person"><span className="review-avatar">{initials}</span><div><strong>{displayName}</strong><small>{userTag}</small></div><span className="review-source">DEMO</span></div>
            <div className="rating-stars" aria-label={review.rating + ' out of 5 stars'}>{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)}</div>
            <p>{review.comment}</p>
          </article>;
        }) : <p>Be the first to review the store.</p>}
      </div>
    </section>
    <section className="showroom-visit" id="visit-store">
      <div className="visit-copy"><small className="visit-kicker">IN PERSON OR ONLINE</small><h2>Visit the showroom</h2>
        <p><MapPin/><span><strong>Shop location</strong>{located ? query : '[Your showroom address]'}</span></p>
        {store.workingHours && <p><Clock/><span><strong>Opening hours</strong>{store.workingHours}</span></p>}
        <p><PackageCheck/><span><strong>Showroom pickup</strong>Choose pickup at checkout and track your order in your account.</span></p>
        {located ? <a href={'https://www.google.com/maps/dir/?api=1&destination='+location} target="_blank" rel="noreferrer">Get directions ↗</a> : <Link href="/account">Track an order →</Link>}
      </div>
      <div className="visit-map" aria-label={located ? 'Map to the showroom' : 'Illustrative demo map'}>
        {located ? <iframe loading="lazy" title="Shop location map" src={'https://maps.google.com/maps?q='+location+'&z=15&output=embed'} referrerPolicy="no-referrer-when-downgrade" /> : <>
          <div className="map-toolbar"><span><MapPin size={14}/> Example map · location placeholder</span><div><button aria-label="Zoom out" onClick={()=>setZoom(value=>Math.max(.9,value-.1))}><Minus size={15}/></button><button aria-label="Zoom in" onClick={()=>setZoom(value=>Math.min(1.2,value+.1))}><Plus size={15}/></button></div></div>
          <div className="demo-map-canvas"><svg viewBox="0 0 900 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style={{transform:`scale(${zoom})`}}>
            <rect width="900" height="420" fill="#e8eee0"/>
            <path d="M36 42h162v86H36zm203 18h138v68H239zm187-36h122v110H426zm164 25h136v94H590zm176-21h110v110H766zM42 164h128v93H42zm167-20h139v105H209zm195 11h129v96H406zm176 9h131v99H581zm177-13h120v105H758zM30 284h151v92H30zm181-5h136v108H211zm191 10h148v92H402zm202-3h135v101H604zm179 5h106v88H783z" fill="#f7f5eb" stroke="#d5dfd1" strokeWidth="3"/>
            <path d="M0 146h900M0 270h900M190 0v420M382 0v420M563 0v420M746 0v420" fill="none" stroke="#fff" strokeWidth="18"/>
            <path d="M0 146h900M0 270h900M190 0v420M382 0v420M563 0v420M746 0v420" fill="none" stroke="#d5c9a8" strokeWidth="2"/>
            <path d="M18 198h112v52H18zm651-180h58v82h-58z" fill="#d4e7cc" stroke="#b8d2ad" strokeWidth="3"/>
            <path d="M-25 35l930 325M104-30l758 460" fill="none" stroke="#d8e7ef" strokeWidth="11"/>
            <text x="50" y="174" fill="#708076" fontSize="13">MARKET ROAD</text><text x="430" y="163" fill="#708076" fontSize="13">CENTRAL AVENUE</text><text x="598" y="398" fill="#708076" fontSize="13">SHOWROOM DISTRICT</text>
          </svg><span className="map-pin"><MapPin size={22} fill="currentColor"/></span><span className="map-location-label">Demo showroom area</span></div>
          <Link className="map-open-link" href={'https://www.google.com/maps/search/?api=1&query='+location} target="_blank" rel="noreferrer">Explore a map <Navigation size={14}/></Link>
        </>}
      </div>
    </section>
    <section className="visit-faq"><h2>Shopping questions</h2>
      <details><summary>How do I check if my parts work together?</summary><p>Add your processor and motherboard to the <Link href="/builder">PC builder</Link> to check socket, memory and power compatibility.</p></details>
      <details><summary>Where can I see pickup and delivery updates?</summary><p>Open <Link href="/account">your account</Link> and select an order to see its fulfilment method and latest status.</p></details>
    </section>
  </>;
}
