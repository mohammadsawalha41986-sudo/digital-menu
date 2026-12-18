/**
 * NORIVA V5 Skeleton Loading State (§10 #31, §15).
 * Prevents layout flash while the server renders a public restaurant menu.
 */
export default function PublicMenuLoading() {
  return (
    <div
      className="min-h-screen bg-stone-950 text-stone-100 animate-pulse"
      aria-busy="true"
      aria-label="جاري تحميل المنيو · Loading menu"
      data-v5-skeleton=""
    >
      <div className="h-16 border-b border-stone-800 px-4 flex items-center justify-between max-w-7xl mx-auto">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-stone-800" />
          <div className="space-y-1.5">
            <div className="w-32 h-3.5 rounded bg-stone-800" />
            <div className="w-20 h-2.5 rounded bg-stone-900" />
          </div>
        </div>
        <div className="w-16 h-8 rounded-full bg-stone-800" />
      </div>

      <div className="max-w-7xl mx-auto px-4 py-5 space-y-6">
        <div className="w-full h-48 sm:h-64 rounded-3xl bg-stone-900 border border-stone-800" />

        <div className="flex gap-3 overflow-hidden">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="flex flex-col items-center gap-2 shrink-0">
              <div className="w-14 h-14 rounded-full bg-stone-800" />
              <div className="w-12 h-2.5 rounded bg-stone-900" />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className="rounded-2xl border border-stone-800 bg-stone-900/70 overflow-hidden">
              <div className="aspect-[16/10] bg-stone-800" />
              <div className="p-3 space-y-2">
                <div className="w-3/4 h-3.5 rounded bg-stone-800" />
                <div className="w-1/2 h-2.5 rounded bg-stone-800/70" />
                <div className="flex justify-between items-center pt-2">
                  <div className="w-14 h-4 rounded bg-stone-800" />
                  <div className="w-8 h-8 rounded-full bg-stone-800" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
