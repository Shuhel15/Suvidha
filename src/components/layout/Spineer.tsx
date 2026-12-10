
export default function Spinner() {
  return (
    <div
      className="min-h-screen w-full px-4 pb-16 pt-28 sm:px-6 lg:px-8"
      role="status"
      aria-busy="true"
    >
      <span className="sr-only">Loading page content...</span>

      <div
        aria-hidden="true"
        className="mx-auto max-w-7xl animate-pulse space-y-8"
      >
        <div className="rounded-4xl border border-[#B11226]/10 bg-white/70 p-6 shadow-[0_20px_55px_rgba(84,46,16,0.06)] sm:p-9">
          <div className="h-5 w-32 rounded-full bg-[#EDE0BE]" />
          <div className="mt-5 h-10 w-3/4 max-w-xl rounded-2xl bg-[#EDE0BE] sm:h-12" />
          <div className="mt-3 h-4 w-full max-w-2xl rounded-full bg-[#EDE0BE]/80" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="h-24 rounded-2xl border border-[#B11226]/10 bg-white/60 p-5 shadow-inner shadow-black/5"
            >
              <div className="h-4 w-1/2 rounded-full bg-[#EDE0BE]" />
              <div className="mt-4 h-3 w-3/4 rounded-full bg-[#EDE0BE]/80" />
            </div>
          ))}
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="h-56 rounded-3xl border border-[#B11226]/10 bg-white/60 p-6 shadow-inner shadow-black/5"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="h-12 w-12 rounded-2xl bg-[#EDE0BE]" />
                <div className="h-6 w-24 rounded-full bg-[#EDE0BE]/80" />
              </div>
              <div className="mt-6 h-5 w-2/3 rounded-lg bg-[#EDE0BE]" />
              <div className="mt-3 h-4 w-full rounded-full bg-[#EDE0BE]/80" />
              <div className="mt-2 h-4 w-4/5 rounded-full bg-[#EDE0BE]/80" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}