import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

const articles = [
  { title: 'What to check before a graphics card upgrade', category: 'Upgrade guide', photo: '/photos/graphics-card.jpg', body: 'Start with the games you play and your monitor resolution. Before choosing a card, check its length against your case clearance, then check the recommended power supply and connector requirements. Use the builder to compare the new card with the rest of your system.', href:'/builder', action:'Check a build' },
  { title: 'Choosing a prebuilt for your first setup', category: 'Buying guide', photo: '/photos/gaming-room.jpg', body: 'Set aside part of your budget for a monitor and peripherals before comparing towers. Open the specifications for each prebuilt and compare the processor, graphics card, memory and storage. For games, check the expected performance at the resolution you plan to use.', href:'/prebuilts', action:'Compare prebuilt PCs' },
  { title: 'How much storage does your PC need?', category: 'Parts explained', photo: '/photos/desktop.jpg', body: 'Add up the space used by your games, applications and current projects, then leave room for updates and new files. Check whether the motherboard supports the drive interface. A spare M.2 slot or SATA port makes it easier to add a second drive later.', href:'/shop?category=storage', action:'Browse storage' },
];

export function ShopJournal({ brands }: { brands: string[] }) {
  const featuredBrands = brands.slice(0, 6);
  const remainingBrands = brands.slice(6);
  const brandCard = (brand: string, index: number) => <Link key={brand} href={'/shop?q='+encodeURIComponent(brand)}><span className={'brand-mark brand-tone-'+index%5}>{brand.split(/\s+/).map(word=>word[0]).join('').slice(0,2).toUpperCase()}</span><span><strong>{brand}</strong><small>Explore products</small></span><b aria-hidden>↗</b></Link>;
  return <>
    <section id="brands" className="shop-brands"><div className="brand-heading"><div><small>GENUINE COMPONENTS</small><h2>Shop by brand</h2></div></div><div className="brand-grid">{featuredBrands.map((brand,index) => brandCard(brand,index))}</div>
      {remainingBrands.length > 0 && <details className="brands-more"><summary><span className="brands-more-open">Browse all brands</span><span className="brands-more-close">Show fewer brands</span><ArrowRight size={15}/></summary><div className="brand-grid">{remainingBrands.map((brand,index) => brandCard(brand,index+6))}</div></details>}
    </section>
    <section id="blog" className="shop-journal"><div className="journal-heading"><div><small>THE BUILD DESK</small><h2>Tips for your next upgrade</h2></div><Link href="/builder">Explore PC builder →</Link></div><div>{articles.map(article =>
      <article key={article.title}><div className="journal-photo" style={{ backgroundImage:'url('+article.photo+')' }} />
        <small>{article.category}</small><details><summary>{article.title}</summary><p>{article.body}</p><Link href={article.href}>{article.action} →</Link></details>
      </article>)}</div></section>
  </>;
}
