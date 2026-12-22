import React, {useEffect, useMemo, useState} from 'react';
import {
  BookOpen,
  ClipboardEdit,
  FileCheck2,
  FolderSync,
  Info,
  Moon,
  Scale,
  Sun,
  Table2,
} from 'lucide-react';
import {AboutGplModal} from './components/AboutGplModal';
import {BackupSyncModal} from './components/BackupSyncModal';
import {ClassSubjectSetup} from './components/ClassSubjectSetup';
import {DeveloperGlowEmblem} from './components/DeveloperGlowEmblem';
import {MarksEntryView} from './components/MarksEntryView';
import {ProgressReportView} from './components/ProgressReportView';
import {PWAInstallButton} from './components/PWAInstallButton';
import {TabulationSheetView} from './components/TabulationSheetView';
import {usePWAInstall} from './hooks/usePWAInstall';
import type {AppStoreData, ClassLevel, ClassWorkspace} from './types/result';
import {applyBackupImport, parseBackupFileText} from './utils/backupSync';
import {saveBlobFile} from './utils/fileDownload';
import {
  CLASS_LABELS,
  evaluateWorkspaceResults,
  formatNumber,
} from './utils/gradingEngine';
import {
  loadStoreFromIndexedDB,
  loadStoreSync,
  saveStore,
} from './utils/storage';

type ActiveTab = 'setup' | 'marks' | 'tabulation' | 'report';
type AppTheme = 'dark' | 'light';

const CLASS_ORDER: ClassLevel[] = ['6', '7', '8', '9', '10'];
const THEME_STORAGE_KEY = 'result_engine_theme';

