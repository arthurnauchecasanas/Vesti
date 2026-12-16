import { useEffect, type RefObject } from 'react';

type OrientationCtor = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/**
 * Parallaxe pilotée par le gyroscope (repli : position de la souris).
 * Écrit --tx / --ty (entre -1 et 1, lissés) sur l'élément ; chaque enfant les multiplie par sa profondeur en CSS.
 * Sur iOS, l'accès au capteur est demandé au premier toucher de l'écran.
 */
/** `remountKey` : à changer quand l'élément est recréé (ex. retour sur la page), pour rebrancher les capteurs. */
export function useTilt(ref: RefObject<HTMLElement | null>, remountKey?: unknown) {
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let tx = 0, ty = 0, cx = 0, cy = 0;
    let baseBeta: number | null = null;
    let gyro = false;
    let raf = 0;

    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null) return;
      gyro = true;
      // Le téléphone est tenu incliné : on prend la première position comme repère, puis on la recentre doucement.
      baseBeta = baseBeta == null ? e.beta : baseBeta + (e.beta - baseBeta) * 0.01;
      tx = clamp(e.gamma / 22);
      ty = clamp((e.beta - baseBeta) / 22);
      wake();
    };
    const onPointer = (e: PointerEvent) => {
      if (gyro || e.pointerType === 'touch') return;
      tx = clamp((e.clientX / window.innerWidth) * 2 - 1);
      ty = clamp((e.clientY / window.innerHeight) * 2 - 1);
      wake();
    };
    const onLeave = () => { if (!gyro) { tx = ty = 0; wake(); } };

    const tick = () => {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      el.style.setProperty('--tx', cx.toFixed(4));
      el.style.setProperty('--ty', cy.toFixed(4));
      // La boucle s'arrête quand la position est atteinte, et repart au prochain mouvement.
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.002 ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };

    const Ctor = (typeof DeviceOrientationEvent !== 'undefined' ? DeviceOrientationEvent : undefined) as OrientationCtor | undefined;
    let askOnTouch: (() => void) | null = null;
    if (Ctor) {
      // Android : les événements arrivent sans permission. iOS : il faut la demander lors d'un geste.
      window.addEventListener('deviceorientation', onOrient);
      if (Ctor.requestPermission) {
        askOnTouch = () => {
          window.removeEventListener('touchend', askOnTouch!);
          if (!gyro) Ctor.requestPermission!().catch(() => {});
        };
        window.addEventListener('touchend', askOnTouch, { passive: true });
      }
    }
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('deviceorientation', onOrient);
      window.removeEventListener('pointermove', onPointer);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      if (askOnTouch) window.removeEventListener('touchend', askOnTouch);
    };
  }, [ref, remountKey]);
}
