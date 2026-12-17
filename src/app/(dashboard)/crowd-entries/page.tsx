import Link from "next/link";

export default function CrowdEntries() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Crowd entries</h1>
      <Link className="py-3 text-accent-700 underline" href="/overview">
        Overview
      </Link>
    </>
  );
}
