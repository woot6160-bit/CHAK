import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { CheckCircle2, AlertTriangle, Sparkles, Info, X, Bell } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ToastContainerProps {
  onOpenNotifications?: () => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ onOpenNotifications }) => {
  const { notifications, markNotificationRead } = useApp();
  const [activeToasts, setActiveToasts] = useState<typeof notifications>([]);

  useEffect(() => {
    if (notifications.length > 0) {
      const latest = notifications[0];
      if (Date.now() - latest.timestamp < 4000 && !latest.read) {
        setActiveToasts(prev => {
          if (prev.some(t => t.id === latest.id)) return prev;
          return [latest, ...prev.slice(0, 2)];
        });

        const timer = setTimeout(() => {
          setActiveToasts(prev => prev.filter(t => t.id !== latest.id));
        }, 4500);

        return () => clearTimeout(timer);
      }
    }
  }, [notifications]);

  const dismissToast = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setActiveToasts(prev => prev.filter(t => t.id !== id));
    markNotificationRead(id);
  };

  if (activeToasts.length === 0) return null;

  return (
    <div className="no-print fixed top-16 right-3 sm:right-6 z-[9990] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      <AnimatePresence>
        {activeToasts.map((toast) => {
          const typeStyles = {
            success: {
              border: 'border-emerald-200 border-l-4 border-l-emerald-600',
              bg: 'bg-white/98',
              glow: 'shadow-[0_12px_30px_-8px_rgba(6,95,70,0.18)]',
              icon: <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            },
            warning: {
              border: 'border-amber-200 border-l-4 border-l-amber-500',
              bg: 'bg-white/98',
              glow: 'shadow-[0_12px_30px_-8px_rgba(180,83,9,0.16)]',
              icon: <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            },
            update: {
              border: 'border-[#e0cfa0] border-l-4 border-l-[#b08826]',
              bg: 'bg-white/98',
              glow: 'shadow-[0_12px_30px_-8px_rgba(176,136,38,0.18)]',
              icon: <Sparkles className="w-5 h-5 text-[#b08826] shrink-0" />
            },
            error: {
              border: 'border-rose-200 border-l-4 border-l-rose-600',
              bg: 'bg-white/98',
              glow: 'shadow-[0_12px_30px_-8px_rgba(225,29,72,0.16)]',
              icon: <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            },
            info: {
              border: 'border-blue-200 border-l-4 border-l-blue-600',
              bg: 'bg-white/98',
              glow: 'shadow-[0_12px_30px_-8px_rgba(37,99,235,0.16)]',
              icon: <Info className="w-5 h-5 text-blue-600 shrink-0" />
            }
          }[toast.type as 'success' | 'warning' | 'update' | 'error' | 'info'] || {
            border: 'border-[#e0cfa0] border-l-4 border-l-[#b08826]',
            bg: 'bg-white/98',
            glow: 'shadow-[0_12px_30px_-8px_rgba(20,32,27,0.14)]',
            icon: <Bell className="w-5 h-5 text-[#b08826] shrink-0" />
          };

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -15, scale: 0.9 }}
              transition={{ duration: 0.2 }}
              onClick={() => {
                if (onOpenNotifications) onOpenNotifications();
                dismissToast(toast.id);
              }}
              className={`pointer-events-auto p-3.5 rounded-2xl border ${typeStyles.border} ${typeStyles.bg} ${typeStyles.glow} backdrop-blur-xl flex items-start gap-3 cursor-pointer hover:bg-[#fcfbf8] active:scale-[0.98] transition-all text-[#14201b]`}
            >
              {typeStyles.icon}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <h4 className="text-xs sm:text-sm font-bold truncate text-[#0f291e]">
                    {toast.title}
                  </h4>
                  <span className="text-[10px] text-[#7a857e] shrink-0">
                    เมื่อสักครู่
                  </span>
                </div>
                <p className="text-xs text-[#4b5851] mt-0.5 leading-snug line-clamp-2">
                  {toast.message}
                </p>
              </div>

              <button
                onClick={(e) => dismissToast(toast.id, e)}
                className="p-1 rounded-lg text-[#7a857e] hover:text-[#14201b] hover:bg-stone-100 transition-colors shrink-0 -mr-1 -mt-1 cursor-pointer"
                title="ปิดการแจ้งเตือน"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
