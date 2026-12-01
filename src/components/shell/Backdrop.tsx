'use client';
// The page ground: a loom's warp. Fine vertical threads in grid ink on the paper, drifting gently,
// parting where the cursor passes like a hand through the warp. It replaces the point-paper grid
// behind the page (the 3D shed keeps its point-paper floor as its drawing surface). Built on
// React Bits' Waves; fixed behind everything, never takes the pointer, still under reduced motion.
import dynamic from 'next/dynamic';

// decoration: it arrives after the page paints, and the paper shows until then
const Waves = dynamic(() => import('@/components/bits/Waves'), { ssr: false });

export function Backdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      <Waves
        lineColor="#406c62"
        lightMode
        rotation={90}
        spacing={11}
        lineWidth={1}
        amplitude={14}
        scale={0.8}
        twist={0.6}
        speed={0.35}
        variation={1}
        mouseInteraction
        mouseRadius={150}
        mouseStrength={0.9}
        clickRipple={false}
        opacity={0.34}
        fade={0.15}
      />
    </div>
  );
}
