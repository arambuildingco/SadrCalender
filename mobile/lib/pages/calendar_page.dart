import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../core/api_client.dart';
import '../core/jalali.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/ui.dart';
import 'event_form_dialog.dart';
import 'project_detail_page.dart';
import 'report_editor_dialog.dart';
import 'task_detail_page.dart';

class CalendarPage extends StatefulWidget {
  const CalendarPage({super.key});

  @override
  State<CalendarPage> createState() => _CalendarPageState();
}

class _CalendarPageState extends State<CalendarPage> {
  late int _year;
  late int _month;
  late String _selected;
  MonthData? _data;
  List<Project> _projects = const [];
  bool _loading = true;
  String _error = '';
  bool _syncing = false;
  String _syncError = '';
  String _reportNote = '';

  @override
  void initState() {
    super.initState();
    final today = todayJalali();
    _year = today.year;
    _month = today.month;
    _selected = today.key;
    _load();
    _loadProjects();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = '';
    });
    try {
      final map = await AppScope.client(context).apiMap('/api/calendar/month/$_year/$_month');
      if (!mounted) return;
      setState(() {
        _data = MonthData.fromJson(map);
        if (!_data!.days.any((day) => day.jalaliDate == _selected) && _data!.days.isNotEmpty) {
          _selected = _data!.days.first.jalaliDate;
        }
      });
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _loadProjects() async {
    try {
      final result = await AppScope.client(context).apiList(
        '/api/projects',
        Project.fromJson,
        query: {'pageSize': 100},
      );
      if (!mounted) return;
      setState(() => _projects = result.items);
    } catch (_) {
      // The calendar keeps working without the project picker.
    }
  }

  void _selectDay(String key) {
    setState(() {
      _selected = key;
      _reportNote = '';
    });
  }

  void _moveMonth(int offset) {
    final next = JalaliDate(_year, _month, 1).addMonths(offset);
    setState(() {
      _year = next.year;
      _month = next.month;
      _selected = next.key;
      _reportNote = '';
    });
    _load();
  }

  void _goToday() {
    final today = todayJalali();
    setState(() {
      _year = today.year;
      _month = today.month;
      _selected = today.key;
      _reportNote = '';
    });
    _load();
  }

  Future<void> _sync() async {
    setState(() {
      _syncing = true;
      _syncError = '';
    });
    try {
      await AppScope.client(context).api(
        '/api/calendar/sync',
        method: 'POST',
        body: {'year': _year, 'month': _month},
      );
      await _load();
    } catch (error) {
      if (mounted) setState(() => _syncError = errorMessage(error));
    } finally {
      if (mounted) setState(() => _syncing = false);
    }
  }

  Future<void> _deleteEvent(CalendarEvent event) async {
    final confirmed = await confirmDialog(
      context,
      'رویداد «${event.title}» حذف شود؟',
      confirmLabel: 'حذف رویداد',
    );
    if (!confirmed || !mounted) return;
    try {
      await AppScope.client(context).api('/api/calendar/events/${event.id}', method: 'DELETE');
      await _load();
    } catch (error) {
      if (mounted) showNotice(context, errorMessage(error));
    }
  }

  MonthDay? get _selectedDay {
    final days = _data?.days ?? const <MonthDay>[];
    for (final day in days) {
      if (day.jalaliDate == _selected) return day;
    }
    return days.isEmpty ? null : days.first;
  }

  @override
  Widget build(BuildContext context) {
    final data = _data;
    final selectedDay = _selectedDay;

    return ListView(
      padding: EdgeInsets.all(pageEdge(context)),
      children: [
        PageHeader(
          title: 'تقویم شمسی',
          description: 'مناسبت‌ها، رویدادهای سازمان و سررسید پروژه‌ها',
          actions: [
            GhostButton(
              label: _syncing ? 'در حال همگام‌سازی…' : 'به‌روزرسانی مناسبت‌ها',
              onPressed: _syncing ? null : _sync,
            ),
            SoftButton(
              label: 'ثبت گزارش روز',
              icon: Icons.description_outlined,
              onPressed: selectedDay == null
                  ? null
                  : () => showReportEditorDialog(
                        context,
                        defaultDate: selectedDay.gregorianDate,
                        projects: _projects,
                        onSaved: () => setState(
                          () => _reportNote = 'گزارش شما برای این روز ثبت شد.',
                        ),
                      ),
            ),
            PrimaryButton(
              label: 'رویداد جدید',
              icon: Icons.add,
              onPressed: selectedDay == null
                  ? null
                  : () => showEventFormDialog(
                        context,
                        defaultDate: selectedDay.gregorianDate,
                        projects: _projects,
                        onSaved: _load,
                      ),
            ),
          ],
        ),
        if (_syncError.isNotEmpty) ...[
          const SizedBox(height: 12),
          ErrorNote(message: _syncError),
        ],
        const SizedBox(height: 16),
        if (_loading && data == null)
          const LoadingView(label: 'در حال دریافت تقویم…')
        else if (data == null)
          Column(
            children: [
              ErrorNote(message: _error.isEmpty ? 'تقویم در دسترس نیست' : _error),
              const SizedBox(height: 12),
              GhostButton(label: 'تلاش دوباره', onPressed: _load),
            ],
          )
        else
          TwoColumn(
            ratio: 2,
            left: _CalendarCard(
              data: data,
              selected: _selected,
              todayKey: todayJalaliKey(),
              onSelect: _selectDay,
              onPrev: () => _moveMonth(-1),
              onNext: () => _moveMonth(1),
              onToday: _goToday,
            ),
            right: _DayPanel(
              day: selectedDay,
              data: data,
              reportNote: _reportNote,
              onReport: selectedDay == null
                  ? null
                  : () => showReportEditorDialog(
                        context,
                        defaultDate: selectedDay.gregorianDate,
                        projects: _projects,
                        onSaved: () => setState(
                          () => _reportNote = 'گزارش شما برای این روز ثبت شد.',
                        ),
                      ),
              onAddEvent: selectedDay == null
                  ? null
                  : () => showEventFormDialog(
                        context,
                        defaultDate: selectedDay.gregorianDate,
                        projects: _projects,
                        onSaved: _load,
                      ),
              onEditEvent: (event) => showEventFormDialog(
                context,
                event: event,
                projects: _projects,
                onSaved: _load,
              ),
              onDeleteEvent: _deleteEvent,
              onOpenMilestone: (milestone) {
                Navigator.of(context).push(
                  MaterialPageRoute(
                    builder: (_) => milestone.type == 'TASK_DUE'
                        ? TaskDetailPage(taskId: milestone.refId)
                        : ProjectDetailPage(projectId: milestone.projectId),
                  ),
                );
              },
            ),
          ),
        if (data != null) ...[
          const SizedBox(height: 14),
          AppCard(
            padding: const EdgeInsets.all(14),
            child: Text(
              'مناسبت‌های ماه ${data.monthName} ${toFa(data.year)} شامل ${toFa(data.holidays.length)} عنوان است.',
              style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted),
            ),
          ),
        ],
      ],
    );
  }
}

