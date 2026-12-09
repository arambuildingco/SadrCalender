import 'jalali.dart';

const Map<String, String> roleLabels = {
  'ADMIN': 'مدیر سیستم',
  'MANAGER': 'مدیر پروژه',
  'CLIENT': 'کارفرما',
};

const Map<String, String> projectStatusLabels = {
  'PLANNED': 'برنامه‌ریزی‌شده',
  'ACTIVE': 'در جریان',
  'ON_HOLD': 'متوقف',
  'COMPLETED': 'تکمیل‌شده',
  'CANCELLED': 'لغو‌شده',
};

const Map<String, String> taskStatusLabels = {
  'TODO': 'در انتظار',
  'IN_PROGRESS': 'در حال انجام',
  'BLOCKED': 'مسدود',
  'DONE': 'انجام‌شده',
  'CANCELLED': 'لغو‌شده',
};

const Map<String, String> priorityLabels = {
  'LOW': 'کم',
  'MEDIUM': 'متوسط',
  'HIGH': 'زیاد',
  'CRITICAL': 'بحرانی',
};

const Map<String, String> visibilityLabels = {
  'PRIVATE': 'خصوصی',
  'SHARED': 'اشتراکی',
  'PROJECT': 'پروژه',
  'ORGANIZATION': 'سازمانی',
};

const Map<String, String> projectRoleLabels = {
  'MANAGER': 'مدیر پروژه',
  'MEMBER': 'عضو',
  'CLIENT': 'کارفرما',
};

const List<String> taskStatusOrder = ['TODO', 'IN_PROGRESS', 'BLOCKED', 'DONE', 'CANCELLED'];

String roleLabel(String value) => roleLabels[value] ?? value;

String initials(String name) {
  final parts = name.trim().split(RegExp(r'\s+')).where((part) => part.isNotEmpty).toList();
  if (parts.isEmpty) return '؟';
  if (parts.length == 1) {
    final value = parts.first;
    return value.length >= 2 ? value.substring(0, 2) : value;
  }
  return '${parts[0][0]}${parts[1][0]}';
}

String formatBytes(int bytes) {
  if (bytes < 1024) return '${toFa(bytes)} بایت';
  if (bytes < 1024 * 1024) return '${toFa((bytes / 1024).toStringAsFixed(1))} کیلوبایت';
  return '${toFa((bytes / (1024 * 1024)).toStringAsFixed(1))} مگابایت';
}

/// Groups digits with thousands separators and converts them to Persian digits.
String formatNumber(num value, {int maximumFractionDigits = 1}) {
  final negative = value < 0;
  final absolute = value.abs();
  final text = maximumFractionDigits == 0
      ? absolute.round().toString()
      : absolute
          .toStringAsFixed(maximumFractionDigits)
          .replaceFirst(RegExp(r'\.?0+$'), '');
  final parts = text.split('.');
  final digits = parts[0];
  final buffer = StringBuffer();
  for (var i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 == 0) buffer.write(',');
    buffer.write(digits[i]);
  }
  final grouped = parts.length > 1 ? '$buffer.${parts[1]}' : buffer.toString();
  return toFa(negative ? '-$grouped' : grouped);
}

String formatCurrency(double? value) {
  if (value == null) return '—';
  return '${formatNumber(value, maximumFractionDigits: 0)} ریال';
}
