/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  className?: string;
  maxWidth?: string;
}

export default function Modal({ isOpen, onClose, title, children, className, maxWidth = 'max-w-2xl' }: ModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-neo-text/50"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className={cn(
              "relative w-full bg-neo-surface border-3 border-neo-border rounded-lg overflow-hidden overflow-y-auto max-h-[90vh]",
              maxWidth,
              className
            )}
            style={{ boxShadow: '8px 8px 0px 0px #1a1a1a' }}
          >
            <div className="flex items-center justify-between p-6 border-b-3 border-neo-border">
              <h2 className="text-xl font-black text-neo-text">{title}</h2>
              <button 
                onClick={onClose}
                className="p-2 hover:bg-rose-200 rounded-lg text-neo-text border-2 border-neo-border transition-colors"
                style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function ConfirmModal({ 
  isOpen, 
  onClose, 
  onConfirm, 
  title, 
  message, 
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'brand'
}: { 
  isOpen: boolean; 
  onClose: () => void; 
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'brand' | 'danger';
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="space-y-6">
        <p className="text-neo-text/70 font-medium">{message}</p>
        <div className="flex gap-4">
          <button 
            onClick={onClose}
            className="flex-1 py-3 bg-neo-bg hover:bg-neo-bg/80 text-neo-text font-black rounded-lg border-3 border-neo-border transition-all"
            style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
          >
            {cancelText}
          </button>
          <button 
            onClick={() => { onConfirm(); onClose(); }}
            className={cn(
              "flex-1 py-3 text-neo-text font-black rounded-lg border-3 border-neo-border transition-all",
              variant === 'brand' ? "bg-brand-yellow" : "bg-rose-300"
            )}
            style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </Modal>
  );
}
