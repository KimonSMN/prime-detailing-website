import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { useLocation } from "react-router-dom";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

const SmoothScrollContext = createContext<RefObject<Lenis | null> | null>(null);

export function useSmoothScroll() {
  return useContext(SmoothScrollContext);
}

export default function SmoothScrollProvider({
  children,
}: {
  children: ReactNode;
}) {
  const scrollRef = useRef<Lenis | null>(null);
  const { pathname, hash } = useLocation();

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      scrollRef.current?.destroy();
      scrollRef.current = reducedMotion.matches
        ? null
        : new Lenis({
            autoRaf: true,
            lerp: 0.14,
            syncTouch: false,
            anchors: true,
          });
    };
    update();
    reducedMotion.addEventListener("change", update);
    return () => {
      reducedMotion.removeEventListener("change", update);
      scrollRef.current?.destroy();
      scrollRef.current = null;
    };
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const target = hash
        ? document.getElementById(decodeURIComponent(hash.slice(1)))
        : null;
      if (target) {
        if (scrollRef.current) scrollRef.current.scrollTo(target);
        else target.scrollIntoView();
      } else if (scrollRef.current)
        scrollRef.current.scrollTo(0, { immediate: true });
      else window.scrollTo(0, 0);
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname, hash]);

  return (
    <SmoothScrollContext.Provider value={scrollRef}>
      {children}
    </SmoothScrollContext.Provider>
  );
}