class _CalendarCard extends StatelessWidget {
  const _CalendarCard({
    required this.data,
    required this.selected,
    required this.todayKey,
    required this.onSelect,
    required this.onPrev,
    required this.onNext,
    required this.onToday,
  });

  final MonthData data;
  final String selected;
  final String todayKey;
  final ValueChanged<String> onSelect;
  final VoidCallback onPrev;
  final VoidCallback onNext;
  final VoidCallback onToday;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(8, 10, 8, 8),
            child: LayoutBuilder(
              builder: (context, constraints) {
                final compact = constraints.maxWidth < 520;
                final nav = Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    IconButton(
                      onPressed: onPrev,
                      tooltip: 'ماه قبل',
                      icon: const Icon(Icons.chevron_right, size: 20),
                      color: AppColors.textSoft,
                    ),
                    Text(
                      '${data.monthName} ${toFa(data.year)}',
                      style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                    ),
                    IconButton(
                      onPressed: onNext,
                      tooltip: 'ماه بعد',
                      icon: const Icon(Icons.chevron_left, size: 20),
                      color: AppColors.textSoft,
                    ),
                    const SizedBox(width: 2),
                    TextButton(onPressed: onToday, child: const Text('امروز')),
                  ],
                );
                const legends = Wrap(
                  spacing: 12,
                  runSpacing: 4,
                  children: [
                    _Legend(color: Color(0xFF6366F1), label: 'رویداد'),
                    _Legend(color: Color(0xFFDC2626), label: 'تعطیل / مناسبت'),
                    _Legend(color: Color(0xFFD97706), label: 'سررسید پروژه'),
                  ],
                );
                if (compact) {
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [nav, const SizedBox(height: 2), legends],
                  );
                }
                return Row(
                  children: [nav, const Spacer(), legends],
                );
              },
            ),
          ),
          const Divider(height: 1),
          Container(
            color: AppColors.surfaceAlt,
            padding: const EdgeInsets.symmetric(vertical: 7),
            child: Row(
              children: [
                for (var index = 0; index < 7; index++)
                  Expanded(
                    child: Center(
                      child: Tooltip(
                        message: jalaliWeekdays[index],
                        child: Text(
                          jalaliWeekdaysShort[index],
                          style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w600,
                            color: AppColors.textMuted,
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          LayoutBuilder(
            builder: (context, constraints) {
              final cellWidth = constraints.maxWidth / 7;
              final cellHeight = cellWidth < 70 ? 64.0 : (cellWidth < 110 ? 82.0 : 96.0);
              final cells = <Widget>[
                for (var i = 0; i < data.firstWeekday; i++)
                  Container(
                    width: cellWidth,
                    height: cellHeight,
                    decoration: BoxDecoration(
                      border: Border.all(color: AppColors.border.withOpacity(0.6), width: 0.5),
                    ),
                  ),
                for (final day in data.days)
                  _DayCell(
                    day: day,
                    width: cellWidth,
                    height: cellHeight,
                    isToday: day.jalaliDate == todayKey,
                    isSelected: day.jalaliDate == selected,
                    showLabels: cellWidth >= 70,
                    onTap: () => onSelect(day.jalaliDate),
                  ),
              ];
              return Column(
                children: [
                  for (var start = 0; start < cells.length; start += 7)
                    Row(
                      children: [
                        for (var index = start;
                            index < start + 7 && index < cells.length;
                            index++)
                          cells[index],
                      ],
                    ),
                ],
              );
            },
          ),
        ],
      ),
    );
  }
}

class _Legend extends StatelessWidget {
  const _Legend({required this.color, required this.label});

  final Color color;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 8,
          height: 8,
          decoration: BoxDecoration(color: color, shape: BoxShape.circle),
        ),
        const SizedBox(width: 4),
        Text(label, style: const TextStyle(fontSize: 10, color: AppColors.textSoft)),
      ],
    );
  }
}

