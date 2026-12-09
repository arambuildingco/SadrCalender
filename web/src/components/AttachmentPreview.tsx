import { formatBytes } from '../lib/format';
import type { ReportAttachment } from '../lib/types';
import { CloseIcon, PaperclipIcon } from './icons';

export function isPdfAttachment(attachment: ReportAttachment): boolean {
  return (
    attachment.mimeType === 'application/pdf' || /\.pdf$/i.test(attachment.originalName)
  );
}

export function AttachmentPreview({
  attachment,
  onClose,
}: {
  attachment: ReportAttachment;
  onClose: () => void;
}) {
  return (
    <div className="attach-preview">
      <div className="attach-preview-head">
        <span className="small strong truncate">{attachment.originalName}</span>
        <div className="row" style={{ gap: 6 }}>
          <a
            className="btn btn-ghost btn-sm"
            href={attachment.url}
            target="_blank"
            rel="noreferrer"
          >
            بازکردن در تب جدید
          </a>
          <button type="button" className="close-btn" onClick={onClose} aria-label="بستن پیش‌نمایش">
            <CloseIcon width={15} height={15} />
          </button>
        </div>
      </div>

      <div className="attach-preview-body">
        {attachment.kind === 'IMAGE' ? (
          <img src={attachment.url} alt={attachment.originalName} />
        ) : attachment.kind === 'VIDEO' ? (
          <video src={attachment.url} controls playsInline preload="metadata" />
        ) : isPdfAttachment(attachment) ? (
          <iframe src={attachment.url} title={attachment.originalName} />
        ) : (
          <div className="attach-preview-empty">
            <PaperclipIcon width={28} height={28} />
            <span>پیش‌نمایش این نوع فایل در مرورگر پشتیبانی نمی‌شود.</span>
            <a href={attachment.url} target="_blank" rel="noreferrer">
              دانلود فایل
            </a>
          </div>
        )}
      </div>

      <div className="tiny muted">
        {formatBytes(attachment.size)} — {attachment.mimeType}
      </div>
    </div>
  );
}
