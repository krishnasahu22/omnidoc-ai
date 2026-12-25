'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, ArrowUpRight, CheckCircle2, Loader2, MessageSquare } from 'lucide-react';
import { FASTAPI_BASE_URL } from '@/lib/api';
import { cn } from '@/lib/utils';

const FEEDBACK_TOPICS = [
  'Bug Report',
  'Feature Request',
  'Question / Help',
  'General Feedback',
] as const;

type FeedbackTopic = (typeof FEEDBACK_TOPICS)[number];

function parseApiErrorDetail(detail: unknown): string {
  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object' && 'msg' in item) {
          return String((item as { msg: unknown }).msg);
        }
        return '';
      })
      .filter(Boolean);
    if (messages.length > 0) {
      return messages.join(', ');
    }
  }
  return 'Could not send your message. Please try again.';
}

export function SupportFeedbackForm() {
  const shouldReduceMotion = useReducedMotion();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState<FeedbackTopic>('Bug Report');
  const [message, setMessage] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName || !trimmedEmail || !trimmedMessage) {
      setErrorMessage('Please fill in your name, email, and message.');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch(`${FASTAPI_BASE_URL}/api/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          topic,
          message: trimmedMessage,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const msg = parseApiErrorDetail(data?.detail);
        throw new Error(msg);
      }

      /*
       * Optional Web3Forms email forwarding hook:
       * Set NEXT_PUBLIC_WEB3FORMS_KEY in frontend/.env.local to also receive
       * submissions directly in your inbox.
       *
       * const web3Key = process.env.NEXT_PUBLIC_WEB3FORMS_KEY;
       * if (web3Key) {
       *   await fetch('https://api.web3forms.com/submit', {
       *     method: 'POST',
       *     headers: { 'Content-Type': 'application/json' },
       *     body: JSON.stringify({
       *       access_key: web3Key,
       *       subject: `[OmniDoc AI] ${topic} from ${trimmedName}`,
       *       name: trimmedName,
       *       email: trimmedEmail,
       *       message: trimmedMessage,
       *     }),
       *   });
       * }
       */

      setSuccessMessage(
        data?.message ||
          "Thanks! Your message has been received. I'll review it shortly."
      );
      setName('');
      setEmail('');
      setTopic('Bug Report');
      setMessage('');
    } catch (err) {
      console.error('Feedback submission error:', err);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to reach the server. Please ensure the backend is running.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      id="support-feedback"
      aria-labelledby="support-feedback-heading"
      className="mt-16 sm:mt-20 flex justify-center"
    >
      <div className="w-full max-w-2xl rounded-3xl bg-white/90 backdrop-blur-xl border border-indigo-200/80 shadow-xl shadow-indigo-100/40 p-4 sm:p-8">
        {/* Header */}
        <div className="text-center mb-7">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-50 border border-violet-200/80 text-violet-700 font-mono text-[11px] font-medium mb-4">
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            Support &amp; Feedback
          </span>
          <h2
            id="support-feedback-heading"
            className="font-headline text-2xl sm:text-3xl font-bold tracking-tight text-slate-900"
          >
            Need help or have a{' '}
            <em className="font-display italic font-normal text-indigo-600">
              suggestion?
            </em>
          </h2>
          <p className="mt-2.5 text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
            Report a bug, ask a question, or request a feature—I&apos;ll get back to
            you soon.
          </p>
        </div>

        {/* Status Feedback Alerts */}
        <AnimatePresence initial={false}>
          {successMessage && (
            <motion.div
              key="feedback-success"
              role="status"
              data-testid="feedback-success-alert"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="mb-6 flex items-start gap-2.5 rounded-2xl bg-emerald-50/90 border border-emerald-200/90 px-4 py-3 text-sm text-emerald-800"
            >
              <CheckCircle2
                className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{successMessage}</span>
            </motion.div>
          )}

          {errorMessage && (
            <motion.div
              key="feedback-error"
              role="alert"
              data-testid="feedback-error-alert"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="mb-6 flex items-start gap-2.5 rounded-2xl bg-rose-50/90 border border-rose-200/90 px-4 py-3 text-sm text-rose-800"
            >
              <AlertCircle
                className="w-4 h-4 text-rose-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="feedback-name"
                className="font-label text-xs font-semibold text-slate-700"
              >
                Name
              </label>
              <input
                id="feedback-name"
                name="name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full min-h-[44px] rounded-xl bg-white/95 border border-indigo-200/80 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-colors"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="feedback-email"
                className="font-label text-xs font-semibold text-slate-700"
              >
                Email
              </label>
              <input
                id="feedback-email"
                name="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[44px] rounded-xl bg-white/95 border border-indigo-200/80 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-colors"
              />
            </div>
          </div>

          {/* Topic / Issue Type Pill Selector */}
          <div className="flex flex-col gap-2">
            <span className="font-label text-xs font-semibold text-slate-700">
              Topic / Issue Type
            </span>
            <div
              role="radiogroup"
              aria-label="Topic or issue type"
              className="flex flex-wrap gap-2"
            >
              {FEEDBACK_TOPICS.map((item) => {
                const isSelected = topic === item;
                return (
                  <button
                    key={item}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setTopic(item)}
                    className={cn(
                      'px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                      isSelected
                        ? 'bg-indigo-600 text-white border border-indigo-600 shadow-sm shadow-indigo-500/25'
                        : 'bg-white text-slate-600 border border-indigo-200/80 hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700'
                    )}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Message */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="feedback-message"
              className="font-label text-xs font-semibold text-slate-700"
            >
              Message
            </label>
            <textarea
              id="feedback-message"
              name="message"
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe your problem, question, or suggestion..."
              className="w-full min-h-[112px] resize-y rounded-xl bg-white/95 border border-indigo-200/80 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-colors leading-relaxed"
            />
          </div>

          {/* Submit Button */}
          <motion.button
            type="submit"
            disabled={isSubmitting}
            data-testid="feedback-submit-btn"
            whileTap={shouldReduceMotion || isSubmitting ? undefined : { scale: 0.985 }}
            className={cn(
              'w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white transition-all',
              'bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-500/25 hover:shadow-lg hover:shadow-indigo-500/30',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2',
              isSubmitting ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer'
            )}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Sending...</span>
              </>
            ) : (
              <>
                <span>Send message</span>
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </>
            )}
          </motion.button>
        </form>
      </div>
    </section>
  );
}
