import { useEffect, useRef, useState } from 'react';
import { CarouselSkeleton } from '@/components/ui/Skeleton';

interface LazyCarouselSectionProps {
  children: (visible: boolean) => React.ReactNode;
  rootMargin?: string;
}

export function LazyCarouselSection({
  children,
  rootMargin = '220px 0px',
}: LazyCarouselSectionProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(
    () => typeof IntersectionObserver === 'undefined'
  );

  useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [rootMargin, visible]);

  return <div ref={ref}>{visible ? children(true) : <CarouselSkeleton />}</div>;
}
