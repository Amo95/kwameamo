import Skeleton from "@/components/Skeleton";

// Without this the Wall's own loading state (a grid of notes) would show here.
export default function OwnerLoading() {
  return (
    <section className="mx-auto w-full max-w-xl rounded-3xl border border-border p-5 sm:p-6">
      <Skeleton className="h-6 w-40" />
      <Skeleton className="mt-3 h-4 w-64" />
      <Skeleton className="mt-6 h-12 w-full" />
      <Skeleton className="mt-3 h-12 w-full" />
    </section>
  );
}
