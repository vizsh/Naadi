import { Header } from '@/components/shell/Header';
import { SetupBar } from '@/components/shell/Setup';
import { MobileNav } from '@/components/shell/MobileNav';
import { SoundCues } from '@/components/shell/Sound';
import { PaletteHost } from '@/components/shell/PaletteHost';
import { RemoteHandler } from '@/components/remote/RemoteHandler';
import { Explain } from '@/components/shell/Explain';

// The app's shell: the header with every view, the demo setup row, and the page. The landing
// page at / has none of this; it is the front door, not a room inside.
export default function AppLayout({ children }: LayoutProps<'/'>) {
  return (
    <>
      <Header />
      <SetupBar />
      <main id="main">{children}</main>
      <MobileNav />
      <SoundCues />
      <PaletteHost />
      <RemoteHandler />
      <Explain />
    </>
  );
}
