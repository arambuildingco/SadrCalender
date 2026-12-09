import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../core/api_client.dart';
import '../core/jalali.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/jalali_date_field.dart';
import '../widgets/ui.dart';

const _eventColors = [
  '#6366f1',
  '#0ea5e9',
  '#059669',
  '#d97706',
  '#dc2626',
  '#7c3aed',
];

Future<void> showEventFormDialog(
  BuildContext context, {
  CalendarEvent? event,
  String? defaultDate,
  required List<Project> projects,
  required VoidCallback onSaved,
}) {
  final formKey = GlobalKey<_EventFormBodyState>();
  return showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (_) => FormDialogFrame(
      title: event == null ? 'رویداد تقویم جدید' : 'ویرایش رویداد',
      submitLabel: 'ذخیره رویداد',
      child: _EventFormBody(
        key: formKey,
        event: event,
        defaultDate: defaultDate,
        projects: projects,
        onSaved: onSaved,
      ),
      onSubmit: () async => formKey.currentState?.submit() ?? 'فرم آماده نیست',
    ),
  );
}

class _EventFormBody extends StatefulWidget {
  const _EventFormBody({
    super.key,
    this.event,
    this.defaultDate,
    required this.projects,
    required this.onSaved,
  });

  final CalendarEvent? event;
  final String? defaultDate;
  final List<Project> projects;
  final VoidCallback onSaved;

  @override
  State<_EventFormBody> createState() => _EventFormBodyState();
}

class _EventFormBodyState extends State<_EventFormBody> {
  late final TextEditingController _title;
  late final TextEditingController _description;
  late String _startDate;
  late String _endDate;
  late bool _allDay;
  late String _color;
  late String _visibility;
  late String _projectId;

  @override
  void initState() {
    super.initState();
    final event = widget.event;
    _title = TextEditingController(text: event?.title ?? '');
    _description = TextEditingController(text: event?.description ?? '');
    _startDate = isoDay(event?.startDate).isNotEmpty
        ? isoDay(event?.startDate)
        : (widget.defaultDate ?? '');
    _endDate = isoDay(event?.endDate);
    _allDay = event?.allDay ?? true;
    _color = event?.color ?? '#6366f1';
    _visibility = event?.visibility ?? 'ORGANIZATION';
    _projectId = event?.projectId ?? '';
  }

  @override
  void dispose() {
    _title.dispose();
    _description.dispose();
    super.dispose();
  }

  Future<String?> submit() async {
    if (_title.text.trim().length < 2) return 'عنوان رویداد را وارد کنید.';
    if (_startDate.isEmpty) return 'تاریخ شروع رویداد را انتخاب کنید.';
    if (_visibility == 'PROJECT' && _projectId.isEmpty) {
      return 'برای رویداد پروژه، پروژه را انتخاب کنید.';
    }

    final payload = <String, dynamic>{
      'title': _title.text.trim(),
      'description': _description.text.trim().isEmpty ? null : _description.text.trim(),
      'startDate': isoDay(_startDate),
      'endDate': _endDate.isEmpty ? null : isoDay(_endDate),
      'allDay': _allDay,
      'color': _color,
      'visibility': _visibility,
      'projectId': _projectId.isEmpty ? null : _projectId,
    };

    try {
      final api = AppScope.client(context);
      if (widget.event == null) {
        await api.api('/api/calendar/events', method: 'POST', body: payload);
      } else {
        await api.api('/api/calendar/events/${widget.event!.id}', method: 'PATCH', body: payload);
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
            label: 'عنوان',
            child: TextField(controller: _title),
          ),
          full: true,
        ),
        FormFieldSlot(
          LabeledField(
            label: 'تاریخ شروع (شمسی)',
            child: JalaliDateField(
              value: _startDate,
              allowClear: false,
              onChanged: (value) => setState(() => _startDate = value),
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'تاریخ پایان (اختیاری)',
            child: JalaliDateField(
              value: _endDate,
              onChanged: (value) => setState(() => _endDate = value),
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'نوع نمایش',
            child: DropdownButtonFormField<String>(
              value: _visibility,
              items: const [
                DropdownMenuItem(value: 'ORGANIZATION', child: Text('سازمانی')),
                DropdownMenuItem(value: 'PROJECT', child: Text('پروژه')),
                DropdownMenuItem(value: 'PRIVATE', child: Text('خصوصی')),
              ],
              onChanged: (value) => setState(() => _visibility = value ?? 'ORGANIZATION'),
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'پروژه',
            child: DropdownButtonFormField<String>(
              value: widget.projects.any((project) => project.id == _projectId) ? _projectId : '',
              isExpanded: true,
              items: [
                const DropdownMenuItem(value: '', child: Text('— بدون پروژه —')),
                for (final project in widget.projects)
                  DropdownMenuItem(value: project.id, child: Text(project.name)),
              ],
              onChanged: (value) {
                setState(() {
                  _projectId = value ?? '';
                  if (_projectId.isNotEmpty) _visibility = 'PROJECT';
                });
              },
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'رنگ',
            child: Row(
              children: [
                for (final color in _eventColors)
                  Padding(
                    padding: const EdgeInsets.only(left: 6),
                    child: InkWell(
                      onTap: () => setState(() => _color = color),
                      borderRadius: BorderRadius.circular(999),
                      child: Container(
                        width: 26,
                        height: 26,
                        decoration: BoxDecoration(
                          color: colorFromHex(color),
                          shape: BoxShape.circle,
                          border: Border.all(
                            color: _color == color ? AppColors.text : Colors.transparent,
                            width: 2,
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'تمام روز',
            child: Row(
              children: [
                Switch(
                  value: _allDay,
                  activeColor: AppColors.brand,
                  onChanged: (value) => setState(() => _allDay = value),
                ),
                const SizedBox(width: 6),
                const Text('رویداد تمام روز است',
                    style: TextStyle(fontSize: 12.5, color: AppColors.textSoft)),
              ],
            ),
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
