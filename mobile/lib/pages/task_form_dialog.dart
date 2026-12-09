import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../core/api_client.dart';
import '../core/format.dart';
import '../core/jalali.dart';
import '../core/models.dart';
import '../widgets/jalali_date_field.dart';
import '../widgets/ui.dart';

Future<void> showTaskFormDialog(
  BuildContext context, {
  required String projectId,
  required List<UserSummary> members,
  required VoidCallback onSaved,
}) {
  final formKey = GlobalKey<_TaskFormBodyState>();
  return showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (_) => FormDialogFrame(
      title: 'تسک جدید',
      submitLabel: 'ایجاد تسک',
      child: _TaskFormBody(
        key: formKey,
        projectId: projectId,
        members: members,
        onSaved: onSaved,
      ),
      onSubmit: () async => formKey.currentState?.submit() ?? 'فرم آماده نیست',
    ),
  );
}

class _TaskFormBody extends StatefulWidget {
  const _TaskFormBody({
    super.key,
    required this.projectId,
    required this.members,
    required this.onSaved,
  });

  final String projectId;
  final List<UserSummary> members;
  final VoidCallback onSaved;

  @override
  State<_TaskFormBody> createState() => _TaskFormBodyState();
}

class _TaskFormBodyState extends State<_TaskFormBody> {
  final _title = TextEditingController();
  final _description = TextEditingController();
  final _steps = TextEditingController();
  String _assigneeId = '';
  String _status = 'TODO';
  String _priority = 'MEDIUM';
  String _startDate = '';
  String _dueDate = '';

  @override
  void dispose() {
    _title.dispose();
    _description.dispose();
    _steps.dispose();
    super.dispose();
  }

  Future<String?> submit() async {
    if (_title.text.trim().length < 2) return 'عنوان تسک را حداقل با دو حرف وارد کنید.';
    final steps = _steps.text
        .split('\n')
        .map((line) => line.trim())
        .where((line) => line.isNotEmpty)
        .map((line) => {'title': line})
        .toList();

    final payload = <String, dynamic>{
      'title': _title.text.trim(),
      'description': _description.text.trim().isEmpty ? null : _description.text.trim(),
      'assigneeId': _assigneeId.isEmpty ? null : _assigneeId,
      'status': _status,
      'priority': _priority,
      'startDate': _startDate.isEmpty ? null : isoDay(_startDate),
      'dueDate': _dueDate.isEmpty ? null : isoDay(_dueDate),
      'steps': steps,
    };

    try {
      await AppScope.client(context).api(
        '/api/projects/${widget.projectId}/tasks',
        method: 'POST',
        body: payload,
      );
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
            label: 'عنوان تسک',
            child: TextField(controller: _title),
          ),
          full: true,
        ),
        FormFieldSlot(
          LabeledField(
            label: 'مسئول انجام',
            child: DropdownButtonFormField<String>(
              value: _assigneeId,
              items: [
                const DropdownMenuItem(value: '', child: Text('— بدون مسئول —')),
                for (final member in widget.members)
                  DropdownMenuItem(value: member.id, child: Text(member.fullName)),
              ],
              onChanged: (value) => setState(() => _assigneeId = value ?? ''),
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'وضعیت',
            child: DropdownButtonFormField<String>(
              value: _status,
              items: [
                for (final entry in taskStatusLabels.entries)
                  DropdownMenuItem(value: entry.key, child: Text(entry.value)),
              ],
              onChanged: (value) => setState(() => _status = value ?? 'TODO'),
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'اولویت',
            child: DropdownButtonFormField<String>(
              value: _priority,
              items: [
                for (final entry in priorityLabels.entries)
                  DropdownMenuItem(value: entry.key, child: Text(entry.value)),
              ],
              onChanged: (value) => setState(() => _priority = value ?? 'MEDIUM'),
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'تاریخ شروع',
            child: JalaliDateField(
              value: _startDate,
              onChanged: (value) => setState(() => _startDate = value),
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'سررسید',
            child: JalaliDateField(
              value: _dueDate,
              onChanged: (value) => setState(() => _dueDate = value),
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'توضیحات',
            child: TextField(controller: _description, maxLines: 2),
          ),
          full: true,
        ),
        FormFieldSlot(
          LabeledField(
            label: 'مراحل انجام',
            hint: 'هر مرحله در یک خط؛ می‌توانید بعداً هم اضافه کنید',
            child: TextField(controller: _steps, maxLines: 3),
          ),
          full: true,
        ),
      ],
    );
  }
}
