/** The shop's layout while its data arrives: heading, pills, 4:5 cards. */
export default function ShopLoading() {
  return (
    <section className="bg-paper">
      <div className="mx-auto max-w-6xl px-4 pt-10 pb-20 md:px-8 md:pt-16 md:pb-28">
        <div className="mb-4 h-10 w-40 animate-pulse bg-stone-200/70" />
        <div className="mb-8 h-3 w-56 animate-pulse bg-stone-200/50" />

        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-11 w-24 animate-pulse rounded-full bg-stone-200/70"
            />
          ))}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 md:mt-8 md:gap-x-5 md:gap-y-10 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i}>
              <div className="aspect-[4/5] animate-pulse rounded-md bg-stone-200" />
              <div className="mt-3 space-y-2">
                <div className="h-3.5 w-3/4 animate-pulse bg-stone-200" />
                <div className="h-2.5 w-1/3 animate-pulse bg-stone-200" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
