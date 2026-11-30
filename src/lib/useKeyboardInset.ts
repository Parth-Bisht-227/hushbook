// Phones: the on-screen keyboard covers the bottom of the page, but fixed bottom sheets stay put
// behind it. visualViewport tells us what is actually visible, so a sheet can sit just above the
// keyboard and shrink to fit (works on Android Chrome and iPhone Safari).
import { useEffect, useState, type CSSProperties } from "react";

type Inset = { bottom: number; height: number };

export function useKeyboardInset(active = true): Inset {
  const [inset, setInset] = useState<Inset>({ bottom: 0, height: 0 });
  useEffect(() => {
    const vv = window.visualViewport;
    if (!active || !vv) return;
    const update = () => {
      const bottom = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      // under ~80px is browser chrome moving, not a keyboard
      setInset({ bottom: bottom > 80 ? Math.round(bottom) : 0, height: Math.round(vv.height) });
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, [active]);
  return inset;
}

/** Style for a bottom sheet (phones only) while the keyboard is open. */
export function useSheetStyle(open: boolean): CSSProperties | undefined {
  const k = useKeyboardInset(open);
  if (!open || window.matchMedia("(min-width: 640px)").matches) return undefined;
  // glide with the keyboard instead of jumping (both when it opens and when it closes)
  const glide: CSSProperties = { transition: "bottom 220ms cubic-bezier(.2,.8,.2,1), max-height 220ms cubic-bezier(.2,.8,.2,1)" };
  if (!k.bottom) return glide;
  return { ...glide, bottom: k.bottom, maxHeight: k.height - 8, paddingBottom: 12 };
}
