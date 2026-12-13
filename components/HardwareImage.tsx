import Image from 'next/image';
import { CATEGORY_SHORT_LABELS } from '@/lib/format';

// Coordinates within the two-row category sheet. Keep seller-uploaded photos intact.
const positions: Record<string, number> = {
  gpu: 0,
  cpu: 1,
  motherboard: 2,
  ram: 3,
  storage: 4,
  case: 5,
  psu: 6,
  cooler: 7,
};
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
  const position = positions[category];
  if (!Number.isInteger(position) || (src && !demoPhoto.test(src))) {
    return (
      <Image
        src={src || '/images/hero-studio.jpg'}
        fill
        priority={priority}
        sizes="(max-width:760px) 100vw, 40vw"
        alt={alt}
        className="object-cover"
        referrerPolicy="no-referrer"
      />
    );
  }
  return (
    <span className="hardware-photo">
      <span
        className="hardware-sheet"
        style={{ left: -(position % 4) * 100 + '%', top: -Math.floor(position / 4) * 100 + '%' }}
      >
        <Image
          src="/images/components.png"
          alt={alt ? CATEGORY_SHORT_LABELS[category] + ' illustration' : ''}
          fill
          sizes="(max-width:760px) 1000px, 1600px"
          priority={priority}
        />
      </span>
    </span>
  );
}
