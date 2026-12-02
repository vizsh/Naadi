import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ALL_MACHINE_IDS, SHEDS, SHED_IDS } from '@/lib/model/sheds';
import { Passport } from '@/components/passport/Passport';

// a printable A5 passport for every machine of every shed type (docs/23 §10)
export function generateStaticParams() {
  return ALL_MACHINE_IDS.map((id) => ({ id }));
}

const nameOf = (id: string) => SHED_IDS.map((s) => SHEDS[s].machines.find((m) => m.id === id)).find(Boolean)?.name;

export async function generateMetadata(props: PageProps<'/machine/[id]/passport'>): Promise<Metadata> {
  const { id } = await props.params;
  const name = nameOf(id);
  return { title: name ? `${name} passport` : 'Machine passport' };
}

export default async function PassportPage(props: PageProps<'/machine/[id]/passport'>) {
  const { id } = await props.params;
  if (!ALL_MACHINE_IDS.includes(id)) notFound();
  return <Passport id={id} />;
}