function getInitialTheme(): AppTheme {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export default function App() {
  const [store, setStore] = useState<AppStoreData>(() => loadStoreSync());
  const [activeClass, setActiveClass] = useState<ClassLevel>('6');
  const [activeTab, setActiveTab] = useState<ActiveTab>('setup');
  const [sectionFilter, setSectionFilter] = useState<string>('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    null,
  );
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);
  const [theme, setTheme] = useState<AppTheme>(() => getInitialTheme());
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const {isInstallable, isInstalled, isIOS} = usePWAInstall();

  // Sync light / dark theme class and browser theme-color
  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage quota errors
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#14171D' : '#F2F5F9');
    }
  }, [theme]);

  // Hydrate from IndexedDB on mount if IndexedDB holds newer data
  useEffect(() => {
    let mounted = true;
    loadStoreFromIndexedDB().then((idbData) => {
      if (!mounted || !idbData) return;
      setStore((prev) => {
        const prevMax = Math.max(
          ...CLASS_ORDER.map((c) => prev[c]?.updatedAt || 0),
        );
        const idbMax = Math.max(
          ...CLASS_ORDER.map((c) => idbData[c]?.updatedAt || 0),
        );
        return idbMax > prevMax ? idbData : prev;
      });
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Persist every state change to LocalStorage + IndexedDB
  useEffect(() => {
    saveStore(store);
  }, [store]);

  const workspace = store[activeClass];
  const bn = workspace.useBengaliDigits;

  // Reset section filter if current filter does not exist in newly selected class
  useEffect(() => {
    if (
      sectionFilter !== 'ALL' &&
      !workspace.sections.includes(sectionFilter)
    ) {
      setSectionFilter('ALL');
    }
  }, [activeClass, workspace.sections, sectionFilter]);

  const evaluatedResults = useMemo(
    () => evaluateWorkspaceResults(workspace, sectionFilter),
    [workspace, sectionFilter],
  );

  const updateActiveWorkspace = (
    updater: (prev: ClassWorkspace) => ClassWorkspace,
  ) => {
    setStore((prev) => ({
      ...prev,
      [activeClass]: {
        ...updater(prev[activeClass]),
        updatedAt: Date.now(),
      },
    }));
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleExportFullBackup = async () => {
    const payload = {
      format: 'result-engine-full-v1',
      exportedAt: Date.now(),
      store,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const res = await saveBlobFile(
      blob,
      `school_result_backup_${new Date().toISOString().slice(0, 10)}.json`,
      'application/json',
    );
    if (!res.ok) {
      showToast(res.error || 'ব্যাকআপ ফাইল সেভ করা যায়নি');
      return;
    }
    showToast(
      res.path
        ? `সম্পূর্ণ ব্যাকআপ সেভ হয়েছে: ${res.path}`
        : 'সকল শ্রেণির সম্পূর্ণ ব্যাকআপ ফাইল সেভ হয়েছে',
    );
  };

  const handleExportSingleClass = async () => {
    const payload = {
      format: 'result-engine-class-v1',
      classId: activeClass,
      exportedAt: Date.now(),
      workspace,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const res = await saveBlobFile(
      blob,
      `result_class_${activeClass}_${new Date().toISOString().slice(0, 10)}.json`,
      'application/json',
    );
    if (!res.ok) {
      showToast(res.error || 'ব্যাকআপ ফাইল সেভ করা যায়নি');
      return;
    }
    showToast(
      res.path
        ? `${CLASS_LABELS[activeClass]} সেভ হয়েছে: ${res.path}`
        : `${CLASS_LABELS[activeClass]}-এর ব্যাকআপ ফাইল সেভ হয়েছে`,
    );
  };

  const handleImportBackupDirect = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseBackupFileText(text);
      if (!parsed) {
        showToast('সঠিক ব্যাকআপ JSON ফাইল নির্বাচন করুন');
        return;
      }
      const res = applyBackupImport(store, parsed, 'merge');
      setStore(res.nextStore);
      showToast(
        `স্মার্ট রিজিউম সম্পন্ন: ${formatNumber(res.classesTouched, bn)}টি শ্রেণিতে ${formatNumber(res.addedStudents, bn)} জন নতুন ও ${formatNumber(res.updatedStudents, bn)} জন শিক্ষার্থীর তথ্য যুক্ত/আপডেট হয়েছে।`,
      );
    } catch {
      showToast('ব্যাকআপ ফাইল পড়া যায়নি');
    }
  };

  const handleApplyBackupStore = (
    nextStore: AppStoreData,
    message: string,
  ) => {
    setStore(nextStore);
    showToast(message);
  };

  const handleOpenReport = (studentId: string) => {
    setSelectedStudentId(studentId);
    setActiveTab('report');
  };

  const handleUpdateRemarks = (studentId: string, remarks: string) => {
    updateActiveWorkspace((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === studentId ? {...s, remarks} : s,
      ),
    }));
  };

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'setup',
      label: 'শ্রেণি ও বিষয়',
      shortLabel: 'বিষয়',
      icon: <BookOpen className="h-4 w-4" />,
    },
    {
      id: 'marks',
      label: 'নম্বর ইনপুট',
      shortLabel: 'নম্বর',
      icon: <ClipboardEdit className="h-4 w-4" />,
    },
    {
      id: 'tabulation',
      label: 'ট্যাবুলেশন শিট',
      shortLabel: 'ট্যাবুলেশন',
      icon: <Table2 className="h-4 w-4" />,
    },
    {
      id: 'report',
      label: 'প্রগতিপত্র (PDF)',
      shortLabel: 'প্রগতিপত্র',
      icon: <FileCheck2 className="h-4 w-4" />,
    },
  ];

  const showInstallBtn = !isInstalled && (isInstallable || isIOS);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] print:min-h-0 print:bg-white print:text-slate-900 flex flex-col">
      {/* Top Navigation Bar (3-zone contract, hidden on print) */}
      <header className="no-print sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-6 px-4 sm:px-6">
          {/* Zone 1: Single-line Brand Title with App Icon */}
          <button
            type="button"
            onClick={() => setActiveTab('setup')}
            className="inline-flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight text-[var(--text-strong)] whitespace-nowrap shrink-0 cursor-pointer hover:text-[var(--accent-text)] transition-colors"
          >
            <img
              src="/icon.png"
              alt="Result Engine"
              className="h-7 w-7 rounded-lg"
            />
            <span>Result Engine</span>
            <span className="text-[11px] font-semibold text-[var(--accent-text)] font-mono-num">
              v2026.12.21
            </span>
          </button>

          {/* Zone 2: Desktop Single-Line Navigation Links */}
          <nav
            aria-label="প্রধান নেভিগেশন"
            className="hidden md:flex items-center gap-6 h-full"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative flex h-full items-center text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-[var(--accent-text)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-strong)]'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[var(--accent-bg)]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setIsBackupModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderSync className="h-3.5 w-3.5" />
              <span>ব্যাকআপ ও রিজিউম</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 sm:px-6 pt-5 pb-6 print:p-0 print:max-w-none">
        {/* Top Workspace Header: Developer Counter-Rotating Glow Emblem + Class Switcher + Theme Toggle */}
        <section className="no-print mb-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 shadow-sm">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
            {/* Left: Class Switcher, Theme Switcher, Active Workspace Summary & Quick Sync */}
            <div className="w-full lg:flex-1 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-1 overflow-x-auto max-w-full">
                  {CLASS_ORDER.map((cId) => {
                    const active = activeClass === cId;
                    return (
                      <button
                        key={cId}
                        type="button"
                        onClick={() => setActiveClass(cId)}
                        className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-strong)]'
                        }`}
                      >
                        {CLASS_LABELS[cId]}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Light & Dark Theme Switcher */}
                  <div
                    role="group"
                    aria-label="থিম পরিবর্তন"
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-1"
                  >
                    <button
                      type="button"
                      onClick={() => setTheme('light')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        theme === 'light'
                          ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-strong)]'
                      }`}
                    >
                      <Sun className="h-3.5 w-3.5" />
                      <span>লাইট</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheme('dark')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        theme === 'dark'
                          ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-strong)]'
                      }`}
                    >
                      <Moon className="h-3.5 w-3.5" />
                      <span>ডার্ক</span>
                    </button>
                  </div>

                  {showInstallBtn && <PWAInstallButton />}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--text-muted)]">
                <span className="text-sm font-semibold text-[var(--text-strong)]">
                  {workspace.schoolName}
                </span>
                <span aria-hidden="true">·</span>
                <span>{workspace.examName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">
                  {formatNumber(workspace.subjects.length, bn)} বিষয়
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num font-medium text-[var(--accent-text)]">
                  {formatNumber(workspace.students.length, bn)} শিক্ষার্থী
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => setIsBackupModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-soft-border)] bg-[var(--accent-soft-bg)] px-3 py-1.5 text-xs font-medium text-[var(--accent-soft-text)] hover:opacity-90 cursor-pointer whitespace-nowrap"
                >
                  <FolderSync className="h-3.5 w-3.5" />
                  <span>ফোন ↔ পিসি ডাটা ব্যাকআপ ও রিজিউম</span>
                </button>
              </div>
            </div>

            {/* Right: Developer Credit inside Counter-Rotating Blue-Cyan Glow Circles */}
            <DeveloperGlowEmblem />
          </div>
        </section>

        {/* Active View */}
        {activeTab === 'setup' && (
          <ClassSubjectSetup
            workspace={workspace}
            onUpdateWorkspace={updateActiveWorkspace}
            onExportBackup={handleExportFullBackup}
            onImportBackup={handleImportBackupDirect}
            onOpenBackupModal={() => setIsBackupModalOpen(true)}
          />
        )}

        {activeTab === 'marks' && (
          <MarksEntryView
            workspace={workspace}
            results={evaluatedResults}
            sectionFilter={sectionFilter}
            onSectionFilterChange={setSectionFilter}
            onUpdateWorkspace={updateActiveWorkspace}
            onOpenReport={handleOpenReport}
          />
        )}

        {activeTab === 'tabulation' && (
          <TabulationSheetView
            workspace={workspace}
            results={evaluatedResults}
            sectionFilter={sectionFilter}
            onSectionFilterChange={setSectionFilter}
            onUpdateWorkspace={updateActiveWorkspace}
            onOpenReport={handleOpenReport}
          />
        )}

        {activeTab === 'report' && (
          <ProgressReportView
            workspace={workspace}
            results={evaluatedResults}
            selectedStudentId={selectedStudentId}
            onSelectStudent={setSelectedStudentId}
            onUpdateWorkspace={updateActiveWorkspace}
            onUpdateRemarks={handleUpdateRemarks}
          />
        )}
      </main>

      {/* Bottom About & Open-Source GPL License Footer (hidden on print) */}
      <footer className="no-print border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] pb-20 md:pb-5 pt-4">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6 text-xs text-[var(--text-muted)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[var(--text-strong)]">
              Result Engine (Version 2026.12.21)
            </span>
            <span aria-hidden="true">·</span>
            <span>Developed by Niaz Morshed</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-[var(--accent-text)] font-medium">
              <Scale className="h-3.5 w-3.5" />
              <span>GNU GPL v3.0 (Open Source)</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsAboutModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-bg)] hover:text-[var(--accent-text)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Info className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            <span>অ্যাবাউট ও GPL লাইসেন্স</span>
          </button>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar (hidden on desktop and print) */}
      <nav
        aria-label="মোবাইল নেভিগেশন"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md"
      >
        <div className="grid h-14 grid-cols-4 items-center">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[var(--accent-text)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {item.icon}
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Backup & Phone <-> PC Resume Modal */}
      <BackupSyncModal
        isOpen={isBackupModalOpen}
        onClose={() => setIsBackupModalOpen(false)}
        store={store}
        activeClass={activeClass}
        onExportFullBackup={handleExportFullBackup}
        onExportSingleClass={handleExportSingleClass}
        onApplyStore={handleApplyBackupStore}
      />

      {/* About & Open-Source GPL License Modal */}
      <AboutGplModal
        isOpen={isAboutModalOpen}
        onClose={() => setIsAboutModalOpen(false)}
      />

      {/* Subtle Toast */}
      {toastMessage && (
        <div className="no-print fixed bottom-20 md:bottom-6 right-4 z-50 rounded-lg border border-[var(--accent-soft-border)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-medium text-[var(--text-primary)] shadow-lg">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
