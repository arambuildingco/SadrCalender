/// Jalali (Persian) calendar helpers.
///
/// The conversion is a Dart port of the well-known `jalaali-js` algorithms,
/// which the web client uses. API dates are ISO strings whose calendar day is
/// the UTC date (the server stores report days as UTC midnight).
library;

const List<String> jalaliMonths = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

const List<String> jalaliWeekdays = [
  'شنبه',
  'یک‌شنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنج‌شنبه',
  'جمعه',
];

const List<String> jalaliWeekdaysShort = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

const String _persianDigits = '۰۱۲۳۴۵۶۷۸۹';

String toFa(Object? value) {
  if (value == null) return '—';
  return value.toString().replaceAllMapped(
    RegExp('[0-9]'),
    (match) => _persianDigits[int.parse(match[0]!)],
  );
}

String toEn(String value) {
  var result = value;
  for (var i = 0; i < _persianDigits.length; i++) {
    result = result.replaceAll(_persianDigits[i], '$i');
  }
  return result;
}

String pad2(int value) => value.toString().padLeft(2, '0');

int _div(int a, int b) => (a / b).truncate();
int _mod(int a, int b) => a - _div(a, b) * b;

const List<int> _breaks = [
  -61,
  9,
  38,
  199,
  426,
  686,
  756,
  818,
  1111,
  1181,
  1210,
  1635,
  2060,
  2097,
  2192,
  2262,
  2324,
  2394,
  2456,
  3178,
];

class _JalCal {
  const _JalCal({required this.leap, required this.gy, required this.march});

  final int leap;
  final int gy;
  final int march;
}

_JalCal _jalCal(int jy) {
  final bl = _breaks.length;
  final gy = jy + 621;
  var leapJ = -14;
  var jp = _breaks[0];
  var jump = 0;
  var i = 1;

  if (jy < jp || jy >= _breaks[bl - 1]) {
    throw ArgumentError('Invalid Jalali year $jy');
  }

  for (; i < bl; i++) {
    final jm = _breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + _div(jump, 33) * 8 + _div(_mod(jump, 33), 4);
    jp = jm;
  }
  var n = jy - jp;

  leapJ = leapJ + _div(n, 33) * 8 + _div(_mod(n, 33) + 3, 4);
  final leapG = _div(gy, 4) - _div((_div(gy, 100) + 1) * 3, 4) - 150;
  final march = 20 + leapJ - leapG;

  if (jump - n < 6) {
    n = n - jump + _div(jump + 4, 33) * 33;
  }
  var leap = _mod(_mod(n + 1, 33) - 1, 4);
  if (leap == -1) leap = 4;

  return _JalCal(leap: leap, gy: gy, march: march);
}

