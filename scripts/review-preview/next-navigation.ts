export function useRouter() {
  return {
    replace(href: string) {
      const next=new URL(href,location.href);
      if(next.origin===location.origin && next.pathname===location.pathname) history.replaceState(null,'',next.href);
    },
    push(href: string) {
      if (href.startsWith('#')) document.getElementById(href.slice(1))?.scrollIntoView({behavior:'smooth'});
    },
    refresh() { /* Frozen snapshot; never contacts the live server. */ },
    prefetch() {},
  };
}
