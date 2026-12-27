import { BarChart3, Bookmark, Building2, Compass, DollarSign, FileText, Handshake, LayoutDashboard, ListChecks, MailCheck, Megaphone, MessageSquare, Search, Settings, Users, Wallet, type LucideIcon } from 'lucide-react-native';

export type BadgeKey = 'messages' | 'offers' | 'deals';
export interface NavItem { route: string; label: string; short?: string; icon: LucideIcon; badge?: BadgeKey }
export interface NavGroup { title: string; items: NavItem[] }

const messages: NavItem = { route: 'messages', label: 'Messages', icon: MessageSquare, badge: 'messages' };
const settings: NavItem = { route: 'settings', label: 'Settings', icon: Settings };

/** Same groups and order as the website's sidebar. */
export const CREATOR_NAV: NavGroup[] = [
  { title: 'Main', items: [
    { route: 'statistics', label: 'Statistics', short: 'Stats', icon: BarChart3 },
    { route: 'companies', label: 'Discover Companies', icon: Building2 },
    { route: 'discover', label: 'Discover Campaigns', short: 'Discover', icon: Compass },
  ] },
  { title: 'Creator Hub', items: [
    { route: 'invitations', label: 'Invitations', short: 'Invites', icon: MailCheck, badge: 'offers' },
    { route: 'active', label: 'Active Campaigns', short: 'Active', icon: Megaphone },
    { route: 'applications', label: 'Applications', icon: FileText },
    { route: 'network', label: 'My Network', icon: Users },
  ] },
  { title: 'Settings', items: [messages, { route: 'payments', label: 'Payments', icon: DollarSign }, settings] },
];

export const BRAND_NAV: NavGroup[] = [
  { title: 'Main', items: [
    { route: 'overview', label: 'Overview', icon: LayoutDashboard },
    { route: 'creators', label: 'Find Influencers', short: 'Creators', icon: Search },
    { route: 'campaigns', label: 'Campaigns', icon: Megaphone },
  ] },
  { title: 'Workspace', items: [
    { route: 'saved', label: 'Saved Creators', icon: Bookmark },
    { route: 'shortlists', label: 'Shortlists', icon: ListChecks },
    { route: 'deals', label: 'Active Deals', short: 'Deals', icon: Handshake, badge: 'deals' },
  ] },
  { title: 'Settings', items: [messages, { route: 'payouts', label: 'Payouts', icon: Wallet }, settings] },
];

const CREATOR_TABS = ['statistics', 'discover', 'invitations', 'active', 'messages'];
const BRAND_TABS = ['overview', 'creators', 'campaigns', 'deals', 'messages'];

export const navFor = (isBrand: boolean) => (isBrand ? BRAND_NAV : CREATOR_NAV);

/** The five most used destinations; everything else is one tap away in the menu. */
export function tabsFor(isBrand: boolean): NavItem[] {
  const items = navFor(isBrand).flatMap((group) => group.items);
  return (isBrand ? BRAND_TABS : CREATOR_TABS).map((route) => items.find((item) => item.route === route)!);
}
