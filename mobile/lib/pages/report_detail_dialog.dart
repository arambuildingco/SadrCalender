import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../app_scope.dart';
import '../core/api_client.dart';
import '../core/format.dart';
import '../core/jalali.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/ui.dart';

Future<void> showReportDetailDialog(
  BuildContext context, {
  required Report report,
  required bool canEdit,
  required VoidCallback onChanged,
  required ValueChanged<Report> onEdit,
  required Future<void> Function(Report report) onDelete,
}) {
  return showDialog<void>(
    context: context,
    builder: (_) => _ReportDetailDialog(
      report: report,
      canEdit: canEdit,
      onChanged: onChanged,
      onEdit: onEdit,
      onDelete: onDelete,
    ),
  );
}

class _ReportDetailDialog extends StatefulWidget {
  const _ReportDetailDialog({
    required this.report,
    required this.canEdit,
    required this.onChanged,
    required this.onEdit,
    required this.onDelete,
  });

  final Report report;
  final bool canEdit;
  final VoidCallback onChanged;
  final ValueChanged<Report> onEdit;
  final Future<void> Function(Report report) onDelete;

  @override
  State<_ReportDetailDialog> createState() => _ReportDetailDialogState();
}

class _ReportDetailDialogState extends State<_ReportDetailDialog> {
  late Report _report = widget.report;
  String _error = '';

  Future<void> _deleteAttachment(ReportAttachment attachment) async {
    final confirmed = await confirmDialog(context, 'این پیوست حذف شود؟', confirmLabel: 'حذف پیوست');
    if (!confirmed || !mounted) return;
    setState(() => _error = '');
    try {
      await AppScope.client(context).api(
        '/api/reports/${_report.id}/attachments/${attachment.id}',
        method: 'DELETE',
      );
      if (!mounted) return;
      setState(() {
        _report = _copyWithoutAttachment(_report, attachment.id);
      });
      widget.onChanged();
    } catch (error) {
      if (mounted) setState(() => _error = errorMessage(error));
    }
  }

  Report _copyWithoutAttachment(Report report, String attachmentId) {
    return Report(
      id: report.id,
      authorId: report.authorId,
      reportDate: report.reportDate,
      title: report.title,
      content: report.content,
      hoursWorked: report.hoursWorked,
      progress: report.progress,
      visibility: report.visibility,
      projectId: report.projectId,
      taskId: report.taskId,
      createdAt: report.createdAt,
      updatedAt: report.updatedAt,
      reportDateJalali: report.reportDateJalali,
      author: report.author,
      project: report.project,
      task: report.task,
      attachments:
          report.attachments.where((item) => item.id != attachmentId).toList(),
    );
  }

