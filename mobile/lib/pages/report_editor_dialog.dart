import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../core/api_client.dart';
import '../core/format.dart';
import '../core/jalali.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/jalali_date_field.dart';
import '../widgets/ui.dart';

Future<void> showReportEditorDialog(
  BuildContext context, {
  Report? report,
  required List<Project> projects,
  String? defaultDate,
  required VoidCallback onSaved,
}) {
  final formKey = GlobalKey<_ReportFormBodyState>();
  return showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (_) => FormDialogFrame(
      title: report == null ? 'گزارش روزانه جدید' : 'ویرایش گزارش',
      submitLabel: 'ذخیره گزارش',
      child: _ReportFormBody(
        key: formKey,
        report: report,
        projects: projects,
        defaultDate: defaultDate,
        onSaved: onSaved,
      ),
      onSubmit: () async => formKey.currentState?.submit() ?? 'فرم آماده نیست',
    ),
  );
}

class _ReportFormBody extends StatefulWidget {
  const _ReportFormBody({
    super.key,
    this.report,
    required this.projects,
    this.defaultDate,
    required this.onSaved,
  });

  final Report? report;
  final List<Project> projects;
  final String? defaultDate;
  final VoidCallback onSaved;

  @override
  State<_ReportFormBody> createState() => _ReportFormBodyState();
}

class _ReportFormBodyState extends State<_ReportFormBody> {
  late final TextEditingController _title;
  late final TextEditingController _content;
  late final TextEditingController _hours;
  late String _date;
  late String _visibility;
  late String _projectId;
  String _taskId = '';
  List<Task> _tasks = const [];
  final List<UploadFile> _files = [];
  String _savedId = '';

  @override
  void initState() {
    super.initState();
    final report = widget.report;
    _title = TextEditingController(text: report?.title ?? '');
    _content = TextEditingController(text: report?.content ?? '');
    _hours = TextEditingController(
      text: report?.hoursWorked == null ? '' : _trimNumber(report!.hoursWorked!),
    );
    _date = isoDay(report?.reportDate).isNotEmpty
        ? isoDay(report?.reportDate)
        : (widget.defaultDate ?? todayIso());
    _visibility = report?.visibility ?? 'PRIVATE';
    _projectId = report?.projectId ?? '';
    _taskId = report?.taskId ?? '';
    _savedId = report?.id ?? '';
    if (_projectId.isNotEmpty) _loadTasks(_projectId);
  }

  String _trimNumber(double value) =>
      value == value.roundToDouble() ? value.toInt().toString() : value.toString();

  @override
  void dispose() {
    _title.dispose();
    _content.dispose();
    _hours.dispose();
    super.dispose();
  }

  Future<void> _loadTasks(String projectId) async {
    try {
      final result = await AppScope.client(context).apiList(
        '/api/tasks',
        Task.fromJson,
        query: {'projectId': projectId, 'pageSize': 100},
      );
      if (!mounted) return;
      setState(() => _tasks = result.items);
    } catch (_) {
      if (!mounted) return;
      setState(() => _tasks = const []);
    }
  }

  Future<void> _pickFiles() async {
    final result = await FilePicker.platform.pickFiles(allowMultiple: true, withData: true);
    if (result == null) return;
    final picked = <UploadFile>[];
    for (final file in result.files) {
      final bytes = file.bytes;
      if (bytes != null) picked.add(UploadFile(name: file.name, bytes: bytes));
    }
    if (!mounted) return;
    setState(() => _files.addAll(picked));
  }

  Future<String?> submit() async {
    if (_title.text.trim().length < 2) return 'عنوان گزارش را وارد کنید.';
    if (_content.text.trim().length < 2) return 'متن گزارش را وارد کنید.';
    if (_date.isEmpty) return 'تاریخ گزارش را انتخاب کنید.';
    final hoursText = _hours.text.trim();
    final hours = hoursText.isEmpty ? null : double.tryParse(hoursText);
    if (hoursText.isNotEmpty && (hours == null || hours < 0 || hours > 24)) {
      return 'ساعت کارکرد باید عددی بین ۰ تا ۲۴ باشد.';
    }

    final api = AppScope.client(context);
    final payload = <String, dynamic>{
      'title': _title.text.trim(),
      'content': _content.text.trim(),
      'reportDate': isoDay(_date),
      'hoursWorked': hours,
      'visibility': _projectId.isEmpty ? _visibility : 'SHARED',
      'projectId': _projectId.isEmpty ? null : _projectId,
      'taskId': _taskId.isEmpty ? null : _taskId,
    };

    try {
      final data = _savedId.isEmpty
          ? await api.api('/api/reports', method: 'POST', body: payload)
          : await api.api('/api/reports/$_savedId', method: 'PATCH', body: payload);
      if (data is Map) {
        final saved = Report.fromJson(Map<String, dynamic>.from(data));
        _savedId = saved.id;
      }

      for (final file in _files) {
        await api.uploadReportAttachment(_savedId, file);
      }

      widget.onSaved();
      return null;
    } catch (error) {
      return errorMessage(error);
    }
  }

