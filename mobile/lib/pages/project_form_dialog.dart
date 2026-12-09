import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../core/api_client.dart';
import '../core/format.dart';
import '../core/jalali.dart';
import '../core/models.dart';
import '../widgets/jalali_date_field.dart';
import '../widgets/ui.dart';

Future<void> showProjectFormDialog(
  BuildContext context, {
  Project? project,
  required VoidCallback onSaved,
}) {
  final formKey = GlobalKey<_ProjectFormBodyState>();
  return showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (_) => FormDialogFrame(
      title: project == null ? 'پروژه جدید' : 'ویرایش پروژه',
      submitLabel: 'ذخیره پروژه',
      child: _ProjectFormBody(
        key: formKey,
        project: project,
        onSaved: onSaved,
      ),
      onSubmit: () async {
        final state = formKey.currentState;
        if (state == null) return 'فرم آماده نیست';
        return state.submit();
      },
    ),
  );
}

class _ProjectFormBody extends StatefulWidget {
  const _ProjectFormBody({super.key, this.project, required this.onSaved});

  final Project? project;
  final VoidCallback onSaved;

  @override
  State<_ProjectFormBody> createState() => _ProjectFormBodyState();
}

class _ProjectFormBodyState extends State<_ProjectFormBody> {
  late final TextEditingController _name;
  late final TextEditingController _code;
  late final TextEditingController _description;
  late final TextEditingController _budget;
  late final TextEditingController _location;
  late String _status;
  late String _priority;
  late String _clientId;
  late String _startDate;
  late String _endDate;
  List<User> _clients = const [];

  @override
  void initState() {
    super.initState();
    final project = widget.project;
    _name = TextEditingController(text: project?.name ?? '');
    _code = TextEditingController(text: project?.code ?? '');
    _description = TextEditingController(text: project?.description ?? '');
    _budget = TextEditingController(
      text: project?.budget == null ? '' : _trimNumber(project!.budget!),
    );
    _location = TextEditingController(text: project?.location ?? '');
    _status = project?.status ?? 'ACTIVE';
    _priority = project?.priority ?? 'MEDIUM';
    _clientId = project?.clientId ?? '';
    _startDate = isoDay(project?.startDate);
    _endDate = isoDay(project?.endDate);
    _loadClients();
  }

  String _trimNumber(double value) =>
      value == value.roundToDouble() ? value.toInt().toString() : value.toString();

  Future<void> _loadClients() async {
    try {
      final result = await AppScope.client(context).apiList(
        '/api/users',
        User.fromJson,
        query: {'role': 'CLIENT', 'pageSize': 100},
      );
      if (!mounted) return;
      setState(() => _clients = result.items);
    } catch (_) {
      // A missing client list must not block project editing.
    }
  }

  @override
  void dispose() {
    _name.dispose();
    _code.dispose();
    _description.dispose();
    _budget.dispose();
    _location.dispose();
    super.dispose();
  }

  Future<String?> submit() async {
    if (_name.text.trim().length < 2) return 'نام پروژه را حداقل با دو حرف وارد کنید.';
    final budgetText = _budget.text.trim();
    final budget = budgetText.isEmpty ? null : double.tryParse(budgetText);
    if (budgetText.isNotEmpty && budget == null) return 'بودجه باید یک عدد باشد.';

    final payload = <String, dynamic>{
      'name': _name.text.trim(),
      'description': _description.text.trim().isEmpty ? null : _description.text.trim(),
      'status': _status,
      'priority': _priority,
      'startDate': _startDate.isEmpty ? null : isoDay(_startDate),
      'endDate': _endDate.isEmpty ? null : isoDay(_endDate),
      'budget': budget,
      'location': _location.text.trim().isEmpty ? null : _location.text.trim(),
      'clientId': _clientId.isEmpty ? null : _clientId,
    };
    if (_code.text.trim().isNotEmpty) payload['code'] = _code.text.trim();

    try {
      final api = AppScope.client(context);
      if (widget.project == null) {
        await api.api('/api/projects', method: 'POST', body: payload);
      } else {
        await api.api('/api/projects/${widget.project!.id}', method: 'PATCH', body: payload);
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
            label: 'نام پروژه',
            child: TextField(controller: _name, decoration: const InputDecoration()),
          ),
          full: true,
        ),
        FormFieldSlot(
          LabeledField(
            label: 'کد پروژه',
            hint: 'خالی بگذارید تا خودکار ساخته شود',
            child: TextField(
              controller: _code,
              textDirection: TextDirection.ltr,
              decoration: const InputDecoration(hintText: 'PRJ-1404'),
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'کارفرما',
            child: DropdownButtonFormField<String>(
              value: _clients.any((client) => client.id == _clientId) ? _clientId : '',
              items: [
                const DropdownMenuItem(value: '', child: Text('— بدون کارفرما —')),
                for (final client in _clients)
                  DropdownMenuItem(value: client.id, child: Text(client.fullName)),
              ],
              onChanged: (value) => setState(() => _clientId = value ?? ''),
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'وضعیت',
            child: DropdownButtonFormField<String>(
              value: _status,
              items: [
                for (final entry in projectStatusLabels.entries)
                  DropdownMenuItem(value: entry.key, child: Text(entry.value)),
              ],
              onChanged: (value) => setState(() => _status = value ?? 'ACTIVE'),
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
            label: 'تاریخ پایان',
            child: JalaliDateField(
              value: _endDate,
              onChanged: (value) => setState(() => _endDate = value),
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'بودجه (ریال)',
            child: TextField(
              controller: _budget,
              keyboardType: TextInputType.number,
              textDirection: TextDirection.ltr,
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'محل اجرا',
            child: TextField(controller: _location),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'توضیحات',
            child: TextField(controller: _description, maxLines: 3),
          ),
          full: true,
        ),
      ],
    );
  }
}