  Future<void> _deleteReport() async {
    final confirmed = await confirmDialog(
      context,
      'گزارش «${_report.title}» حذف شود؟',
      confirmLabel: 'حذف گزارش',
    );
    if (!confirmed || !mounted) return;
    await widget.onDelete(_report);
    if (mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.rtl,
      child: Dialog(
        insetPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 22),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        child: ConstrainedBox(
          constraints: BoxConstraints(
            maxWidth: 760,
            maxHeight: MediaQuery.sizeOf(context).height - 48,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 14, 10, 10),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        _report.title,
                        style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                      ),
                    ),
                    IconButton(
                      tooltip: 'بستن',
                      onPressed: () => Navigator.of(context).pop(),
                      icon: const Icon(Icons.close, size: 19),
                      color: AppColors.textMuted,
                    ),
                  ],
                ),
              ),
              const Divider(height: 1),
              Flexible(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      if (_error.isNotEmpty) ...[
                        ErrorNote(message: _error),
                        const SizedBox(height: 12),
                      ],
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          AppAvatar(
                            name: _report.author.fullName,
                            url: _report.author.avatarUrl,
                            size: 30,
                          ),
                          Text(
                            _report.author.fullName,
                            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                          ),
                          Text(
                            formatJalaliLong(_report.reportDate),
                            style: const TextStyle(fontSize: 11, color: AppColors.textMuted),
                          ),
                          if (_report.hoursWorked != null)
                            Text(
                              '${toFa(formatNumber(_report.hoursWorked!))} ساعت کارکرد',
                              style: const TextStyle(fontSize: 11, color: AppColors.textMuted),
                            ),
                          AppBadge(
                            label: visibilityLabels[_report.visibility] ?? _report.visibility,
                            tone: _report.visibility == 'PRIVATE' ? 'slate' : 'green',
                          ),
                        ],
                      ),
                      if (_report.project != null) ...[
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 12,
                          runSpacing: 4,
                          children: [
                            Text('پروژه: ${_report.project!.name}',
                                style: const TextStyle(fontSize: 12, color: AppColors.textSoft)),
                            if (_report.task != null)
                              Text('تسک: ${_report.task!.title}',
                                  style:
                                      const TextStyle(fontSize: 12, color: AppColors.textSoft)),
                          ],
                        ),
                      ],
                      const SizedBox(height: 14),
                      Text(
                        _report.content,
                        style: const TextStyle(fontSize: 13, color: AppColors.textSoft, height: 2),
                      ),
                      if (_report.attachments.isNotEmpty) ...[
                        const SizedBox(height: 18),
                        const Text('پیوست‌ها',
                            style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700)),
                        const SizedBox(height: 8),
                        Wrap(
                          spacing: 10,
                          runSpacing: 10,
                          children: [
                            for (final attachment in _report.attachments)
                              _AttachmentTile(
                                attachment: attachment,
                                canEdit: widget.canEdit,
                                onOpen: () => _openAttachment(attachment),
                                onRemove: () => _deleteAttachment(attachment),
                              ),
                          ],
                        ),
                      ],
                      const SizedBox(height: 16),
                      Text(
                        'ثبت‌شده در ${formatJalali(_report.createdAt)} — آخرین ویرایش ${formatJalali(_report.updatedAt)}',
                        style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted),
                      ),
                    ],
                  ),
                ),
              ),
              const Divider(height: 1),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
                child: Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  alignment: WrapAlignment.end,
                  children: [
                    if (widget.canEdit) ...[
                      SoftButton(
                        label: 'ویرایش گزارش',
                        onPressed: () {
                          Navigator.of(context).pop();
                          widget.onEdit(_report);
                        },
                      ),
                      DangerButton(
                        label: 'حذف',
                        icon: Icons.delete_outline,
                        onPressed: _deleteReport,
                      ),
                    ],
                    GhostButton(
                      label: 'بستن',
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _openAttachment(ReportAttachment attachment) async {
    final url = AppScope.client(context).resolveUrl(attachment.url);
    if (attachment.isImage) {
      await showDialog<void>(
        context: context,
        builder: (dialogContext) => Directionality(
          textDirection: TextDirection.rtl,
          child: Dialog(
            backgroundColor: Colors.black,
            insetPadding: const EdgeInsets.all(16),
            child: Stack(
              children: [
                InteractiveViewer(
                  child: Image.network(url, fit: BoxFit.contain),
                ),
                Positioned(
                  top: 4,
                  left: 4,
                  child: IconButton(
                    onPressed: () => Navigator.of(dialogContext).pop(),
                    icon: const Icon(Icons.close, color: Colors.white),
                  ),
                ),
              ],
            ),
          ),
        ),
      );
      return;
    }

    final launched = await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
    if (!launched && mounted) showNotice(context, 'باز کردن پیوست ممکن نشد.');
  }
}

class _AttachmentTile extends StatelessWidget {
  const _AttachmentTile({
    required this.attachment,
    required this.canEdit,
    required this.onOpen,
    required this.onRemove,
  });

  final ReportAttachment attachment;
  final bool canEdit;
  final VoidCallback onOpen;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    final url = AppScope.client(context).resolveUrl(attachment.url);
    final label = attachment.isPdf ? 'PDF' : attachment.mimeType;

    return SizedBox(
      width: 116,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Stack(
            children: [
              InkWell(
                onTap: onOpen,
                child: Container(
                  height: 84,
                  decoration: BoxDecoration(
                    color: AppColors.surfaceAlt,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: AppColors.border),
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: attachment.isImage
                      ? Image.network(url, fit: BoxFit.cover)
                      : Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(
                              attachment.isVideo ? Icons.play_circle_outline : Icons.attach_file,
                              size: 24,
                              color: AppColors.textMuted,
                            ),
                            const SizedBox(height: 4),
                            Text(
                              attachment.isVideo ? 'ویدئو' : label,
                              style: const TextStyle(fontSize: 9.5, color: AppColors.textMuted),
                            ),
                          ],
                        ),
                ),
              ),
              if (canEdit)
                Positioned(
                  top: 2,
                  left: 2,
                  child: InkWell(
                    onTap: onRemove,
                    child: Container(
                      width: 20,
                      height: 20,
                      decoration: BoxDecoration(
                        color: Colors.black.withOpacity(0.55),
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(Icons.close, size: 13, color: Colors.white),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 3),
          Text(
            attachment.originalName,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 10, color: AppColors.textSoft),
          ),
        ],
      ),
    );
  }
}
