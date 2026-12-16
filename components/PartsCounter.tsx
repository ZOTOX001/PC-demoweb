'use client';

import { indicativePrice } from '@/lib/quotation';
import { Fragment } from 'react';
import { ShelfBanner } from './ShelfBanner';
import Link from 'next/link';
import { ArrowRight, Eye, ShoppingCart, Star, Truck, Wrench } from 'lucide-react';
import { HardwareImage } from './HardwareImage';
import { Dialog, DialogContent, DialogTrigger } from './ui/primitives';
import { CATEGORY_LABELS } from '@/lib/format';
import { useCartStore } from '@/lib/store';
import type { Store, StorePartItem, Review } from '@/lib/types';

const categoryIntro: Record<string, string> = {
  gpu: 'Compare graphics cards for your target resolution, games and creative apps. Check card length, power supply capacity and connectors before upgrading.',
  cpu: 'Choose a processor around the games and applications you use most. Confirm the socket and BIOS support with your motherboard before you buy.',
  motherboard: 'Compare socket, memory support, expansion slots and rear ports. The board sets the upgrade path for the rest of your build.',
  ram: 'Match memory capacity and generation to your board and workload. Extra capacity helps with larger projects, multitasking and modern games.',
  storage: 'Pick fast storage for your operating system and active projects, then add capacity for a growing game and media library.',
  case: 'Check graphics card length, cooler height and motherboard size before choosing a case. Mesh panels and clear airflow paths help manage heat.',
};

export function PartsCounter({ items, store, reviews, compact = false }: {
  items: StorePartItem[];
  store: Store;
  reviews: Review[];
  compact?: boolean;
}) {
  const categories = [...new Set(items.map(item => item.part.category))];
  const storeReviews = reviews.filter(review => review.targetType === 'store');
  const addItem = useCartStore(state => state.addItem);
  const setCartOpen = useCartStore(state => state.setCartOpen);
  if (!items.length) return null;
  function add({ part, inventory }: StorePartItem) {
    addItem({ storeId: store.id, storeName: store.name, storeSlug: store.slug, itemType: 'part', refId: part.id,
      name: part.name, image: part.image, unitPrice: inventory.price, quantity: 1, sku: inventory.sku });
    setCartOpen(true);
  }
  return <div className="catalogue-shelves">{categories.map((category,index) => <Fragment key={category}><section id={'collection-' + category} className={compact ? 'parts-counter category-collection compact-collection' : 'parts-counter category-collection'}>
    <div className="section-title">
      <h2>{CATEGORY_LABELS[category]}</h2>
      <Link href={'/shop?category=' + category}>Browse all <ArrowRight size={15} /></Link>
    </div>
    {!compact && <p className="category-intro">{categoryIntro[category] || `Explore ${CATEGORY_LABELS[category].toLowerCase()} selected for a balanced PC setup.`}</p>}
    <div className="counter-grid">{items.filter(item => item.part.category === category).map(item => {
      const productReviews = reviews.filter(review => review.targetType === 'part' && review.targetId === item.part.id);
      const rating = productReviews.length ? productReviews.reduce((sum, review) => sum + review.rating, 0) / productReviews.length : null;
      return <article key={item.part.id}>
      <Link className="collection-photo" href={'/product/' + item.part.id} aria-label={item.part.name}><HardwareImage category={category} src={item.part.image} alt={item.part.name}/></Link>
      <div className="counter-top"><small>{item.part.brand}</small></div>
      <Link className="counter-name" href={'/product/' + item.part.id}>{item.part.model}</Link>
      <p className="counter-desc">{item.part.description}</p>
      <div className="counter-rating" aria-label={rating ? `${rating.toFixed(1)} out of 5 from ${productReviews.length} reviews` : 'No customer reviews yet'}>
        <span>{rating ? '★'.repeat(Math.round(rating)) + '☆'.repeat(5 - Math.round(rating)) : '☆☆☆☆☆'}</span>
        <small>{rating ? `${rating.toFixed(1)} · ${productReviews.length} ${productReviews.length === 1 ? 'review' : 'reviews'}` : 'No reviews yet'}</small>
      </div>
      <div className="counter-bottom"><strong>{indicativePrice(item.inventory.price)}</strong>
        <Dialog><DialogTrigger asChild><button aria-label={'Quick view ' + item.part.model}><Eye size={17}/></button></DialogTrigger>
          <DialogContent title={item.part.name} description={item.part.description}>
            <div className="quick-part"><HardwareImage category={category} src={item.part.image} alt={item.part.name} /></div>
            <p className="mt-4 text-sm">{item.inventory.warranty}</p>
            <div className="quick-actions"><strong>{indicativePrice(item.inventory.price)}</strong><Link href={'/product/' + item.part.id}>Product details →</Link></div>
          </DialogContent></Dialog>
        <button className="counter-buy" aria-label={'Add ' + item.part.model + ' to quote basket'} onClick={() => add(item)}><ShoppingCart size={15}/> Add to quote basket</button>
      </div></article>})}</div>
  </section>
    {!compact && index === 0 && <ShelfBanner pick={items.find(item=>item.part.category==='gpu') || items[0]} reviews={storeReviews}/>}
    {!compact && index === 1 && <ShelfBanner reviews={storeReviews}/>}
    {!compact && index === 2 && <div className="mini-promo-row">
      <Link href="/prebuilts"><span><Truck/></span><b>Ready-to-play PCs</b><small>Explore prebuilt PCs</small><ArrowRight/></Link>
      <Link href="/builder"><span><Wrench/></span><b>Build with confidence</b><small>Check part compatibility</small><ArrowRight/></Link>
      <Link href="/#store-reviews"><span className="mini-stars"><Star fill="currentColor"/></span><b>Shopper rated</b><small>Read sample reviews</small><ArrowRight/></Link>
    </div>}
  </Fragment>)}</div>;
}
