'use client';

import { useState, useEffect, type ReactNode } from 'react';
import { AlertTriangle, Info, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from './ui';
import { APPLE_SPRINGS, useAppleReducedMotion } from '../lib/apple-motion';

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'primary';
  icon?: 'trash' | 'warning' | 'info';
}

export interface AlertOptions {
  title?: string;
  message: string;
  buttonText?: string;
  icon?: 'warning' | 'error' | 'info';
}

type DialogState =
  | ({ type: 'confirm' } & ConfirmOptions & { resolve: (val: boolean) => void })
  | ({ type: 'alert' } & AlertOptions & { resolve: () => void });

let activeDialogSetter: ((d: DialogState | null) => void) | null = null;

export function confirmModal(options: ConfirmOptions | string): Promise<boolean> {
  const opts: ConfirmOptions = typeof options === 'string' ? { message: options } : options;
  if (!activeDialogSetter) {
    if (typeof window !== 'undefined') {
      return Promise.resolve(window.confirm(opts.message));
    }
    return Promise.resolve(false);
  }
  return new Promise<boolean>((resolve) => {
    activeDialogSetter?.({
      type: 'confirm',
      ...opts,
      resolve,
    });
  });
}

export function alertModal(options: AlertOptions | string): Promise<void> {
  const opts: AlertOptions = typeof options === 'string' ? { message: options } : options;
  if (!activeDialogSetter) {
    if (typeof window !== 'undefined') {
      window.alert(opts.message);
    }
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    activeDialogSetter?.({
      type: 'alert',
      ...opts,
      resolve,
    });
  });
}

export function useConfirm() {
  return { confirm: confirmModal, alert: alertModal };
}

export function ConfirmDialogProvider({ children }: { children?: ReactNode }) {
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const reduced = useAppleReducedMotion();

  useEffect(() => {
    activeDialogSetter = setDialog;
    return () => {
      activeDialogSetter = null;
    };
  }, []);

  const handleClose = () => {
    if (!dialog) return;
    if (dialog.type === 'confirm') {
      dialog.resolve(false);
    } else {
      dialog.resolve();
    }
    setDialog(null);
  };

  const handleConfirm = () => {
    if (!dialog) return;
    if (dialog.type === 'confirm') {
      dialog.resolve(true);
    } else {
      dialog.resolve();
    }
    setDialog(null);
  };

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <>
      {children}
      <AnimatePresence>
        {dialog && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-y-auto">
            <motion.div
              key="confirm-scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={reduced ? APPLE_SPRINGS.reduced : { duration: 0.18, ease: 'easeOut' }}
              className="fixed inset-0 bg-black/35 backdrop-blur-[6px]"
              onClick={handleClose}
            />
            <motion.div
              key="confirm-card"
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 8 }}
              animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 6 }}
              transition={reduced ? APPLE_SPRINGS.reduced : APPLE_SPRINGS.ui}
              className="apple-popover relative w-full max-w-md rounded-[22px] overflow-hidden"
            >
              <div className="flex items-center justify-between px-5 h-14 border-b border-ink/[0.06] dark:border-white/[0.08]">
                <div className="flex items-center gap-2.5">
                  {dialog.type === 'confirm' && (dialog.variant === 'danger' || !dialog.variant) ? (
                    <div className="w-8 h-8 rounded-full bg-[#FF3B30]/12 text-[#FF3B30] flex items-center justify-center shrink-0">
                      <Trash2 className="w-4 h-4" />
                    </div>
                  ) : dialog.icon === 'warning' || dialog.icon === 'error' ? (
                    <div className="w-8 h-8 rounded-full bg-[#FF9500]/15 text-[#CC7700] flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-4 h-4" />
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-lilac text-plum flex items-center justify-center shrink-0">
                      <Info className="w-4 h-4" />
                    </div>
                  )}
                  <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                    {dialog.title || (dialog.type === 'confirm' ? 'Confirm Action' : 'Notice')}
                  </h3>
                </div>
                <button
                  onClick={handleClose}
                  aria-label="Close"
                  className="hv-icon w-7 h-7 rounded-full bg-ink/[0.05] flex items-center justify-center text-ink/50 hover:text-ink hover:bg-ink/[0.1]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="p-5">
                <p className="text-sm text-ink/80 leading-relaxed">{dialog.message}</p>
                <div className="mt-6 flex items-center justify-end gap-2.5">
                  {dialog.type === 'confirm' ? (
                    <>
                      <Button variant="ghost" onClick={handleClose}>
                        {dialog.cancelText || 'Cancel'}
                      </Button>
                      <Button
                        variant={dialog.variant === 'primary' ? 'primary' : 'danger'}
                        onClick={handleConfirm}
                      >
                        {dialog.confirmText || 'Confirm'}
                      </Button>
                    </>
                  ) : (
                    <Button variant="primary" onClick={handleConfirm}>
                      {dialog.buttonText || 'OK'}
                    </Button>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
