'use client';

import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

interface GlassModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export default function GlassModal({ isOpen, onClose, title, children }: GlassModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            onClick={onClose}
            className="absolute inset-0 bg-[#081410]/55 will-change-[opacity]"
          />

          {/* Bottom-sheet on mobile, centered card on desktop */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-[520px] bg-white rounded-t-[28px] sm:rounded-[28px] px-5 pt-3.5 pb-6 sm:p-6 shadow-lg sm:shadow-2xl z-10 border border-[#E3E8E4] max-h-[90vh] overflow-y-auto will-change-transform"
          >
            {/* Mobile grab bar */}
            <div className="w-11 h-1.5 rounded-full bg-[#D9DFDB] mx-auto mb-3.5 sm:hidden" />

            {title && (
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E3E8E4]">
                <h3 className="text-lg font-extrabold tracking-tight text-[#0E1F1A]">
                  {title}
                </h3>
                <button
                  onClick={onClose}
                  aria-label="Tutup"
                  className="rounded-xl p-2 text-[#66746E] hover:text-[#0E1F1A] hover:bg-[#F4F6F3] transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="text-[#0E1F1A]">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
