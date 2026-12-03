import { useLayoutEffect, type RefObject } from 'react';
import type { CanvasAnimation, CanvasCamera, CanvasNode, CanvasScene } from './friendCanvasProtocol.mjs';

export function nodeTransform(node: CanvasNode) {
  return `translate(${node.x}px, ${node.y}px) rotate(${node.rotation}deg) scale(${node.size / 60})`;
}

export function cameraTransform(camera?: CanvasCamera) {
  if (!camera) return 'translate(160px, 90px) scale(1) translate(-160px, -90px)';
  return `translate(160px, 90px) scale(${camera.zoom}) translate(${-camera.x}px, ${-camera.y}px)`;
}

const accents: Record<string, Keyframe[]> = {
  shake: [{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' },
    { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }],
  pulse: [{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }],
};

export function useFriendCanvasAnimation(
  svg: RefObject<SVGSVGElement | null>, scene: CanvasScene, animations: readonly CanvasAnimation[],
) {
  useLayoutEffect(() => {
    const root = svg.current;
    if (!root || !animations.length || typeof root.animate !== 'function') return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (preference.matches) return;

    const active: Animation[] = [];
    for (const animation of animations) {
      const options = { duration: animation.duration, easing: 'ease-in-out' };
      if (animation.effect === 'camera') {
        const camera = root.querySelector('[data-canvas-camera]');
        if (camera) active.push(camera.animate([
          { transform: cameraTransform(animation.fromCamera) }, { transform: cameraTransform(scene.camera) },
        ], options));
        continue;
      }
      const node = scene.nodes.find(part => part.id === animation.id);
      if (!node) continue;
      const element = root.querySelector(`[data-canvas-node="${node.id}"]`);
      if (!element) continue;
      const accent = accents[animation.effect];
      if (accent) {
        const visual = element.firstElementChild;
        if (visual) active.push(visual.animate(accent, options));
      } else if (animation.from && animation.effect !== 'expression') {
        if (animation.effect === 'fall') options.easing = 'cubic-bezier(.48,.05,.84,.5)';
        const from = animation.from;
        active.push(element.animate([
          { transform: nodeTransform(from), opacity: from.opacity ?? 1 },
          { transform: nodeTransform(node), opacity: node.opacity ?? 1 },
        ], options));
      }
    }
    if (!active.length) return;
    const cancel = () => { for (const animation of active) animation.cancel(); };
    preference.addEventListener('change', cancel);
    return () => {
      cancel();
      preference.removeEventListener('change', cancel);
    };
  }, [svg, scene, animations]);
}