class _DayCell extends StatelessWidget {
  const _DayCell({
    required this.day,
    required this.width,
    required this.height,
    required this.isToday,
    required this.isSelected,
    required this.showLabels,
    required this.onTap,
  });

  final MonthDay day;
  final double width;
  final double height;
  final bool isToday;
  final bool isSelected;
  final bool showLabels;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final items = day.holidays.length + day.events.length + day.milestones.length;
    return InkWell(
      onTap: onTap,
      child: Container(
        width: width,
        height: height,
        padding: const EdgeInsets.all(3),
        decoration: BoxDecoration(
          color: isSelected
              ? AppColors.brandSoft
              : (day.isHoliday ? AppColors.redSoft.withOpacity(0.55) : null),
          border: Border.all(
            color: isSelected ? AppColors.brand : AppColors.border.withOpacity(0.6),
            width: isSelected ? 1.4 : 0.5,
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Align(
              alignment: Alignment.centerRight,
              child: Container(
                width: 20,
                height: 20,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: isToday ? AppColors.brand : Colors.transparent,
                  shape: BoxShape.circle,
                ),
                child: Text(
                  toFa(day.day),
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: isToday ? FontWeight.w700 : FontWeight.w500,
                    color: isToday ? Colors.white : AppColors.text,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 1),
            if (showLabels)
              Expanded(
                child: ClipRect(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      if (day.holidays.isNotEmpty)
                        Text(
                          day.holidays.first.title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 8, color: AppColors.red, height: 1.5),
                        ),
                      for (final event in day.events.take(2))
                        Container(
                          margin: const EdgeInsets.only(top: 1),
                          padding: const EdgeInsets.symmetric(horizontal: 2),
                          decoration: BoxDecoration(
                            color: colorFromHex(event.color).withOpacity(0.13),
                            borderRadius: BorderRadius.circular(3),
                          ),
                          child: Text(
                            event.title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 8,
                              height: 1.4,
                              color: colorFromHex(event.color),
                            ),
                          ),
                        ),
                      for (final milestone in day.milestones.take(1))
                        Text(
                          '${milestone.type == 'TASK_DUE' ? '◷' : '◆'} ${milestone.title}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                              fontSize: 8, height: 1.5, color: AppColors.amber),
                        ),
                      if (items > 3)
                        Text(
                          '+${toFa(items - 3)}',
                          style: const TextStyle(fontSize: 7.5, color: AppColors.textMuted),
                        ),
                    ],
                  ),
                ),
              )
            else
              Expanded(
                child: Align(
                  alignment: Alignment.bottomCenter,
                  child: Wrap(
                    spacing: 2,
                    runSpacing: 2,
                    children: [
                      if (day.holidays.isNotEmpty)
                        const _Dot(color: Color(0xFFDC2626)),
                      for (final event in day.events.take(3))
                        _Dot(color: colorFromHex(event.color)),
                      if (day.milestones.isNotEmpty) const _Dot(color: Color(0xFFD97706)),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _Dot extends StatelessWidget {
  const _Dot({required this.color});

  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 5,
      height: 5,
      decoration: BoxDecoration(color: color, shape: BoxShape.circle),
    );
  }
}

class _DayPanel extends StatelessWidget {
  const _DayPanel({
    required this.day,
    required this.data,
    required this.reportNote,
    required this.onReport,
    required this.onAddEvent,
    required this.onEditEvent,
    required this.onDeleteEvent,
    required this.onOpenMilestone,
  });

  final MonthDay? day;
  final MonthData data;
  final String reportNote;
  final VoidCallback? onReport;
  final VoidCallback? onAddEvent;
  final ValueChanged<CalendarEvent> onEditEvent;
  final ValueChanged<CalendarEvent> onDeleteEvent;
  final ValueChanged<Milestone> onOpenMilestone;

  @override
  Widget build(BuildContext context) {
    final user = AppScope.session(context).user;
    final selectedDay = day;

    if (selectedDay == null) {
      return const AppCard(child: EmptyState(title: 'روزی از تقویم را انتخاب کنید'));
    }

    bool canEditEvent(CalendarEvent event) =>
        user != null && (event.ownerId == user.id || user.role == 'ADMIN');

    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        formatJalaliLong('${selectedDay.gregorianDate}T00:00:00.000Z'),
                        style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700),
                      ),
                    ),
                    Text(
                      selectedDay.gregorianDate,
                      textDirection: TextDirection.ltr,
                      style: const TextStyle(fontSize: 10, color: AppColors.textMuted),
                    ),
                  ],
                ),
                if (selectedDay.isHoliday) ...[
                  const SizedBox(height: 6),
                  const Align(
                    alignment: Alignment.centerRight,
                    child: AppBadge(label: 'تعطیل', tone: 'red'),
                  ),
                ],
                if (reportNote.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text(
                    reportNote,
                    style: const TextStyle(fontSize: 11, color: AppColors.green),
                  ),
                ],
                const SizedBox(height: 10),
                SoftButton(
                  label: 'ثبت گزارش این روز',
                  icon: Icons.description_outlined,
                  dense: true,
                  onPressed: onReport,
                ),
              ],
            ),
          ),
          const Divider(height: 1),
          _PanelSection(
            title: 'مناسبت‌ها',
            child: selectedDay.holidays.isEmpty
                ? const Text('مناسبتی برای این روز ثبت نشده است.',
                    style: TextStyle(fontSize: 10.5, color: AppColors.textMuted))
                : Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      for (final holiday in selectedDay.holidays)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 5),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                holiday.title,
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight:
                                      holiday.isHoliday ? FontWeight.w700 : FontWeight.w400,
                                  color: holiday.isHoliday
                                      ? AppColors.red
                                      : AppColors.textSoft,
                                ),
                              ),
                              if (holiday.additionalDescription != null)
                                Text(
                                  holiday.additionalDescription!,
                                  style: const TextStyle(
                                      fontSize: 10, color: AppColors.textMuted),
                                ),
                            ],
                          ),
                        ),
                    ],
                  ),
          ),
          const Divider(height: 1),
          _PanelSection(
            title: 'رویدادها',
            trailing: TextButton(
              onPressed: onAddEvent,
              style: TextButton.styleFrom(
                padding: const EdgeInsets.symmetric(horizontal: 8),
                minimumSize: Size.zero,
              ),
              child: const Text('افزودن', style: TextStyle(fontSize: 11.5)),
            ),
            child: selectedDay.events.isEmpty
                ? const Text('رویدادی برای این روز نیست.',
                    style: TextStyle(fontSize: 10.5, color: AppColors.textMuted))
                : Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      for (final event in selectedDay.events)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Container(
                                    width: 8,
                                    height: 8,
                                    decoration: BoxDecoration(
                                      color: colorFromHex(event.color),
                                      shape: BoxShape.circle,
                                    ),
                                  ),
                                  const SizedBox(width: 6),
                                  Expanded(
                                    child: Text(
                                      event.title,
                                      style: const TextStyle(
                                          fontSize: 12, fontWeight: FontWeight.w600),
                                    ),
                                  ),
                                ],
                              ),
                              if (event.description != null)
                                Padding(
                                  padding: const EdgeInsets.only(right: 14),
                                  child: Text(
                                    event.description!,
                                    style: const TextStyle(
                                        fontSize: 10.5, color: AppColors.textMuted),
                                  ),
                                ),
                              Padding(
                                padding: const EdgeInsets.only(right: 14),
                                child: Text(
                                  [
                                    if (event.project != null) event.project!.name,
                                    event.owner.fullName,
                                    if (event.endDate != null &&
                                        event.endDateJalali != event.startDateJalali)
                                      'چندروزه',
                                  ].join(' · '),
                                  style: const TextStyle(
                                      fontSize: 10, color: AppColors.textMuted),
                                ),
                              ),
                              if (canEditEvent(event))
                                Row(
                                  children: [
                                    TextButton(
                                      onPressed: () => onEditEvent(event),
                                      style: TextButton.styleFrom(
                                        padding: const EdgeInsets.symmetric(horizontal: 6),
                                        minimumSize: Size.zero,
                                      ),
                                      child: const Text('ویرایش',
                                          style: TextStyle(fontSize: 11)),
                                    ),
                                    TextButton(
                                      onPressed: () => onDeleteEvent(event),
                                      style: TextButton.styleFrom(
                                        foregroundColor: AppColors.red,
                                        padding: const EdgeInsets.symmetric(horizontal: 6),
                                        minimumSize: Size.zero,
                                      ),
                                      child: const Text('حذف',
                                          style: TextStyle(fontSize: 11)),
                                    ),
                                  ],
                                ),
                            ],
                          ),
                        ),
                    ],
                  ),
          ),
          const Divider(height: 1),
          _PanelSection(
            title: 'سررسیدها',
            child: selectedDay.milestones.isEmpty
                ? const Text('سررسیدی برای این روز نیست.',
                    style: TextStyle(fontSize: 10.5, color: AppColors.textMuted))
                : Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      for (final milestone in selectedDay.milestones)
                        InkWell(
                          onTap: () => onOpenMilestone(milestone),
                          child: Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  milestone.title,
                                  style: const TextStyle(fontSize: 11, color: AppColors.brand),
                                ),
                                Text(
                                  milestone.projectName,
                                  style: const TextStyle(
                                      fontSize: 10, color: AppColors.textMuted),
                                ),
                              ],
                            ),
                          ),
                        ),
                    ],
                  ),
          ),
          if (data.source == 'network')
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
              child: Text(
                'مناسبت‌ها از سرویس آنلاین دریافت شد (${toFa(data.fetchedDays)} روز).',
                style: const TextStyle(fontSize: 10, color: AppColors.textMuted),
              ),
            ),
        ],
      ),
    );
  }
}

class _PanelSection extends StatelessWidget {
  const _PanelSection({required this.title, required this.child, this.trailing});

  final String title;
  final Widget child;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  title,
                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                ),
              ),
              if (trailing != null) trailing!,
            ],
          ),
          const SizedBox(height: 8),
          child,
        ],
      ),
    );
  }
}
