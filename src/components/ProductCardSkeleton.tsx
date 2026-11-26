import React from 'react';

export default function ProductCardSkeleton() {
  return (
    <div className="metallic-card rounded-xl sm:rounded-2xl p-3 sm:p-5 flex flex-col justify-between animate-shimmer relative overflow-hidden border border-[#143225]/60 min-h-[210px] sm:min-h-[250px] shadow-sm select-none">
      <div>
        {/* Top Meta Bar */}
        <div className="flex items-start justify-between gap-1.5 sm:gap-2 mb-2 sm:mb-3">
          <div className="h-4 sm:h-6 w-16 sm:w-28 rounded-md sm:rounded-lg bg-zinc-800/80" />
          <div className="h-4 sm:h-6 w-12 sm:w-20 rounded bg-zinc-800/80" />
        </div>

        {/* Title Lines */}
        <div className="space-y-1.5 sm:space-y-2 mt-2 sm:mt-4">
          <div className="h-3.5 sm:h-5 w-5/6 rounded bg-zinc-800/90" />
          <div className="h-3 sm:h-4 w-1/2 rounded bg-zinc-800/60" />
        </div>
      </div>

      {/* Price & Action Section */}
      <div className="mt-3 sm:mt-6 pt-2.5 sm:pt-4 border-t border-[#143225]/40 flex flex-col gap-2 sm:gap-3">
        <div>
          <div className="h-2.5 sm:h-3.5 w-16 sm:w-24 rounded bg-zinc-800/50 mb-1 sm:mb-2" />
          <div className="h-5 sm:h-8 w-24 sm:w-36 rounded-md bg-zinc-800/90" />
        </div>

        {/* Buttons Skeleton */}
        <div className="grid grid-cols-2 gap-1.5 sm:gap-2 mt-1">
          <div className="h-7 sm:h-10 rounded-lg sm:rounded-xl bg-zinc-800/70" />
          <div className="h-7 sm:h-10 rounded-lg sm:rounded-xl bg-zinc-800/80" />
        </div>
      </div>
    </div>
  );
}
