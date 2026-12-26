import type { Group, Scene, WebGLRenderer } from 'three';
import type { ArtService } from '@/art/contracts';
/** Query key → view. Return a tick function if it animates; `&t=1.5` runs it that many seconds before the picture. */
export type LabView = (into: Group, q: URLSearchParams, env: { art: ArtService; renderer: WebGLRenderer; scene: Scene }) => Promise<((dt: number) => void) | void> | ((dt: number) => void) | void;
export const labViews = new Map<string, LabView>();
export const addLabView = (key: string, view: LabView): void => void labViews.set(key, view);
