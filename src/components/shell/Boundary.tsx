'use client';
// A panel that throws stops alone: the rest of the page keeps working. Retry remounts it.
// Also the overlay a 3D view shows when the browser takes its GL context away.
import { Component, type ReactNode } from 'react';
import { useUi } from '@/lib/ui-text';
import { Icon } from './Icons';

function Stopped({ onRetry }: { onRetry: () => void }) {
  const F = useUi().fail;
  return (
    <div className="stopped" role="status">
      <p>{F.panel}</p>
      <button type="button" className="btn" onClick={onRetry}><Icon name="play" />{F.retry}</button>
    </div>
  );
}

export class Boundary extends Component<{ children: ReactNode; name?: string }, { error: boolean; gen: number }> {
  state = { error: false, gen: 0 };
  static getDerivedStateFromError() { return { error: true }; }
  componentDidCatch(err: unknown) { console.error(`${this.props.name ?? 'Panel'} stopped:`, err); }
  render() {
    if (this.state.error) return <Stopped onRetry={() => this.setState((s) => ({ error: false, gen: s.gen + 1 }))} />;
    return <ReactKeyed k={this.state.gen}>{this.props.children}</ReactKeyed>;
  }
}

// a fresh key on retry remounts the children, so their effects run again from the start
function ReactKeyed({ k, children }: { k: number; children: ReactNode }) {
  return <div className="boundary" key={k}>{children}</div>;
}

/** Over a 3D view whose GL context was lost. */
export function Lost3d({ onReload }: { onReload: () => void }) {
  const F = useUi().fail;
  return (
    <div className="stopped stopped--3d" role="status">
      <p>{F.lost3d}</p>
      <button type="button" className="btn" onClick={onReload}><Icon name="play" />{F.reload3d}</button>
    </div>
  );
}
