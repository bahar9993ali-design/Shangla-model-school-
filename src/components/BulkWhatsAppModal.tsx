import { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  Copy,
  ExternalLink,
  RotateCcw,
  Send,
  SkipForward,
  X,
} from 'lucide-react';
import { BulkMessageType, SchoolClass, SchoolStore } from '../types/school';
import { isSafeWhatsAppUrl } from '../utils/security';
import { buildBulkQueue, buildSafeWhatsAppHref } from '../utils/storage';
import { WhatsAppPreview } from './WhatsAppPreview';

interface BulkWhatsAppModalProps {
  isOpen: boolean;
  store: SchoolStore;
  schoolClass: SchoolClass;
  initialType: BulkMessageType;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

const MESSAGE_TYPE_LABELS: Record<BulkMessageType, string> = {
  [BulkMessageType.FEES_LETTER]: 'Fees Letter',
  [BulkMessageType.EVENT_LETTER]: 'Exam / Event Letter',
  [BulkMessageType.RESULT_SUMMARY]: 'Student Result',
};

export function BulkWhatsAppModal({
  isOpen,
  store,
  schoolClass,
  initialType,
  onClose,
  onNotify,
}: BulkWhatsAppModalProps) {
  const [messageType, setMessageType] = useState<BulkMessageType>(initialType);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sentKeys, setSentKeys] = useState<Set<string>>(() => new Set());
  const [skippedKeys, setSkippedKeys] = useState<Set<string>>(() => new Set());

  const bulkData = useMemo(
    () => buildBulkQueue(store, schoolClass, messageType),
    [store, schoolClass, messageType],
  );

  if (!isOpen) return null;

  const { queue, duplicatesRemoved, blankSkipped, totalCollected } = bulkData;
  const total = queue.length;
  const safeIndex = total > 0 ? Math.min(currentIndex, total - 1) : 0;
  const activeItem = total > 0 ? queue[safeIndex] : null;
  const sentCount = queue.filter((item) => sentKeys.has(item.key)).length;
  const allProcessed = total > 0 && sentCount + skippedKeys.size >= total;

  const handleSwitchType = (nextType: BulkMessageType) => {
    setMessageType(nextType);
    setCurrentIndex(0);
    setSentKeys(new Set());
    setSkippedKeys(new Set());
  };

  const handleAdvance = () => {
    if (safeIndex + 1 < total) {
      setCurrentIndex(safeIndex + 1);
    }
  };

  const handleMarkSentAndNext = () => {
    if (!activeItem) return;
    setSentKeys((prev) => {
      const next = new Set(prev);
      next.add(activeItem.key);
      return next;
    });
    setSkippedKeys((prev) => {
      const next = new Set(prev);
      next.delete(activeItem.key);
      return next;
    });
    onNotify(`Marked sent to ${activeItem.studentName} (${activeItem.recipientLabel}).`);
    if (safeIndex + 1 < total) {
      setCurrentIndex(safeIndex + 1);
    }
  };

  const handleSkip = () => {
    if (!activeItem) return;
    setSkippedKeys((prev) => {
      const next = new Set(prev);
      next.add(activeItem.key);
      return next;
    });
    handleAdvance();
  };

  const handleReset = () => {
    setCurrentIndex(0);
    setSentKeys(new Set());
    setSkippedKeys(new Set());
  };

  const handleCopyMessage = async () => {
    if (!activeItem) return;
    try {
      await navigator.clipboard.writeText(activeItem.message);
      onNotify(`Message copied for ${activeItem.studentName}.`);
    } catch {
      onNotify('Could not copy automatically. Please copy from preview.');
    }
  };

