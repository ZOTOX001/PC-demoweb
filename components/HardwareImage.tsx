import Image from 'next/image';
import { CATEGORY_SHORT_LABELS } from '@/lib/format';

const categories = new Set(['cpu', 'gpu', 'motherboard', 'ram', 'storage', 'case', 'psu', 'cooler']);
const demoPhoto = /^\/images\/(cpu-mobo|gpu|workstation|gaming-rig)-studio\.jpg$/;

export function HardwareImage({
  category,
  src,
  alt,
  priority = false,
}: {
  category: string;
  src?: string;
  alt: string;
  priority?: boolean;
}) {
  const representative = categories.has(category) && (!src || demoPhoto.test(src));
  return (
    <span className="hardware-photo">
      <Image src={representative ? `/photos/${category}.webp` : src || '/photos/desktop.jpg'}
        fill priority={priority} sizes="(max-width:760px) 45vw, 300px"
        alt={representative && alt ? `Representative ${CATEGORY_SHORT_LABELS[category]} photo` : alt}
        className={representative ? 'object-contain bg-white' : 'object-cover'} />
    </span>
  );
}