  @override
  Widget build(BuildContext context) {
    return FormGrid(
      fields: [
        FormFieldSlot(
          LabeledField(
            label: 'عنوان گزارش',
            child: TextField(controller: _title),
          ),
          full: true,
        ),
        FormFieldSlot(
          LabeledField(
            label: 'تاریخ گزارش (شمسی)',
            child: JalaliDateField(
              value: _date,
              allowClear: false,
              onChanged: (value) => setState(() => _date = value),
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'ساعت کارکرد',
            child: TextField(
              controller: _hours,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              textDirection: TextDirection.ltr,
              decoration: const InputDecoration(hintText: 'مثلاً ۷.۵'),
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'پروژه',
            hint: 'با انتخاب پروژه، گزارش برای تیم پروژه قابل مشاهده می‌شود',
            child: DropdownButtonFormField<String>(
              value: widget.projects.any((project) => project.id == _projectId) ? _projectId : '',
              isExpanded: true,
              items: [
                const DropdownMenuItem(value: '', child: Text('— گزارش عمومی (بدون پروژه) —')),
                for (final project in widget.projects)
                  DropdownMenuItem(value: project.id, child: Text(project.name)),
              ],
              onChanged: (value) {
                setState(() {
                  _projectId = value ?? '';
                  _taskId = '';
                  _tasks = const [];
                  if (_projectId.isNotEmpty) _visibility = 'SHARED';
                });
                if (_projectId.isNotEmpty) _loadTasks(_projectId);
              },
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'تسک مرتبط',
            child: DropdownButtonFormField<String>(
              value: _tasks.any((task) => task.id == _taskId) ? _taskId : '',
              isExpanded: true,
              items: [
                const DropdownMenuItem(value: '', child: Text('— بدون تسک —')),
                for (final task in _tasks)
                  DropdownMenuItem(value: task.id, child: Text(task.title)),
              ],
              onChanged: _projectId.isEmpty
                  ? null
                  : (value) => setState(() => _taskId = value ?? ''),
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'سطح دسترسی',
            hint: _projectId.isNotEmpty
                ? 'گزارش‌های پروژه همیشه برای تیم پروژه اشتراکی هستند.'
                : null,
            child: DropdownButtonFormField<String>(
              value: _projectId.isEmpty ? _visibility : 'SHARED',
              items: const [
                DropdownMenuItem(value: 'PRIVATE', child: Text('خصوصی (فقط خودم و مدیر)')),
                DropdownMenuItem(value: 'SHARED', child: Text('اشتراکی (تیم)')),
              ],
              onChanged: _projectId.isNotEmpty
                  ? null
                  : (value) => setState(() => _visibility = value ?? 'PRIVATE'),
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'متن گزارش',
            child: TextField(
              controller: _content,
              maxLines: 6,
              decoration: const InputDecoration(
                hintText: 'کارهای انجام‌شده، موانع و برنامه‌های بعدی…',
              ),
            ),
          ),
          full: true,
        ),
        FormFieldSlot(
          LabeledField(
            label: 'پیوست‌ها',
            hint: 'تصویر، ویدئو یا سند — حداکثر ۱۰ فایل',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Align(
                  alignment: Alignment.centerRight,
                  child: GhostButton(
                    label: 'انتخاب فایل',
                    icon: Icons.attach_file,
                    onPressed: _pickFiles,
                  ),
                ),
                if (_files.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  for (var index = 0; index < _files.length; index++)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 4),
                      child: Row(
                        children: [
                          Expanded(
                            child: Text(
                              '${_files[index].name} (${formatBytes(_files[index].bytes.length)})',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 11.5, color: AppColors.textSoft),
                            ),
                          ),
                          TextButton(
                            onPressed: () => setState(() => _files.removeAt(index)),
                            style: TextButton.styleFrom(
                              foregroundColor: AppColors.red,
                              padding: const EdgeInsets.symmetric(horizontal: 6),
                              minimumSize: Size.zero,
                            ),
                            child: const Text('حذف', style: TextStyle(fontSize: 11)),
                          ),
                        ],
                      ),
                    ),
                ],
              ],
            ),
          ),
          full: true,
        ),
      ],
    );
  }
}
