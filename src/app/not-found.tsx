import Link from "next/link";
export default function NotFound() {
  return <main className="mx-auto max-w-xl p-10"><h1 className="text-3xl font-bold">Page not found</h1><p className="mt-4">This page is not available in the SafeZone foundation preview.</p><Link href="/" className="mt-6 inline-block underline">Back to home</Link></main>;
}
