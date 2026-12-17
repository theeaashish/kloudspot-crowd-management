import Link from "next/link";

export default function Overview() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Overview</h1>
      <Link className="py-3 text-accent-700 underline" href="/crowd-entries">
        Crowd entries
      </Link>
    </>
  );
}
