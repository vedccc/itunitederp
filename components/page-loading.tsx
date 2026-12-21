export function PageLoading() {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse space-y-4">
      <div className="h-9 w-72 rounded-lg bg-panel" />
      <div className="h-20 rounded-xl bg-panel" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => <div key={i} className="h-20 rounded-xl bg-panel" />)}
      </div>
      <div className="h-72 rounded-xl bg-panel" />
    </div>
  );
}
