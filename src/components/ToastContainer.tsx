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

  // Watch for new notifications to show as transient toasts (up to 3 at a time)
  useEffect(() => {
    if (notifications.length > 0) {
      const latest = notifications[0];
      // Only show if created within last 4 seconds and not read
      if (Date.now() - latest.timestamp < 4000 && !latest.read) {
        setActiveToasts(prev => {
          if (prev.some(t => t.id === latest.id)) return prev;
          return [latest, ...prev.slice(0, 2)];
        });

        // Auto dismiss after 4.5 seconds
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
    <div className="fixed top-16 right-3 sm:right-6 z-[9990] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      <AnimatePresence>
        {activeToasts.map((toast) => {
          const typeStyles = {
            success: {
              border: 'border-emerald-500/50',
              bg: 'bg-[#032317]/95',
              glow: 'shadow-[0_8px_25px_rgba(16,185,129,0.35)]',
              icon: <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            },
            warning: {
              border: 'border-amber-500/50',
              bg: 'bg-[#211503]/95',
              glow: 'shadow-[0_8px_25px_rgba(245,158,11,0.35)]',
              icon: <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            },
            update: {
              border: 'border-[#d4af37]/60',
              bg: 'bg-[#1e1704]/95',
              glow: 'shadow-[0_8px_25px_rgba(212,175,55,0.35)]',
              icon: <Sparkles className="w-5 h-5 text-[#d4af37] shrink-0" />
            },
            error: {
              border: 'border-rose-500/60',
              bg: 'bg-[#230508]/95',
              glow: 'shadow-[0_8px_25px_rgba(244,63,94,0.35)]',
              icon: <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            },
            info: {
              border: 'border-blue-500/50',
              bg: 'bg-[#041726]/95',
              glow: 'shadow-[0_8px_25px_rgba(59,130,246,0.35)]',
              icon: <Info className="w-5 h-5 text-blue-400 shrink-0" />
            }
          }[toast.type as 'success' | 'warning' | 'update' | 'error' | 'info'] || {
            border: 'border-[#d4af37]/50',
            bg: 'bg-[#041c14]/95',
            glow: 'shadow-[0_8px_25px_rgba(212,175,55,0.3)]',
            icon: <Bell className="w-5 h-5 text-[#d4af37] shrink-0" />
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
              className={`pointer-events-auto p-3.5 rounded-2xl border ${typeStyles.border} ${typeStyles.bg} ${typeStyles.glow} backdrop-blur-xl flex items-start gap-3 cursor-pointer hover:brightness-110 active:scale-95 transition-all text-[#fcfbf7]`}
            >
              {typeStyles.icon}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <h4 className="text-xs sm:text-sm font-bold truncate text-[#fcfbf7]">
                    {toast.title}
                  </h4>
                  <span className="text-[10px] text-gray-400 shrink-0">
                    เมื่อสักครู่
                  </span>
                </div>
                <p className="text-xs text-gray-300 mt-0.5 leading-snug line-clamp-2">
                  {toast.message}
                </p>
              </div>

              <button
                onClick={(e) => dismissToast(toast.id, e)}
                className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors shrink-0 -mr-1 -mt-1 cursor-pointer"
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
