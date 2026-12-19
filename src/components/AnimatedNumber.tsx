import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../hooks/useEnvironment';

interface AnimatedNumberProps {
  value: number;
  suffix?: string;
  prefix?: string;
  duration?: number;
  className?: string;
  ariaLabel?: string;
  format?: (value: number) => string;
}

function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

export function AnimatedNumber({
  value,
  suffix = '',
  prefix = '',
  duration = 950,
  className,
  ariaLabel,
  format = formatNumber,
}: AnimatedNumberProps) {
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const [inView, setInView] = useState(false);
  const [display, setDisplay] = useState(0);
  const previousRef = useRef(0);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduced) {
      setInView(true);
      return;
    }
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -4% 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [reduced]);

  useEffect(() => {
    if (reduced) {
      previousRef.current = value;
      setDisplay(value);
      hasAnimatedRef.current = true;
      return;
    }
    if (!inView) return;
    const from = hasAnimatedRef.current ? previousRef.current : 0;
    const to = value;
    if (from === to) {
      setDisplay(to);
      hasAnimatedRef.current = true;
      return;
    }
    let raf = 0;
    let start: number | null = null;
    const runDuration = hasAnimatedRef.current ? Math.min(duration, 520) : duration;
    const tick = (time: number) => {
      if (start === null) start = time;
      const progress = Math.min(1, (time - start) / runDuration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = from + (to - from) * eased;
      setDisplay(current);
      previousRef.current = current;
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        previousRef.current = to;
        setDisplay(to);
        hasAnimatedRef.current = true;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, inView, reduced, duration]);

  const finalText = `${prefix}${format(value)}${suffix}`;
  return (
    <span ref={ref} className={className} aria-label={ariaLabel ?? finalText} data-counter-value={value}>
      <span aria-hidden="true">
        {prefix}
        {format(display)}
        {suffix}
      </span>
    </span>
  );
}
