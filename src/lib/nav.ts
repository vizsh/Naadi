// Every view in the app, in one list, read by both the desktop header and the mobile bottom bar.
// `primary` views sit in the bottom bar on phones; the rest live behind More.
export interface NavItem { href: string; key: string; primary?: boolean; match: (p: string) => boolean }

export const NAV: NavItem[] = [
  { href: '/floor', key: 'nav.floor', primary: true, match: (p) => p.startsWith('/floor') },
  { href: '/scenarios', key: 'nav.scenarios', match: (p) => p.startsWith('/scenarios') },
  { href: '/machine/L03', key: 'nav.case', primary: true, match: (p) => p.startsWith('/machine') },
  { href: '/agents', key: 'nav.agents', primary: true, match: (p) => p.startsWith('/agents') },
  { href: '/lab', key: 'nav.lab', match: (p) => p.startsWith('/lab') },
  { href: '/analyse', key: 'nav.analyse', match: (p) => p.startsWith('/analyse') },
  { href: '/repair', key: 'nav.repair', primary: true, match: (p) => p.startsWith('/repair') },
  { href: '/simulate', key: 'nav.simulate', match: (p) => p.startsWith('/simulate') },
  { href: '/mine', key: 'nav.mine', match: (p) => p.startsWith('/mine') },
  { href: '/break', key: 'nav.break', match: (p) => p.startsWith('/break') },
  { href: '/audience', key: 'nav.audience', match: (p) => p.startsWith('/audience') },
  { href: '/identify', key: 'nav.identify', match: (p) => p.startsWith('/identify') },
  { href: '/cluster', key: 'nav.cluster', match: (p) => p.startsWith('/cluster') },
  { href: '/rulebook', key: 'nav.rulebook', match: (p) => p.startsWith('/rulebook') },
  { href: '/model', key: 'nav.model', match: (p) => p.startsWith('/model') },
  { href: '/story', key: 'nav.story', match: (p) => p.startsWith('/story') },
];

/** The case file link follows the active shed's hero machine. */
export const hrefOf = (n: NavItem, hero: string) => (n.key === 'nav.case' ? `/machine/${hero}` : n.href);
