import React from 'react';
import { CheckCheck } from 'lucide-react';
import { SchoolLogo } from './SchoolLogo';

interface WhatsAppPreviewProps {
  message: string;
  senderTitle?: string;
  timestamp?: string;
  showLetterhead?: boolean;
  principalName?: string;
  dateLabel?: string;
}

/**
 * Safely parses WhatsApp-style *bold* and _italic_ formatting into React nodes
 * without using innerHTML injection.
 */
function renderFormattedLine(line: string, lineIdx: number): React.ReactNode {
  const tokens: React.ReactNode[] = [];
  const regex = /(\*[^*\n]+\*|_[^_\n]+_)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(line.slice(lastIndex, match.index));
    }
    const raw = match[0];
    if (raw.startsWith('*') && raw.endsWith('*') && raw.length > 2) {
      tokens.push(
        <strong key={`${lineIdx}-b-${tokenIdx}`} className="font-semibold text-[#111B21]">
          {raw.slice(1, -1)}
        </strong>,
      );
    } else if (raw.startsWith('_') && raw.endsWith('_') && raw.length > 2) {
      tokens.push(
        <em key={`${lineIdx}-i-${tokenIdx}`} className="italic text-[#2A3942]">
          {raw.slice(1, -1)}
        </em>,
      );
    } else {
      tokens.push(raw);
    }
    lastIndex = match.index + raw.length;
    tokenIdx += 1;
  }

  if (lastIndex < line.length) {
    tokens.push(line.slice(lastIndex));
  }

  return (
    <span key={`line-${lineIdx}`}>
      {tokens.length > 0 ? tokens : '\u00A0'}
      {'\n'}
    </span>
  );
}

export function WhatsAppPreview({
  message,
  senderTitle = 'Shangla Model High School',
  timestamp = '12:30 PM',
  showLetterhead = false,
  principalName,
  dateLabel,
}: WhatsAppPreviewProps) {
  const lines = message.split('\n');

  return (
    <div className="overflow-hidden rounded-xl border border-[#DCE3DF] bg-[#EFEAE2]">
      {/* WhatsApp-like top bar */}
      <div className="flex items-center gap-3 bg-[#075E54] px-4 py-2.5 text-white">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white p-0.5">
          <SchoolLogo size={28} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold leading-tight">{senderTitle}</p>
          <p className="truncate text-[11px] text-white/80">Official School Message Preview</p>
        </div>
      </div>

      {/* Chat canvas */}
      <div className="p-4 sm:p-5">
        {showLetterhead && (
          <div className="mb-3 rounded-lg border border-[#D4CBB8] bg-white px-4 py-3">
            <div className="flex items-center gap-3 border-b border-[#E8E2D5] pb-2.5">
              <SchoolLogo size={38} />
              <div>
                <p className="font-display text-base font-bold text-[#155E4B]">
                  Shangla Model High School
                </p>
                <p className="text-[11px] text-[#52635D]">Official School Letterhead</p>
              </div>
            </div>
            {(principalName || dateLabel) && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#52635D]">
                {principalName && <span>Principal: {principalName}</span>}
                {dateLabel && <span>Date: {dateLabel}</span>}
              </div>
            )}
          </div>
        )}

        <div className="ml-auto max-w-full rounded-lg rounded-tr-none bg-[#D9FDD3] px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#111B21] shadow-sm sm:max-w-[92%]">
          <div className="whitespace-pre-wrap break-words">
            {lines.map((line, i) => renderFormattedLine(line, i))}
          </div>
          <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-[#667781]">
            <span className="tabular-nums">{timestamp}</span>
            <CheckCheck className="h-3.5 w-3.5 text-[#53BDEB]" aria-hidden="true" />
          </div>
        </div>
      </div>
    </div>
  );
}
