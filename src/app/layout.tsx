import type { Metadata, Viewport } from 'next';
import { Anek_Devanagari, Anek_Latin, Martian_Mono } from 'next/font/google';
import { TipLayer } from '@/components/shell/TipLayer';
import { Sprite } from '@/components/shell/Icons';
import { Persistence } from '@/components/shell/Offline';
import { SetupScope } from '@/components/shell/SetupScope';
import { Backdrop } from '@/components/shell/Backdrop';
import { TourLazy } from '@/components/tour/TourLazy';
import { ScenarioLazy } from '@/components/scenario/ScenarioLazy';
import './globals.css';
import './surfaces.css';
import './hifi.css';
import './scenario.css';
import './landing.css';

// Only the Latin face is preloaded: it sets the first paint. Devanagari comes when Hindi or Marathi
// text is on screen (its unicode-range asks for it) and has no width axis, which nothing uses, so it
// is a fraction of the size; the mono face for figures follows the first paint.
const anek = Anek_Latin({ subsets: ['latin'], axes: ['wdth'], variable: '--font-anek', display: 'swap' });
const anekDeva = Anek_Devanagari({ subsets: ['devanagari'], variable: '--font-anek-deva', display: 'swap', preload: false });
const martian = Martian_Mono({ subsets: ['latin'], axes: ['wdth'], variable: '--font-martian', display: 'swap', preload: false });

export const metadata: Metadata = {
  title: { default: 'NAADI · machine pulse intelligence', template: '%s · NAADI' },
  description:
    'NAADI turns a ₹1,500 sensor or a phone into a punched-card digital twin for powerlooms, flour mills and pump sets: physics-first diagnosis, time to failure, rupee decisions and owner-approved agents.',
  applicationName: 'NAADI',
};

export const viewport: Viewport = { themeColor: '#f3f4ef', colorScheme: 'light' };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${anek.variable} ${anekDeva.variable} ${martian.variable}`}>
      <body>
        <Backdrop />
        <Sprite />
        <Persistence />
        <a className="skip" href="#main">Skip to content</a>
        {/* the landing page (/) and the app (/floor and the rest) each bring their own shell */}
        <SetupScope>{children}</SetupScope>
        <TipLayer />
        <TourLazy />
        <ScenarioLazy />
      </body>
    </html>
  );
}