int _g2d(int gy, int gm, int gd) {
  var d = _div((gy + _div(gm - 8, 6) + 100100) * 1461, 4) +
      _div(153 * _mod(gm + 9, 12) + 2, 5) +
      gd -
      34840408;
  d = d - _div(_div(gy + 100100 + _div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

List<int> _d2g(int jdn) {
  var j = 4 * jdn + 139361631;
  j = j + _div(_div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  final i = _div(_mod(j, 1461), 4) * 5 + 308;
  final gd = _div(_mod(i, 153), 5) + 1;
  final gm = _mod(_div(i, 153), 12) + 1;
  final gy = _div(j, 1461) - 100100 + _div(8 - gm, 6);
  return [gy, gm, gd];
}

class JalaliDate {
  const JalaliDate(this.year, this.month, this.day);

  final int year;
  final int month;
  final int day;

  String get key => '$year-${pad2(month)}-${pad2(day)}';

  JalaliDate addMonths(int offset) {
    final total = year * 12 + (month - 1) + offset;
    return JalaliDate(_div(total, 12), _mod(total, 12) + 1, 1);
  }

  @override
  String toString() => key;
}

JalaliDate toJalaali(int gy, int gm, int gd) {
  final jdn = _g2d(gy, gm, gd);
  final gregorianYear = _d2g(jdn)[0];
  var jy = gregorianYear - 621;
  final r = _jalCal(jy);
  final jdn1f = _g2d(gregorianYear, 3, r.march);
  var k = jdn - jdn1f;
  int jm;
  int jd;

  if (k >= 0) {
    if (k <= 185) {
      jm = 1 + _div(k, 31);
      jd = _mod(k, 31) + 1;
      return JalaliDate(jy, jm, jd);
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap == 1) k += 1;
  }
  jm = 7 + _div(k, 30);
  jd = _mod(k, 30) + 1;
  return JalaliDate(jy, jm, jd);
}

/// Converts a Jalali date to a Gregorian calendar date (year, month, day).
List<int> toGregorian(int jy, int jm, int jd) {
  final r = _jalCal(jy);
  final jdn = _g2d(r.gy, 3, r.march) + (jm - 1) * 31 - _div(jm, 7) * (jm - 7) + jd - 1;
  return _d2g(jdn);
}

bool isLeapJalaliYear(int jy) => _jalCal(jy).leap == 0;

int jalaliMonthLength(int jy, int jm) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isLeapJalaliYear(jy) ? 30 : 29;
}

bool isValidJalaliDate(int jy, int jm, int jd) {
  if (jy < -61 || jy > 3177) return false;
  if (jm < 1 || jm > 12) return false;
  if (jd < 1 || jd > jalaliMonthLength(jy, jm)) return false;
  return true;
}

/// `now` in Tehran (UTC+3:30 — Iran stopped observing DST in 2022).
DateTime tehranNow() => DateTime.now().toUtc().add(const Duration(hours: 3, minutes: 30));

JalaliDate jalaliFromDateTime(DateTime date) =>
    toJalaali(date.year, date.month, date.day);

/// Today's Tehran calendar day as an ISO timestamp (UTC midnight).
String tehranNowIso() {
  final now = tehranNow();
  return DateTime.utc(now.year, now.month, now.day).toIso8601String();
}

JalaliDate todayJalali() => jalaliFromDateTime(tehranNow());

String todayJalaliKey() => todayJalali().key;

DateTime? parseIso(String? value) {
  if (value == null || value.isEmpty) return null;
  return DateTime.tryParse(value);
}

/// Returns the UTC calendar part of an API timestamp.
String isoDay(String? value) {
  if (value == null || value.isEmpty) return '';
  return value.length >= 10 ? value.substring(0, 10) : value;
}

DateTime? isoDateFromDay(String day) {
  if (day.isEmpty) return null;
  return DateTime.tryParse('${isoDay(day)}T00:00:00.000Z');
}

JalaliDate? jalaliFromIso(String? value) {
  final date = parseIso(value);
  if (date == null) return null;
  final utc = date.toUtc();
  return toJalaali(utc.year, utc.month, utc.day);
}

String? jalaliKeyFromIso(String? value) => jalaliFromIso(value)?.key;

String formatJalali(String? value) {
  final date = jalaliFromIso(value);
  if (date == null) return '—';
  return toFa('${date.day} ${jalaliMonths[date.month - 1]} ${date.year}');
}

String formatJalaliShort(String? value) {
  final date = jalaliFromIso(value);
  if (date == null) return '—';
  return toFa('${date.year}/${pad2(date.month)}/${pad2(date.day)}');
}

/// 0 = Saturday ... 6 = Friday for an ISO calendar day.
int weekdayOfIso(String iso) {
  final date = isoDateFromDay(iso);
  if (date == null) return 0;
  return (date.weekday % 7 + 1) % 7;
}

String weekdayName(String iso) => jalaliWeekdays[weekdayOfIso(iso)];

String formatJalaliLong(String? value) {
  final date = jalaliFromIso(value);
  if (date == null) return '—';
  final day = isoDay(value);
  return '${weekdayName(day)} ${toFa(date.day)} ${jalaliMonths[date.month - 1]} ${toFa(date.year)}';
}

String jalaliToIso(int jy, int jm, int jd) {
  final g = toGregorian(jy, jm, jd);
  return '${g[0]}-${pad2(g[1])}-${pad2(g[2])}';
}

String isoToJalaliKey(String? value) => jalaliKeyFromIso(value) ?? '';

String toJalaliInput(String? value) {
  final date = jalaliFromIso(value);
  return date?.key ?? '';
}

/// Parses an ASCII or Persian-digit `1405-09-16` string into an ISO day.
String? parseJalaliInput(String value) {
  final match = RegExp(r'^(\d{4})-(\d{1,2})-(\d{1,2})$').firstMatch(toEn(value.trim()));
  if (match == null) return null;
  final jy = int.parse(match[1]!);
  final jm = int.parse(match[2]!);
  final jd = int.parse(match[3]!);
  if (!isValidJalaliDate(jy, jm, jd)) return null;
  return jalaliToIso(jy, jm, jd);
}

String todayIso() {
  final today = todayJalali();
  return jalaliToIso(today.year, today.month, today.day);
}
