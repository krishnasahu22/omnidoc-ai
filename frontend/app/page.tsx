import { Hero } from '@/components/Hero';
import { BentoGrid } from '@/components/BentoGrid';
import { SupportFeedbackForm } from '@/components/SupportFeedbackForm';

export default function HomePage() {
  return (
    <main id="top" className="mx-auto max-w-6xl px-3 sm:px-6 lg:px-8 pb-section pt-gutter-xl overflow-x-hidden">
      <Hero />
      <BentoGrid />
      <SupportFeedbackForm />
    </main>
  );
}
