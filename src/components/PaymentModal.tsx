import React from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface PaymentModalProps {
  orderId: number | null;
  onClose: () => void;
  onPay: (orderId: number, method: string) => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({ orderId, onClose, onPay }) => {
  if (!orderId) return null;

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      >
        <motion.div 
          initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
          className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl"
        >
          <h2 className="text-xl font-bold mb-4">Select Payment Method</h2>
          <div className="grid grid-cols-1 gap-3">
            {['Cash', 'Card', 'Transfer'].map(method => (
              <button 
                key={method}
                onClick={() => onPay(orderId, method)}
                className="w-full py-3 rounded-xl border border-stone-200 hover:border-emerald-500 hover:bg-emerald-50 transition-all font-bold"
              >
                {method}
              </button>
            ))}
          </div>
          <button 
            onClick={onClose}
            className="w-full mt-4 py-2 text-stone-500 hover:text-stone-900 transition-colors"
          >
            Cancel
          </button>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
