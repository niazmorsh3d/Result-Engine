import React, {useState} from 'react';
import {
  CheckCircle2,
  Download,
  FileJson,
  GitMerge,
  RefreshCw,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import type {AppStoreData, ClassLevel} from '../types/result';
import {
  applyBackupImport,
  parseBackupFileText,
  type BackupPreviewInfo,
} from '../utils/backupSync';
import {CLASS_LABELS, formatNumber} from '../utils/gradingEngine';

interface BackupSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  store: AppStoreData;
  activeClass: ClassLevel;
  onExportFullBackup: () => Promise<void>;
  onExportSingleClass: () => Promise<void>;
  onApplyStore: (nextStore: AppStoreData, message: string) => void;
}

export const BackupSyncModal: React.FC<BackupSyncModalProps> = ({
  isOpen,
  onClose,
  store,
  activeClass,
  onExportFullBackup,
  onExportSingleClass,
  onApplyStore,
}) => {
  const [preview, setPreview] = useState<BackupPreviewInfo | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const bn = store[activeClass].useBengaliDigits;

  const handleFilePick = async (file: File) => {
    setErrorMsg(null);
    setPreview(null);
    setFileName(file.name);
    try {
      const text = await file.text();
      const parsed = parseBackupFileText(text);
      if (!parsed) {
        setErrorMsg(
          'সঠিক ব্যাকআপ JSON ফাইল নির্বাচন করুন। অনুগ্রহ করে এই অ্যাপ থেকে সেভ করা .json ফাইল দিন।',
        );
        return;
      }
      setPreview(parsed);
    } catch {
      setErrorMsg('ব্যাকআপ ফাইল পড়া যায়নি।');
    }
  };

  const handleApply = (mode: 'merge' | 'replace') => {
    if (!preview) return;
    const result = applyBackupImport(store, preview, mode);
    const msg =
      mode === 'merge'
        ? `স্মার্ট রিজিউম সম্পন্ন: ${formatNumber(result.classesTouched, bn)}টি শ্রেণিতে ${formatNumber(result.addedStudents, bn)} জন নতুন ও ${formatNumber(result.updatedStudents, bn)} জন শিক্ষার্থীর তথ্য আপডেট হয়েছে।`
        : `সম্পূর্ণ ব্যাকআপ রিস্টোর হয়েছে (${formatNumber(result.classesTouched, bn)}টি শ্রেণি)।`;
    onApplyStore(result.nextStore, msg);
    setPreview(null);
    setFileName('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 text-[var(--text-primary)] shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[var(--text-strong)]">
              ফাইল ব্যাকআপ ও ফোন ↔ পিসি রিজিউম
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              ফোনে আংশিক নম্বর ইনপুট দিয়ে ফাইল সেভ করুন এবং পিসিতে ইম্পোর্ট করে ঠিক সেই জায়গা থেকেই কাজ চালিয়ে যান।
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-strong)] cursor-pointer"
            aria-label="বন্ধ করুন"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Step 1: Export from current device */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-text)]">
              <Smartphone className="h-4 w-4" />
              <span>১. বর্তমান ডিভাইসের কাজ ফাইল হিসেবে সেভ করুন</span>
            </div>
            <p className="mt-1.5 text-xs text-[var(--text-muted)]">
              সেভ করা `.json` ফাইলটি ফোন থেকে পিসিতে বা পিসি থেকে ফোনে পাঠিয়ে রাখুন।
            </p>
            <div className="mt-3 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  await onExportFullBackup();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>সকল শ্রেণির ব্যাকআপ সেভ (.json)</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  await onExportSingleClass();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-bg)] cursor-pointer whitespace-nowrap"
              >
                <FileJson className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>শুধু {CLASS_LABELS[activeClass]} সেভ</span>
              </button>
            </div>
          </div>

          {/* Step 2: Import & Resume on this device */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-text)]">
              <Upload className="h-4 w-4" />
              <span>২. অন্য ডিভাইসের ব্যাকআপ ফাইল থেকে কাজ রিজিউম করুন</span>
            </div>
            <p className="mt-1.5 text-xs text-[var(--text-muted)]">
              স্মার্ট রিজিউম ব্যবহার করলে এই ডিভাইসের আগের অন্যান্য শ্রেণি বা শিক্ষার্থীর ডাটা না মুছেই নতুন কাজ যুক্ত হবে।
            </p>

            <label className="mt-3 inline-flex items-center gap-2 rounded-lg border border-dashed border-[var(--accent-bg)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-medium text-[var(--text-primary)] hover:opacity-90 cursor-pointer">
              <Upload className="h-4 w-4 text-[var(--accent-text)]" />
              <span>
                {fileName
                  ? `নির্বাচিত ফাইল: ${fileName}`
                  : 'ব্যাকআপ ফাইল (.json) নির্বাচন করুন'}
              </span>
              <input
                type="file"
                accept=".json,application/json,text/plain,*/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFilePick(file);
                  e.target.value = '';
                }}
              />
            </label>

            {errorMsg && (
              <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-300">
                {errorMsg}
              </div>
            )}

            {preview && (
              <div className="mt-4 space-y-3 rounded-xl border border-[var(--accent-soft-border)] bg-[var(--bg-surface)] p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    বৈধ ব্যাকআপ ফাইল পাওয়া গেছে
                  </span>
                  {preview.exportedAt && (
                    <span className="text-[11px] text-[var(--text-muted)] font-mono-num">
                      {new Date(preview.exportedAt).toLocaleString('bn-BD')}
                    </span>
                  )}
                </div>

                <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] text-xs">
                  {preview.classes.map((cls) => (
                    <div
                      key={cls.classId}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                    >
                      <div>
                        <span className="font-semibold text-[var(--text-strong)]">
                          {CLASS_LABELS[cls.classId]}
                        </span>
                        <span className="ml-2 text-[var(--text-muted)]">
                          · {cls.examName}
                        </span>
                      </div>
                      <div className="font-mono-num text-[var(--accent-text)]">
                        {formatNumber(cls.studentsCount, bn)} শিক্ষার্থী ·{' '}
                        {formatNumber(cls.subjectsCount, bn)} বিষয়
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleApply('merge')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-bg)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] cursor-pointer whitespace-nowrap"
                  >
                    <GitMerge className="h-3.5 w-3.5" />
                    <span>স্মার্ট রিজিউম / মার্জ (আগের ডাটা রেখে)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleApply('replace')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-medium text-amber-800 dark:text-amber-300 hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>সম্পূর্ণ রিপ্লেস করুন</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
