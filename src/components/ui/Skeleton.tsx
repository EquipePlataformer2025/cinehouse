export function SkeletonBox({ className = '' }: { className?: string }) {
  return <div className={`skeleton-shimmer rounded-xl ${className}`} aria-hidden="true" />;
}

export function CarouselSkeleton({ titleWidth = 'w-44' }: { titleWidth?: string }) {
  return (
    <section className="px-4 sm:px-6 lg:px-12 py-4">
      <SkeletonBox className={`h-6 ${titleWidth} mb-4`} />
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
        {Array.from({ length: 6 }).map((_, idx) => (
          <SkeletonBox key={idx} className="aspect-[2/3] w-full" />
        ))}
      </div>
    </section>
  );
}

export function HeroSkeleton() {
  return (
    <div className="relative h-[70vh] min-h-[460px] max-h-[760px] w-full bg-surface overflow-hidden">
      <div className="skeleton-shimmer absolute inset-0" />
      <div className="absolute inset-x-0 bottom-16 px-4 sm:px-6 lg:px-12 space-y-4 max-w-2xl">
        <SkeletonBox className="h-10 w-3/4" />
        <SkeletonBox className="h-5 w-1/2" />
        <SkeletonBox className="h-16 w-full" />
        <div className="flex gap-3">
          <SkeletonBox className="h-12 w-36" />
          <SkeletonBox className="h-12 w-40" />
        </div>
      </div>
    </div>
  );
}
