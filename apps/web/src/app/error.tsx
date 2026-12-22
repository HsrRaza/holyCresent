"use client";
export default function PortalError({ reset }: { reset: () => void }) {
  return (
    <main role="alert" className="mx-auto max-w-lg p-10">
      <h1 className="text-xl font-semibold">This page couldn’t load</h1>
      <p className="my-4">Check your connection and try again.</p>
      <button
        type="button"
        className="rounded-lg bg-[#142B4A] px-5 py-3 text-white"
        onClick={() => {
          reset();
          window.location.reload();
        }}
      >
        Try again
      </button>
    </main>
  );
}
