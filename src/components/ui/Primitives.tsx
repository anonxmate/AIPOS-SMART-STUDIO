import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  PauseCircle,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import type { FeatureStatus } from '../../types/aipos';

export const STUDIO_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function PageHeader({
  title,
  subtitle,
  maturity = 'Implemented (Demo)',
  actions,
}: {
  title: string;
  subtitle: string;
  maturity?: FeatureStatus;
  actions?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: STUDIO_EASE }}
      className="flex flex-col gap-5 border-b-2 border-[#0A0A0A] pb-6 dark:border-[#F5F5F5] sm:flex-row sm:items-end sm:justify-between"
    >
      <div className="min-w-0">
        <p className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span className="border border-amber-600 px-1.5 py-px text-[11px] font-semibold tracking-[0.08em] text-amber-700 dark:border-amber-400 dark:text-amber-400">
            DEMO
          </span>
          <span>{maturity}</span>
          <span aria-hidden="true" className="h-3 w-px bg-slate-300 dark:bg-slate-600" />
          <span>No live billing or external publishing</span>
        </p>
        <h1 className="text-3xl font-bold tracking-[-0.03em] text-[#0A0A0A] dark:text-[#F5F5F5] sm:text-[2.6rem] sm:leading-[1.05]">
          {title}
        </h1>
        <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">{subtitle}</p>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </motion.div>
  );
}

export function StatusText({
  tone,
  label,
}: {
  tone: 'green' | 'amber' | 'red' | 'blue' | 'slate';
  label: string;
}) {
  const styles = {
    green: 'text-emerald-700 dark:text-emerald-400',
    amber: 'text-amber-700 dark:text-amber-400',
    red: 'text-rose-700 dark:text-rose-400',
    blue: 'text-blue-700 dark:text-blue-400',
    slate: 'text-slate-600 dark:text-slate-400',
  }[tone];

  const Icon =
    tone === 'green'
      ? CheckCircle2
      : tone === 'amber'
        ? AlertTriangle
        : tone === 'red'
          ? ShieldAlert
          : tone === 'blue'
            ? Clock
            : PauseCircle;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${styles}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function SectionCard({
  title,
  meta,
  action,
  children,
  className = '',
  delay = 0,
}: {
  title?: string;
  meta?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay, ease: STUDIO_EASE }}
      className={`rounded-lg border border-[#E4E4E7] bg-white p-5 transition-colors dark:border-[#2A2A2A] dark:bg-[#111111] ${className}`}
    >
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7]/70 pb-3 dark:border-[#2A2A2A]">
          <div>
            {title && (
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#0A0A0A] dark:text-[#F5F5F5]">{title}</h2>
            )}
            {meta && <p className="mt-0.5 text-xs text-[#52525B] dark:text-[#A1A1AA]">{meta}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </motion.section>
  );
}

export function AnimatedProgressBar({
  pct,
  tone = 'blue',
  className = '',
}: {
  pct: number;
  tone?: 'blue' | 'emerald' | 'amber' | 'rose';
  className?: string;
}) {
  const fillColor = {
    blue: 'bg-blue-700 dark:bg-blue-500',
    emerald: 'bg-emerald-600 dark:bg-emerald-500',
    amber: 'bg-amber-600 dark:bg-amber-500',
    rose: 'bg-rose-600 dark:bg-rose-500',
  }[tone];

  return (
    <div className={`h-1 w-full overflow-hidden bg-slate-200 dark:bg-[#222222] ${className}`}>
      <motion.div
        initial={{ scaleX: 0 }}
        animate={{ scaleX: Math.max(0, Math.min(1, pct / 100)) }}
        transition={{ duration: 0.45, ease: STUDIO_EASE }}
        style={{ transformOrigin: 'left center' }}
        className={`h-full w-full ${fillColor}`}
      />
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  danger = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.18, ease: STUDIO_EASE }}
            className="w-full max-w-md rounded-lg border border-[#E4E4E7] bg-white p-6 shadow-2xl dark:border-[#2A2A2A] dark:bg-[#111111]"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 id="confirm-dialog-title" className="text-base font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                {title}
              </h3>
              <button
                type="button"
                onClick={onCancel}
                className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-blue-600 dark:hover:bg-[#1A1A1A]"
                aria-label="Close confirmation dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-sm text-[#52525B] dark:text-[#A1A1AA]">{message}</p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={onCancel}
                className="rounded-md border border-[#E4E4E7] bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-slate-200 dark:hover:bg-[#222222]"
              >
                Cancel
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={onConfirm}
                className={`rounded-md px-4 py-2 text-xs font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  danger
                    ? 'bg-rose-600 hover:bg-rose-700 focus-visible:outline-rose-600'
                    : 'bg-blue-700 hover:bg-blue-800 focus-visible:outline-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500'
                }`}
              >
                {confirmLabel}
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ToastNotice({
  notice,
  onDismiss,
}: {
  notice: { id: string; message: string; tone: 'success' | 'error' | 'info'; onUndo?: () => void } | null;
  onDismiss: () => void;
}) {
  return (
    <AnimatePresence>
      {notice && (
        <motion.div
          key={notice.id}
          initial={{ opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.97 }}
          transition={{ duration: 0.18, ease: STUDIO_EASE }}
          className="fixed right-4 bottom-4 z-50 flex max-w-md items-center gap-3 rounded-lg border border-[#E4E4E7] bg-white px-4 py-3 text-sm text-[#0A0A0A] shadow-xl dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
          role="status"
          aria-live="polite"
        >
          {notice.tone === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : notice.tone === 'error' ? (
            <XCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
          )}
          <span className="flex-1 text-xs font-medium">{notice.message}</span>
          {notice.onUndo && (
            <button
              type="button"
              onClick={() => {
                notice.onUndo?.();
                onDismiss();
              }}
              className="shrink-0 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
            >
              Undo
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            className="shrink-0 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
