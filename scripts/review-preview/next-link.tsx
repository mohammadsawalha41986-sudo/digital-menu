import React from 'react';
export default function Link({href, children, ...rest}: {href: string | { pathname?: string }; children?: React.ReactNode} & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  const raw = typeof href === 'string' ? href : href?.pathname ?? '#';
  return <a {...rest} href={raw}>{children}</a>;
}
