import React, { useState } from 'react';
import { AppProvider } from './context/AppContext';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { AttendanceTab } from './components/AttendanceTab';
import { AssignmentsTab } from './components/AssignmentsTab';
import { SummaryTab } from './components/SummaryTab';
import { ReportsTab } from './components/ReportsTab';
import { TermDailyAttendanceTab } from './components/TermDailyAttendanceTab';
import { PP5CourseGradeReport } from './components/PP5CourseGradeReport';
import { HistoryTab } from './components/HistoryTab';
import { ManageTab } from './components/ManageTab';
import { ToastContainer } from './components/ToastContainer';
import { AtelierMotionBackdrop, AtelierTabStage } from './components/MotionAtelierDecor';

export function AppContent() {
  const [activeTab, setActiveTab] = useState<string>('attendance');

  return (
    <div className="min-h-screen starry-bg text-[#14201b] flex flex-col selection:bg-[#d4af37]/25 selection:text-[#14201b] pb-20 md:pb-8 relative overflow-x-hidden">
      {/* Ambient Motion Graphics Atelier Backdrop */}
      <AtelierMotionBackdrop />

      {/* Floating Live Toast Notifications */}
      <ToastContainer />

      {/* Main Top Header */}
      <Header activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Main Content Area with Smooth Tab Motion */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 relative z-10">
        <AtelierTabStage activeKey={activeTab}>
          {activeTab === 'attendance' && <AttendanceTab />}
          {activeTab === 'assignments' && <AssignmentsTab />}
          {activeTab === 'pp5-grade' && <PP5CourseGradeReport />}
          {activeTab === 'term-daily' && <TermDailyAttendanceTab />}
          {activeTab === 'summary' && <SummaryTab />}
          {activeTab === 'reports' && <ReportsTab />}
          {activeTab === 'history' && <HistoryTab />}
          {activeTab === 'manage' && <ManageTab />}
        </AtelierTabStage>
      </main>

      {/* Mobile Sticky Bottom Navigation */}
      <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