  const rawWaHref = activeItem
    ? buildSafeWhatsAppHref(activeItem.cleanPhone, activeItem.message)
    : '#';
  const waHref = isSafeWhatsAppUrl(rawWaHref) ? rawWaHref : '#';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D2B23]/55 p-3 sm:p-5 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-wa-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#DCE3DF] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#DCE3DF] px-5 py-3.5 sm:px-6">
          <div>
            <h2 id="bulk-wa-title" className="font-display text-lg font-bold text-[#17211E] sm:text-xl">
              Send To All — 1 Click Queue
            </h2>
            <p className="mt-0.5 text-xs text-[#52635D]">
              Class {schoolClass.name} · Parent & Sarbarah Numbers · Duplicates removed · Empty
              skipped
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bulk sender"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#52635D] hover:bg-[#EDF1EE] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="border-b border-[#EDF1EE] bg-[#F4F6F4] px-5 py-2.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#DCE3DF] bg-white p-1">
              {(Object.values(BulkMessageType) as BulkMessageType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => handleSwitchType(type)}
                  className={`min-h-[34px] whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    messageType === type
                      ? 'bg-[#155E4B] text-white'
                      : 'text-[#52635D] hover:bg-[#EDF1EE] hover:text-[#17211E]'
                  }`}
                >
                  {MESSAGE_TYPE_LABELS[type]}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#52635D]">
              <span className="tabular-nums">
                <strong className="text-[#17211E]">{total}</strong> Unique
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                <strong className="text-[#17211E]">{duplicatesRemoved}</strong> Duplicates Removed
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                <strong className="text-[#17211E]">{blankSkipped}</strong> Empty Skipped
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{totalCollected} Scanned</span>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {total === 0 || !activeItem ? (
            <div className="rounded-xl border border-[#DCE3DF] bg-[#F4F6F4] p-8 text-center">
              <p className="text-base font-semibold text-[#17211E]">
                No valid WhatsApp numbers found in Class {schoolClass.name}.
              </p>
              <p className="mt-1.5 text-sm text-[#52635D]">
                Add Parent or Sarbarah / Guardian WhatsApp numbers first. Empty numbers are skipped
                automatically.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="flex flex-col justify-between space-y-4 lg:col-span-5">
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between text-xs font-medium text-[#52635D]">
                      <span>Queue Position (100 slot class)</span>
                      <span className="font-mono font-semibold tabular-nums text-[#155E4B]">
                        {safeIndex + 1}/{total}
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#EDF1EE]">
                      <div
                        className="h-full rounded-full bg-[#155E4B] transition-all duration-200"
                        style={{ width: `${(sentCount / total) * 100}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] tabular-nums text-[#52635D]">
                      {sentCount} sent · {skippedKeys.size} skipped · {total - sentCount - skippedKeys.size} left
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#DCE3DF] bg-[#F4F6F4] p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-[#52635D]">
                          Roll #{activeItem.rollNumber} · {activeItem.recipientLabel}
                        </p>
                        <p className="mt-0.5 font-display text-xl font-bold text-[#17211E]">
                          {activeItem.studentName}
                        </p>
                      </div>
                      {sentKeys.has(activeItem.key) && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#166534]">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Sent
                        </span>
                      )}
                    </div>
                    <p className="mt-2.5 font-mono text-sm font-semibold tabular-nums text-[#155E4B]">
                      +{activeItem.cleanPhone}
                    </p>
                    <p className="text-[11px] text-[#52635D]">Saved as: {activeItem.rawPhone}</p>
                  </div>

                  {allProcessed && (
                    <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-xs font-medium text-[#166534]">
                      All {total} unique contacts in Class {schoolClass.name} have been processed.
                    </div>
                  )}

                  <div className="space-y-2">
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleMarkSentAndNext()}
                      className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#128C7E] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#075E54]"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      Send Next ({safeIndex + 1}/{total})
                      <ExternalLink className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
                    </a>

                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                        disabled={safeIndex === 0}
                        className="flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-[#DCE3DF] bg-white px-2 text-xs font-medium text-[#17211E] hover:bg-[#EDF1EE] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        Prev
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyMessage}
                        className="flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-[#DCE3DF] bg-white px-2 text-xs font-medium text-[#17211E] hover:bg-[#EDF1EE] cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy
                      </button>
                      <button
                        type="button"
                        onClick={handleSkip}
                        className="flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-[#DCE3DF] bg-white px-2 text-xs font-medium text-[#17211E] hover:bg-[#EDF1EE] cursor-pointer"
                      >
                        <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                        Skip
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[#EDF1EE] pt-3">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52635D] hover:text-[#155E4B] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset Queue
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="text-xs font-medium text-[#52635D] hover:text-[#17211E] cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>

              <div className="space-y-4 lg:col-span-7">
                <WhatsAppPreview
                  message={activeItem.message}
                  senderTitle={store.schoolName}
                  showLetterhead={messageType !== BulkMessageType.RESULT_SUMMARY}
                  principalName={store.principalName}
                />

                <div className="rounded-xl border border-[#DCE3DF] bg-white">
                  <div className="border-b border-[#EDF1EE] px-4 py-2 text-xs font-semibold text-[#17211E]">
                    Collected Unique Queue ({total})
                  </div>
                  <div className="max-h-44 divide-y divide-[#F4F6F4] overflow-y-auto">
                    {queue.map((item, idx) => {
                      const isCurrent = idx === safeIndex;
                      const isSent = sentKeys.has(item.key);
                      const isSkipped = skippedKeys.has(item.key);
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => setCurrentIndex(idx)}
                          className={`flex w-full items-center justify-between gap-3 px-4 py-2 text-left text-xs transition-colors cursor-pointer ${
                            isCurrent ? 'bg-[#E8F2EE]' : 'hover:bg-[#F4F6F4]'
                          }`}
                        >
                          <div className="min-w-0 flex-1 truncate">
                            <span className="mr-2 font-mono tabular-nums text-[#52635D]">
                              {idx + 1}/{total}
                            </span>
                            <span className="font-semibold text-[#17211E]">{item.studentName}</span>
                            <span className="ml-1.5 text-[#52635D]">({item.recipientLabel})</span>
                          </div>
                          <div className="flex shrink-0 items-center gap-3">
                            <span className="font-mono tabular-nums text-[#52635D]">
                              +{item.cleanPhone}
                            </span>
                            <span
                              className={`w-14 text-right font-medium ${
                                isSent
                                  ? 'text-[#166534]'
                                  : isSkipped
                                    ? 'text-[#A67C2E]'
                                    : isCurrent
                                      ? 'text-[#155E4B]'
                                      : 'text-[#869690]'
                              }`}
                            >
                              {isSent ? 'Sent' : isSkipped ? 'Skipped' : isCurrent ? 'Next' : 'Queued'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
