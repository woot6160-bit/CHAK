import React from 'react';

interface BottomNavProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, setActiveTab }) => {
  const navItems = [
    { id: 'attendance', label: 'เช็กชื่อ', icon: '📝' },
    { id: 'assignments', label: 'งาน', icon: '🎨' },
    { id: 'pp5-grade', label: 'คะแนน ปพ.5', icon: '📋' },
    { id: 'term-daily', label: 'เวลา ปพ.5', icon: '📅' },
    { id: 'summary', label: 'สรุป', icon: '📊' },
    { id: 'reports', label: 'รายงาน', icon: '📑' },
    { id: 'history', label: 'ประวัติ', icon: '⏳' },
    { id: 'manage', label: 'จัดการ', icon: '⚙️' },
  ];

  return (
    <nav className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-2xl border-t border-[#e6e0d0] shadow-[0_-6px_24px_-8px_rgba(20,32,27,0.12)] safe-area-bottom">
      <div className="grid grid-cols-8 gap-0.5 px-0.5 py-1.5">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center py-1.5 px-0.5 rounded-xl transition-all cursor-pointer active:scale-95 relative ${
                isActive
                  ? 'bg-[#faf6ea] text-[#064e3b] border border-[#dec98b] shadow-xs'
                  : 'text-[#647068] hover:text-[#14201b]'
              }`}
            >
              <span className={`text-lg transition-transform ${isActive ? 'scale-110' : ''}`}>
                {item.icon}
              </span>
              <span className={`text-[10px] font-medium tracking-tight leading-none mt-1 truncate max-w-full ${isActive ? 'font-bold text-[#8f6d18]' : ''}`}>
                {item.label}
              </span>
              {isActive && (
                <div className="absolute -bottom-1 w-4 h-0.5 bg-gradient-to-r from-[#065f46] to-[#c9a227] rounded-full" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
