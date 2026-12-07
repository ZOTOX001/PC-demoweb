export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatNumberIN(num: number): string {
  return new Intl.NumberFormat('en-IN').format(num);
}

export function formatDateIN(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function isSafeImageUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const CATEGORY_LABELS: Record<string, string> = {
  cpu: 'Processors (CPU)',
  motherboard: 'Motherboards',
  ram: 'Memory (RAM)',
  gpu: 'Graphics Cards (GPU)',
  storage: 'Storage (NVMe & SATA)',
  psu: 'Power Supplies (PSU)',
  case: 'PC Cases',
  cooler: 'CPU Coolers',
  peripheral: 'Monitors & Peripherals',
};

export const CATEGORY_SHORT_LABELS: Record<string, string> = {
  cpu: 'CPU',
  motherboard: 'Motherboard',
  ram: 'RAM',
  gpu: 'GPU',
  storage: 'Storage',
  psu: 'PSU',
  case: 'Case',
  cooler: 'Cooler',
  peripheral: 'Peripherals',
};

export const JARGON_GLOSSARY: Record<string, { title: string; summary: string }> = {
  cpu: {
    title: 'Processor (CPU)',
    summary:
      'The brain of the computer. More cores and higher speeds make multitasking, coding, video editing, and games smoother.',
  },
  motherboard: {
    title: 'Motherboard',
    summary:
      'The main circuit board that connects every part together. It determines which processor, RAM generation, and upgrades fit.',
  },
  ram: {
    title: 'Memory (RAM)',
    summary:
      'Short-term workspace for active apps and browser tabs. 16 GB is great for daily use and gaming; 32 GB+ shines for editing and coding.',
  },
  gpu: {
    title: 'Graphics Card (GPU)',
    summary:
      'Draws 3D game visuals, accelerates video rendering, and powers AI models. Essential for gaming, 3D work, and heavy creative apps.',
  },
  storage: {
    title: 'Storage (SSD / HDD)',
    summary:
      'Permanent space for Windows, games, and files. NVMe SSDs load programs and boot up several times faster than traditional hard drives.',
  },
  psu: {
    title: 'Power Supply (PSU)',
    summary:
      'Delivers clean, reliable electrical power to all parts. Choosing a quality unit with extra wattage headroom protects your PC.',
  },
  case: {
    title: 'PC Case (Cabinet)',
    summary:
      'The outer enclosure that holds every component and directs cool airflow across the processor and graphics card.',
  },
  cooler: {
    title: 'CPU Cooler',
    summary:
      'Draws heat away from the processor using either a metal fin tower (Air) or liquid tubing (AIO) to keep performance steady and quiet.',
  },
  peripheral: {
    title: 'Monitor & Peripherals',
    summary:
      'The display, keyboard, and mouse you interact with directly. Higher refresh rates (144Hz+) make motion noticeably smoother.',
  },
};
