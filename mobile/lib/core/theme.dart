import 'package:flutter/material.dart';

/// Palette mirrors `web/src/styles.css` so both clients feel identical.
class AppColors {
  static const bg = Color(0xFFF1F5F9);
  static const surface = Color(0xFFFFFFFF);
  static const surfaceAlt = Color(0xFFF8FAFC);
  static const border = Color(0xFFE2E8F0);
  static const text = Color(0xFF0F172A);
  static const textSoft = Color(0xFF475569);
  static const textMuted = Color(0xFF94A3B8);
  static const brand = Color(0xFF4F46E5);
  static const brandDark = Color(0xFF4338CA);
  static const brandSoft = Color(0xFFEEF2FF);
  static const green = Color(0xFF059669);
  static const greenSoft = Color(0xFFECFDF5);
  static const red = Color(0xFFDC2626);
  static const redSoft = Color(0xFFFEF2F2);
  static const amber = Color(0xFFD97706);
  static const amberSoft = Color(0xFFFFFBEB);
  static const blue = Color(0xFF0284C7);
  static const blueSoft = Color(0xFFF0F9FF);
  static const violet = Color(0xFF7C3AED);
  static const violetSoft = Color(0xFFF5F3FF);
  static const slateSoft = Color(0xFFF1F5F9);
  static const sidebar = Color(0xFF0F172A);
  static const sidebarSoft = Color(0xFF1E293B);
}

class ToneColors {
  const ToneColors(this.fg, this.bg);

  final Color fg;
  final Color bg;

  static ToneColors of(String tone) {
    switch (tone) {
      case 'green':
        return const ToneColors(AppColors.green, AppColors.greenSoft);
      case 'red':
        return const ToneColors(AppColors.red, AppColors.redSoft);
      case 'amber':
        return const ToneColors(AppColors.amber, AppColors.amberSoft);
      case 'blue':
        return const ToneColors(AppColors.blue, AppColors.blueSoft);
      case 'violet':
        return const ToneColors(AppColors.violet, AppColors.violetSoft);
      default:
        return const ToneColors(AppColors.textSoft, AppColors.slateSoft);
    }
  }
}

String roleTone(String role) {
  switch (role) {
    case 'ADMIN':
      return 'violet';
    case 'MANAGER':
      return 'blue';
    default:
      return 'slate';
  }
}

String projectStatusTone(String status) {
  switch (status) {
    case 'ACTIVE':
      return 'green';
    case 'ON_HOLD':
      return 'amber';
    case 'COMPLETED':
      return 'blue';
    case 'CANCELLED':
      return 'red';
    default:
      return 'slate';
  }
}

String taskStatusTone(String status) {
  switch (status) {
    case 'IN_PROGRESS':
      return 'blue';
    case 'BLOCKED':
      return 'red';
    case 'DONE':
      return 'green';
    default:
      return 'slate';
  }
}

String priorityTone(String priority) {
  switch (priority) {
    case 'MEDIUM':
      return 'blue';
    case 'HIGH':
      return 'amber';
    case 'CRITICAL':
      return 'red';
    default:
      return 'slate';
  }
}

Color colorFromHex(String? value, {Color fallback = AppColors.brand}) {
  if (value == null) return fallback;
  final cleaned = value.replaceAll('#', '');
  if (cleaned.length != 6) return fallback;
  final parsed = int.tryParse(cleaned, radix: 16);
  if (parsed == null) return fallback;
  return Color(0xFF000000 | parsed);
}

ThemeData buildAppTheme() {
  final base = ThemeData(
    useMaterial3: true,
    brightness: Brightness.light,
    fontFamily: 'Vazirmatn',
    colorScheme: ColorScheme.fromSeed(
      seedColor: AppColors.brand,
      primary: AppColors.brand,
      surface: AppColors.surface,
      error: AppColors.red,
    ),
    scaffoldBackgroundColor: AppColors.bg,
  );

  return base.copyWith(
    textTheme: base.textTheme.apply(
      bodyColor: AppColors.text,
      displayColor: AppColors.text,
    ),
    dividerColor: AppColors.border,
    cardTheme: CardTheme(
      color: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: const BorderSide(color: AppColors.border),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      isDense: true,
      filled: true,
      fillColor: Colors.white,
      hintStyle: const TextStyle(color: AppColors.textMuted, fontSize: 13),
      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      labelStyle: const TextStyle(color: AppColors.textSoft, fontSize: 12.5),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: AppColors.border),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: AppColors.border),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: AppColors.brand, width: 1.4),
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: AppColors.brand,
        foregroundColor: Colors.white,
        elevation: 0,
        textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13.5),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: AppColors.textSoft,
        side: const BorderSide(color: AppColors.border),
        textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: AppColors.brand,
        textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 12.5),
      ),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: AppColors.text,
      contentTextStyle: const TextStyle(color: Colors.white, fontSize: 13),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
    ),
    progressIndicatorTheme: const ProgressIndicatorThemeData(color: AppColors.brand),
  );
}
