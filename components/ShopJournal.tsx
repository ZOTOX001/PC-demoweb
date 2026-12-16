import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';

const featuredLogos = [
  { brand: 'AMD', asset: 'amd', color: '#b92730' },
  { brand: 'Intel', asset: 'intel', color: '#0068b5' },
  { brand: 'ASUS', asset: 'asus', color: '#006ba6' },
  { brand: 'MSI', asset: 'msi', color: '#dc1830' },
  { brand: 'Gigabyte', asset: 'gigabyte', color: '#1455a1' },
  { brand: 'Corsair', asset: 'corsair', color: '#987100' },
];

const articles = [
  { title: 'What to check before a graphics card upgrade', category: 'Upgrade guide', photo: '/photos/graphics-card.jpg', preview: 'Check your display, case clearance, and power supply before choosing your next GPU.', body: 'Start with the games you play and your monitor resolution. Before choosing a card, check its length against your case clearance, then check the recommended power supply and connector requirements. Use the builder to compare the new card with the rest of your system.', href:'/builder', action:'Check a build' },
  { title: 'Choosing a prebuilt for your first setup', category: 'Buying guide', photo: '/photos/gaming-room.jpg', preview: 'Compare the parts that matter and leave room in your budget for the rest of your setup.', body: 'Set aside part of your budget for a monitor and peripherals before comparing towers. Open the specifications for each prebuilt and compare the processor, graphics card, memory and storage. For games, check the expected performance at the resolution you plan to use.', href:'/prebuilts', action:'Compare prebuilt PCs' },
  { title: 'How much storage does your PC need?', category: 'Parts explained', photo: '/photos/desktop.jpg', preview: 'Plan space for your games, projects, and future upgrades.', body: 'Add up the space used by your games, applications and current projects, then leave room for updates and new files. Check whether the motherboard supports the drive interface. A spare M.2 slot or SATA port makes it easier to add a second drive later.', href:'/shop?category=storage', action:'Browse storage' },
  {
    title: 'Build around your monitor',
    category: 'Gaming setup',
    photo: '/photos/gaming-station.jpg',
    preview: 'Use your screen resolution and refresh rate to narrow down GPU options.',
    body: 'Your monitor’s resolution and refresh rate give you a target for graphics performance. List the games you play most and decide whether you care more about high detail or smoother motion. Use those priorities to compare graphics cards, then check that the monitor has the inputs you need.',
    href: '/find-my-pc',
    action: 'Find a PC for your games',
  },
  {
    title: 'Choose a case that fits your build',
    category: 'Compatibility guide',
    photo: '/photos/black-tower.jpg',
    preview: 'Check clearances, cooling, and front panel ports before buying.',
    body: 'Check the motherboard format, graphics card length, and CPU cooler height against the case specifications. If you plan to mount a radiator, check its clearance with the graphics card and memory installed. Look at front panel ports and fan positions before making a final choice.',
    href: '/shop?category=case',
    action: 'Browse cases',
  },
];

export function ShopBrands({ brands }: { brands: string[] }) {
  const preferred = featuredLogos.map(({ brand }) => brand).filter(brand => brands.includes(brand));
  const orderedBrands = [...preferred, ...brands.filter(brand => !preferred.includes(brand))];
  const featuredBrands = orderedBrands.slice(0, 6);
  const remainingBrands = orderedBrands.slice(6);
  const brandHref = (brand: string) => '/shop?brand=' + encodeURIComponent(brand);
  return (
    <section id="brands" className="shop-brands">
      <div className="brand-heading"><h2>Shop by brand</h2></div>
      <div className="brand-grid">
        {featuredBrands.map(brand => {
          const logo = featuredLogos.find(entry => entry.brand === brand);
          return <Link key={brand} href={brandHref(brand)} className="brand-tile"
            aria-label={`Shop ${brand} products`} style={{ borderTopColor: logo?.color }}>
            <span className="brand-logo">
              {logo ? <Image src={`/brands/${logo.asset}.svg`} alt="" width={128} height={40} unoptimized /> : brand}
            </span>
            <span className="brand-tile-action">{brand} <ArrowRight size={14} aria-hidden="true" /></span>
          </Link>;
        })}
      </div>
      {remainingBrands.length > 0 && <details className="brands-more">
        <summary><span className="brands-more-open">Browse all brands</span><span className="brands-more-close">Show fewer brands</span><ArrowRight size={15} aria-hidden="true" /></summary>
        <div className="brand-grid">
          {remainingBrands.map(brand => <Link key={brand} href={brandHref(brand)}>{brand}<ArrowRight size={14} aria-hidden="true" /></Link>)}
        </div>
      </details>}
    </section>
  );
}

export function ShopJournal() {
  return (
    <section id="blog" className="shop-journal">
      <div className="journal-heading">
        <div>
          <h2>Blog</h2>
          <p>Buying guides and tips for your next upgrade.</p>
        </div>
      </div>
      <div className="journal-articles" role="region" aria-label="Scroll through blog guides" tabIndex={0}>
        {articles.map(article => <article key={article.title}>
          <div className="journal-photo" style={{ backgroundImage: `url(${article.photo})` }} />
          <small>{article.category}</small>
          <h3>{article.title}</h3>
          <p className="journal-preview">{article.preview}</p>
          <details>
            <summary>
              <span className="journal-read-more">Read guide</span>
              <span className="journal-read-less">Close guide</span>
              <ArrowRight size={14} aria-hidden="true" />
            </summary>
            <p>{article.body}</p>
            <Link href={article.href}>{article.action} →</Link>
          </details>
        </article>)}
      </div>
    </section>
  );
}
