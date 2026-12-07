import { Part, PrebuiltPC, Review, Store } from './types';

export const SITE_NAME = 'GamingPcWala';
export const DEFAULT_STORE_SLUG = 'gamingpcwala';
export const DEFAULT_OG_IMAGE = '/images/hero-studio.jpg';

export function getSiteUrl(): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && envUrl !== 'MY_APP_URL' && /^https?:\/\//i.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }
  return 'https://gamingpcwala.in';
}

export function buildAbsoluteUrl(path: string): string {
  const base = getSiteUrl();
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalized}`;
}

export function buildRootJsonLd() {
  const siteUrl = getSiteUrl();
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'ComputerStore',
      '@id': `${siteUrl}/#flagship-store`,
      name: 'GamingPcWala',
      url: siteUrl,
      image: buildAbsoluteUrl(DEFAULT_OG_IMAGE),
      logo: buildAbsoluteUrl('/images/workstation-studio.jpg'),
      description:
        'Custom gaming PCs, workstation builds, and verified PC components assembled in Nehru Place, New Delhi with insured pan-India delivery.',
      telephone: '+91-11-4562-8890',
      email: 'builds@gamingpcwala.in',
      priceRange: '₹₹₹',
      currenciesAccepted: 'INR',
      paymentAccepted: 'Razorpay UPI, Credit Card, Debit Card, NetBanking, Pay at Store',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Suite 204, Eros Corporate Building, Nehru Place',
        addressLocality: 'New Delhi',
        addressRegion: 'DL',
        postalCode: '110019',
        addressCountry: 'IN',
      },
      areaServed: {
        '@type': 'Country',
        name: 'India',
      },
      openingHoursSpecification: [
        {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
          opens: '10:30',
          closes: '20:00',
        },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${siteUrl}/#website`,
      name: 'GamingPcWala',
      url: siteUrl,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${siteUrl}/store/${DEFAULT_STORE_SLUG}?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  ];
}

export function buildStoreJsonLd(store: Store, reviews: Review[]) {
  const siteUrl = getSiteUrl();
  const storeUrl = buildAbsoluteUrl(`/store/${store.slug}`);
  const storeReviews = reviews.filter((r) => r.targetType === 'store');
  const avgRating =
    storeReviews.length > 0
      ? Number(
          (storeReviews.reduce((sum, r) => sum + r.rating, 0) / storeReviews.length).toFixed(1)
        )
      : undefined;

  return [
    {
      '@context': 'https://schema.org',
      '@type': 'ComputerStore',
      name: store.name,
      url: storeUrl,
      image: buildAbsoluteUrl(store.bannerImage || DEFAULT_OG_IMAGE),
      description: store.tagline,
      telephone: store.phone,
      email: store.email,
      currenciesAccepted: 'INR',
      address: {
        '@type': 'PostalAddress',
        streetAddress: store.address,
        addressLocality: store.city,
        addressCountry: 'IN',
      },
      areaServed: store.deliveryAreas.some((a) => /pan-india/i.test(a))
        ? { '@type': 'Country', name: 'India' }
        : store.city,
      ...(avgRating
        ? {
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: avgRating,
              reviewCount: storeReviews.length,
            },
          }
        : {}),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'GamingPcWala', item: siteUrl },
        { '@type': 'ListItem', position: 2, name: store.name, item: storeUrl },
      ],
    },
  ];
}

export function buildProductJsonLd(params: {
  store: Store;
  part?: { part: Part; price: number; stockQty: number; sku: string };
  prebuilt?: PrebuiltPC;
  reviews: Review[];
}) {
  const { store, part, prebuilt, reviews } = params;
  const siteUrl = getSiteUrl();
  const storeUrl = buildAbsoluteUrl(`/store/${store.slug}`);
  const id = part ? part.part.id : prebuilt!.id;
  const productUrl = buildAbsoluteUrl(`/store/${store.slug}/product/${id}`);
  const name = part ? part.part.name : prebuilt!.name;
  const description = part ? part.part.description : prebuilt!.description;
  const image = buildAbsoluteUrl(
    part ? part.part.image : prebuilt!.images[0] || DEFAULT_OG_IMAGE
  );
  const price = part ? part.price : prebuilt!.price;
  const inStock = part ? part.stockQty > 0 : prebuilt!.stock > 0;
  const brand = part ? part.part.brand : store.name;
  const avgRating =
    reviews.length > 0
      ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1))
      : undefined;

  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name,
      description,
      image: [image],
      sku: part ? part.sku : prebuilt!.id,
      brand: {
        '@type': 'Brand',
        name: brand,
      },
      offers: {
        '@type': 'Offer',
        url: productUrl,
        priceCurrency: 'INR',
        price: String(price),
        availability: inStock
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
        itemCondition: 'https://schema.org/NewCondition',
        seller: {
          '@type': 'Organization',
          name: store.name,
        },
      },
      ...(avgRating
        ? {
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: avgRating,
              reviewCount: reviews.length,
            },
          }
        : {}),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'GamingPcWala', item: siteUrl },
        { '@type': 'ListItem', position: 2, name: store.name, item: storeUrl },
        { '@type': 'ListItem', position: 3, name, item: productUrl },
      ],
    },
  ];
}
