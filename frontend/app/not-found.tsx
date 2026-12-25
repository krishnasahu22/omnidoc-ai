import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-2xl px-gutter-md py-section text-center flex flex-col items-center gap-gutter-md">
      <h1 className="font-headline text-headline-lg text-light-on-surface">
        Page not{' '}
        <em className="font-display italic font-normal text-light-primary">found.</em>
      </h1>
      <p className="font-body text-body-md text-light-on-surface-variant">
        The document tool or workspace route you requested does not exist.
      </p>
      <Link
        href="/"
        className="inline-flex items-center px-gutter-xl py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors"
      >
        Return to OmniDoc AI
      </Link>
    </main>
  );
}
