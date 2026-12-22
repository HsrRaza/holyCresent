export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="space-y-4 p-8">
      <div className="skeleton" />
      <div className="skeleton" />
    </div>
  );
}
