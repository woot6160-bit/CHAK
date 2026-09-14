import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../context/AppContext';
import {
  BellRing,
  X,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Info,
  Trash2,
  CheckCheck,
  Send
} from 'lucide-react';

interface NotificationDrawerProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen: controlledIsOpen,
  onClose: controlledOnClose
}) => {
  const {
    notifications,
    isNotificationModalOpen,
    closeNotificationModal,
    addNotification,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    clearNotifications
  } = useApp();

  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : isNotificationModalOpen;
  const onClose = controlledOnClose || closeNotificationModal;

  const [notifFilter, setNotifFilter] = useState<'all' | 'unread'>('all');

  const unreadCount = notifications.filter(n => !n.read).length;
  const filteredNotifications = notifications.filter(n => notifFilter === 'all' || !n.read);

  const handleSendTestNotification = () => {
    const samples = [
      { title: 'บันทึกการเช็กชื่อสำเร็จ', msg: 'บันทึกข้อมูลการเช็กชื่อนักเรียนเรียบร้อยแล้ว ข้อมูลซิงค์ขึ้นระบบคลาวด์', type: 'success' as const },
      { title: 'อัปเดตคะแนนผลงานศิลปะ', msg: 'บันทึกคะแนนและคำติชมชิ้นงานวาดภาพเรียบร้อยแล้ว', type: 'update' as const },
      { title: 'แจ้งเตือนกำหนดส่งงาน', msg: 'รายการชิ้นงานศิลปะครบกำหนดส่งสัปดาห์นี้', type: 'warning' as const },
      { title: 'คลาวด์ Firebase ซิงค์อัตโนมัติ', msg: 'ระบบทำการสำรองและเชื่อมโยงฐานข้อมูลเรียลไทม์', type: 'info' as const }
    ];
    const sample = samples[Math.floor(Math.random() * samples.length)];
    addNotification(sample.title, sample.msg, sample.type);
  };

  if (typeof document === 'undefined') return null;

  return (
    <AnimatePresence>
      {isOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[10000] flex items-start justify-end p-2 sm:p-5 bg-black/80 backdrop-blur-md animate-in fade-in duration-150"
            onClick={(e) => {
              if (e.target === e.currentTarget) onClose();
            }}
          >
            <motion.div
              initial={{ opacity: 0, x: 60, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 60, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="bg-[#041c14] border-2 border-[#d4af37]/45 rounded-3xl w-full max-w-md p-4 sm:p-5 shadow-[0_20px_60px_rgba(0,0,0,0.95)] relative text-[#fcfbf7] mt-1 sm:mt-10 max-h-[92vh] flex flex-col"
            >
              {/* Drawer Top Header */}
              <div className="flex items-center justify-between pb-3 border-b border-[#d4af37]/25 relative z-10 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-[#d4af37]/20 border border-[#d4af37]/40 flex items-center justify-center text-[#d4af37] shadow-inner">
                    <BellRing className="w-5 h-5 text-[#f3d375]" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm sm:text-base text-[#fcfbf7] leading-tight">
                      การแจ้งเตือน & ประวัติกิจกรรม
                    </h3>
                    <p className="text-[10px] text-gray-400">
                      ระบบบันทึกและการแจ้งเตือนอัตโนมัติ
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-8 h-8 rounded-full hover:bg-white/10 text-gray-400 hover:text-white flex items-center justify-center cursor-pointer active:scale-90 transition-all"
                  title="ปิดหน้าต่าง"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Action Toolbar & Filters */}
              <div className="py-2.5 flex items-center justify-between gap-2 border-b border-white/5 shrink-0">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setNotifFilter('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      notifFilter === 'all'
                        ? 'bg-[#d4af37] text-[#02130c] shadow-sm'
                        : 'bg-white/5 text-gray-400 hover:text-white'
                    }`}
                  >
                    ทั้งหมด ({notifications.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifFilter('unread')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      notifFilter === 'unread'
                        ? 'bg-[#10b981] text-white shadow-sm'
                        : 'bg-white/5 text-gray-400 hover:text-white'
                    }`}
                  >
                    ยังไม่อ่าน
                    {unreadCount > 0 && (
                      <span className="px-1.5 py-0.2 bg-emerald-950 text-emerald-300 text-[10px] font-black rounded-full">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[#d4af37] hover:underline flex items-center gap-1 cursor-pointer active:scale-95"
                      title="ทำเครื่องหมายว่าอ่านแล้วทั้งหมด"
                    >
                      <CheckCheck className="w-3.5 h-3.5" /> อ่านทั้งหมด
                    </button>
                  )}
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={clearNotifications}
                      className="text-rose-400 hover:underline flex items-center gap-1 cursor-pointer active:scale-95 ml-1"
                      title="ล้างรายการทั้งหมด"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> ล้าง
                    </button>
                  )}
                </div>
              </div>

              {/* Notification Items List */}
              <div className="flex-1 overflow-y-auto space-y-2 py-2.5 pr-1 scrollbar-thin scrollbar-thumb-[#d4af37]/30">
                {filteredNotifications.length === 0 ? (
                  <div className="py-10 px-4 text-center text-gray-400 flex flex-col items-center justify-center">
                    <div className="w-12 h-12 rounded-2xl bg-[#02140d] border border-[#d4af37]/30 flex items-center justify-center text-[#d4af37] mb-3 shadow-inner">
                      <CheckCircle2 className="w-6 h-6 text-[#10b981]" />
                    </div>
                    <p className="text-sm font-bold text-[#fcfbf7]">
                      {notifFilter === 'unread' ? 'ไม่มีการแจ้งเตือนที่ยังไม่ได้อ่าน' : 'ไม่มีรายการแจ้งเตือน'}
                    </p>
                    <p className="text-xs text-gray-400 mt-1 max-w-xs">
                      เมื่อมีการเช็กชื่อ เพิ่มนักเรียน บันทึกคะแนน หรือส่งออกรายงาน จะมีข้อความแจ้งเตือนขึ้นที่นี่
                    </p>

                    <button
                      type="button"
                      onClick={handleSendTestNotification}
                      className="mt-4 px-3.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#d4af37]/30 to-[#10b981]/30 hover:from-[#d4af37]/40 hover:to-[#10b981]/40 text-[#f3d375] border border-[#d4af37]/50 flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all shadow-md"
                    >
                      <Send className="w-3.5 h-3.5" /> กดเพื่อทดสอบส่งการแจ้งเตือน
                    </button>
                  </div>
                ) : (
                  filteredNotifications.map((notif) => {
                    const timeStr = new Date(notif.timestamp).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                    return (
                      <div
                        key={notif.id}
                        className={`p-3 rounded-2xl border transition-all flex items-start gap-2.5 group relative ${
                          notif.read
                            ? 'bg-white/[0.02] border-white/5 opacity-75 hover:opacity-100 hover:bg-white/[0.04]'
                            : 'bg-white/[0.06] border-[#d4af37]/45 shadow-[0_4px_15px_rgba(0,0,0,0.3)]'
                        }`}
                      >
                        {/* Type Icon */}
                        <div className="mt-0.5 shrink-0">
                          {notif.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                          {notif.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-400" />}
                          {notif.type === 'update' && <Sparkles className="w-4 h-4 text-[#d4af37]" />}
                          {notif.type === 'error' && <AlertTriangle className="w-4 h-4 text-rose-400" />}
                          {notif.type === 'info' && <Info className="w-4 h-4 text-blue-400" />}
                        </div>

                        {/* Content */}
                        <div
                          className="flex-1 min-w-0 cursor-pointer"
                          onClick={() => markNotificationRead(notif.id)}
                          title="คลิกเพื่อทำเครื่องหมายว่าอ่านแล้ว"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <h4 className="text-xs sm:text-sm font-bold text-[#fcfbf7] truncate">
                              {notif.title}
                            </h4>
                            <span className="text-[10px] text-gray-400 shrink-0 font-mono">
                              {timeStr}
                            </span>
                          </div>
                          <p className="text-xs text-gray-300 mt-0.5 leading-snug">
                            {notif.message}
                          </p>
                        </div>

                        {/* Delete Single Item Action */}
                        <button
                          type="button"
                          onClick={() => deleteNotification(notif.id)}
                          className="opacity-40 group-hover:opacity-100 p-1 text-gray-400 hover:text-rose-400 hover:bg-rose-500/20 rounded-lg transition-all cursor-pointer shrink-0 -mr-1"
                          title="ลบการแจ้งเตือนนี้"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Bottom Quick Test Bar */}
              {filteredNotifications.length > 0 && (
                <div className="pt-2 border-t border-white/5 flex items-center justify-between shrink-0">
                  <span className="text-[10px] text-gray-400">
                    บันทึกล่าสุด {notifications.length} รายการ
                  </span>
                  <button
                    type="button"
                    onClick={handleSendTestNotification}
                    className="text-[11px] font-bold text-[#f3d375] hover:underline flex items-center gap-1 cursor-pointer active:scale-95"
                  >
                    <Send className="w-3 h-3" /> ทดสอบการแจ้งเตือน
                  </button>
                </div>
              )}
            </motion.div>
          </div>,
          document.body
        )}
    </AnimatePresence>
  );
};
