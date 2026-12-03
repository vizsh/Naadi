// A camera view asked for by the paired phone, waiting for the shed to be ready (the screen may be
// on another page when the command arrives, and the shed is loaded only on /floor).
import type { CameraView } from '@/lib/model/sheds';

export const CAMERA_EVENT = 'naadi:camera';
let pending: CameraView | null = null;
export function askCamera(v: CameraView) { pending = v; window.dispatchEvent(new Event(CAMERA_EVENT)); }
export function takeCamera(): CameraView | null { const v = pending; pending = null; return v; }
