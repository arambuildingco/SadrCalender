import 'package:flutter_test/flutter_test.dart';
import 'package:sadr_mobile/core/jalali.dart';

void main() {
  test('converts a Gregorian day to Jalali', () {
    final date = toJalaali(2026, 12, 7);
    expect(date.year, 1405);
    expect(date.month, 9);
    expect(date.day, 16);
  });

  test('converts a Jalali day to Gregorian ISO', () {
    expect(jalaliToIso(1405, 9, 16), '2026-12-07');
    expect(jalaliToIso(1404, 1, 1), '2025-03-21');
  });

  test('month lengths follow the Jalali leap rule', () {
    expect(jalaliMonthLength(1403, 12), 30);
    expect(jalaliMonthLength(1404, 12), 29);
    expect(jalaliMonthLength(1405, 1), 31);
    expect(jalaliMonthLength(1405, 7), 30);
    expect(isValidJalaliDate(1405, 12, 30), isFalse);
  });

  test('formats Persian dates like the web client', () {
    expect(formatJalali('2026-12-07T00:00:00.000Z'), '۱۶ آذر ۱۴۰۵');
    expect(formatJalaliShort('2026-12-07T00:00:00.000Z'), '۱۴۰۵/۰۹/۱۶');
    expect(weekdayOfIso('2026-12-07'), 2);
    expect(weekdayName('2026-12-07'), 'دوشنبه');
  });

  test('parses a typed Jalali day', () {
    expect(parseJalaliInput('1405-09-16'), '2026-12-07');
    expect(parseJalaliInput('۱۴۰۵-۰۹-۱۶'), '2026-12-07');
    expect(parseJalaliInput('1405-13-01'), isNull);
  });
}
