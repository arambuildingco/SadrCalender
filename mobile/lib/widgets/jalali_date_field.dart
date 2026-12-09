import 'package:flutter/material.dart';

import '../core/jalali.dart';
import '../core/theme.dart';

/// A read-only Jalali date field. The value is the Gregorian ISO day the API
/// expects; only the presentation is Jalali.
class JalaliDateField extends StatelessWidget {
  const JalaliDateField({
    super.key,
    required this.value,
    required this.onChanged,
    this.hint = 'انتخاب تاریخ',
    this.allowClear = true,
    this.enabled = true,
  });

  final String value;
  final ValueChanged<String> onChanged;
  final String hint;
  final bool allowClear;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final hasValue = value.isNotEmpty;
    return InkWell(
      borderRadius: BorderRadius.circular(10),
      onTap: enabled
          ? () async {
              final picked = await showJalaliPicker(context, initialIso: value, allowClear: allowClear);
              if (picked != null) onChanged(picked);
            }
          : null,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
        decoration: BoxDecoration(
          color: enabled ? Colors.white : AppColors.surfaceAlt,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: AppColors.border),
        ),
        child: Row(
          children: [
            const Icon(Icons.calendar_month_outlined, size: 17, color: AppColors.textMuted),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                hasValue ? formatJalali('${isoDay(value)}T00:00:00.000Z') : hint,
                style: TextStyle(
                  fontSize: 13,
                  color: hasValue ? AppColors.text : AppColors.textMuted,
                ),
              ),
            ),
            if (hasValue && allowClear && enabled)
              GestureDetector(
                onTap: () => onChanged(''),
                child: const Padding(
                  padding: EdgeInsets.only(right: 4),
                  child: Icon(Icons.close, size: 15, color: AppColors.textMuted),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

Future<String?> showJalaliPicker(
  BuildContext context, {
  String initialIso = '',
  bool allowClear = true,
}) {
  return showDialog<String>(
    context: context,
    builder: (_) => _JalaliPickerDialog(initialIso: initialIso, allowClear: allowClear),
  );
}

class _JalaliPickerDialog extends StatefulWidget {
  const _JalaliPickerDialog({required this.initialIso, required this.allowClear});

  final String initialIso;
  final bool allowClear;

  @override
  State<_JalaliPickerDialog> createState() => _JalaliPickerDialogState();
}

class _JalaliPickerDialogState extends State<_JalaliPickerDialog> {
  late JalaliDate _month;
  late String _selected;

  @override
  void initState() {
    super.initState();
    _selected = isoDay(widget.initialIso);
    final initial = jalaliFromIso(_selected) ?? todayJalali();
    _month = JalaliDate(initial.year, initial.month, 1);
  }

  void _moveMonth(int offset) {
    setState(() => _month = _month.addMonths(offset));
  }

  @override
  Widget build(BuildContext context) {
    final today = todayJalaliKey();
    final firstIso = jalaliToIso(_month.year, _month.month, 1);
    final blanks = weekdayOfIso(firstIso);
    final length = jalaliMonthLength(_month.year, _month.month);
    final years = List<int>.generate(41, (index) => todayJalali().year - 30 + index);

    return Directionality(
      textDirection: TextDirection.rtl,
      child: Dialog(
        insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 360),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(14, 14, 14, 12),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Row(
                  children: [
                    IconButton(
                      onPressed: () => _moveMonth(-1),
                      icon: const Icon(Icons.chevron_right, size: 20),
                      tooltip: 'ماه قبل',
                      color: AppColors.textSoft,
                    ),
                    Expanded(
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          DropdownButtonHideUnderline(
                            child: DropdownButton<int>(
                              value: _month.month,
                              isDense: true,
                              style: const TextStyle(fontSize: 13.5, color: AppColors.text),
                              items: [
                                for (var m = 1; m <= 12; m++)
                                  DropdownMenuItem(
                                    value: m,
                                    child: Text(jalaliMonths[m - 1]),
                                  ),
                              ],
                              onChanged: (value) {
                                if (value == null) return;
                                setState(() => _month = JalaliDate(_month.year, value, 1));
                              },
                            ),
                          ),
                          const SizedBox(width: 4),
                          DropdownButtonHideUnderline(
                            child: DropdownButton<int>(
                              value: years.contains(_month.year) ? _month.year : years.last,
                              isDense: true,
                              style: const TextStyle(fontSize: 13.5, color: AppColors.text),
                              items: [
                                for (final year in years)
                                  DropdownMenuItem(value: year, child: Text(toFa(year))),
                              ],
                              onChanged: (value) {
                                if (value == null) return;
                                setState(() => _month = JalaliDate(value, _month.month, 1));
                              },
                            ),
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      onPressed: () => _moveMonth(1),
                      icon: const Icon(Icons.chevron_left, size: 20),
                      tooltip: 'ماه بعد',
                      color: AppColors.textSoft,
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    for (final label in jalaliWeekdaysShort)
                      Expanded(
                        child: Center(
                          child: Text(
                            label,
                            style: const TextStyle(
                              fontSize: 11,
                              color: AppColors.textMuted,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 4),
                SizedBox(
                  width: 322,
                  child: Wrap(
                    spacing: 2,
                    runSpacing: 2,
                    children: [
                      for (var i = 0; i < blanks; i++)
                        const SizedBox(width: 44, height: 36),
                      for (var day = 1; day <= length; day++)
                        _DayCell(
                          day: day,
                          selected: _selected == jalaliToIso(_month.year, _month.month, day),
                          today: today == '${_month.year}-${pad2(_month.month)}-${pad2(day)}',
                          onTap: () => setState(
                            () => _selected = jalaliToIso(_month.year, _month.month, day),
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 8),
                const Divider(height: 12),
                Row(
                  children: [
                    TextButton(
                      onPressed: () {
                        final current = todayJalali();
                        setState(() {
                          _month = JalaliDate(current.year, current.month, 1);
                          _selected = today;
                        });
                      },
                      child: const Text('امروز'),
                    ),
                    if (widget.allowClear)
                      TextButton(
                        onPressed: () => Navigator.of(context).pop(''),
                        child: const Text('پاک کردن'),
                      ),
                    const Spacer(),
                    TextButton(
                      onPressed: () => Navigator.of(context).pop(),
                      child: const Text('انصراف', style: TextStyle(color: AppColors.textSoft)),
                    ),
                    const SizedBox(width: 4),
                    ElevatedButton(
                      onPressed: _selected.isEmpty ? null : () => Navigator.of(context).pop(_selected),
                      style: ElevatedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
                      ),
                      child: const Text('تأیید'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _DayCell extends StatelessWidget {
  const _DayCell({
    required this.day,
    required this.selected,
    required this.today,
    required this.onTap,
  });

  final int day;
  final bool selected;
  final bool today;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Container(
        width: 44,
        height: 36,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: selected ? AppColors.brand : (today ? AppColors.brandSoft : Colors.transparent),
          borderRadius: BorderRadius.circular(8),
          border: today && !selected ? Border.all(color: AppColors.brand.withOpacity(0.4)) : null,
        ),
        child: Text(
          toFa(day),
          style: TextStyle(
            fontSize: 12.5,
            fontWeight: selected || today ? FontWeight.w700 : FontWeight.w400,
            color: selected ? Colors.white : (today ? AppColors.brandDark : AppColors.text),
          ),
        ),
      ),
    );
  }
}
