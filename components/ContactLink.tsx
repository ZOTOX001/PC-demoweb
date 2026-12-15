import type { ComponentProps } from 'react';

export function ContactLink({ href, ...props }: ComponentProps<'a'>) {
  if (!href) return null;
  return <a href={href} {...props} />;
}
