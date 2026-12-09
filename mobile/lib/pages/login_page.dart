import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../core/api_client.dart';
import '../core/jalali.dart';
import '../core/theme.dart';
import '../widgets/ui.dart';

const _demoAccounts = [
  ('مدیر سیستم', 'admin', 'Admin@123456'),
  ('مدیر پروژه', 'manager', 'Manager@123456'),
  ('کارشناس', 'sara', 'Staff@123456'),
  ('کارفرما', 'client', 'Client@123456'),
];

class LoginPage extends StatefulWidget {
  const LoginPage({super.key});

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final _identifier = TextEditingController();
  final _password = TextEditingController();
  bool _submitting = false;
  String _error = '';

  @override
  void dispose() {
    _identifier.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_identifier.text.trim().isEmpty || _password.text.isEmpty) {
      setState(() => _error = 'نام کاربری و رمز عبور را وارد کنید.');
      return;
    }
    setState(() {
      _error = '';
      _submitting = true;
    });
    try {
      await AppScope.session(context).signIn(_identifier.text, _password.text);
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final wide = MediaQuery.sizeOf(context).width >= 900;

    final panel = Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 380),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (!wide) ...[
                Row(
                  children: [
                    _brandMark(),
                    const SizedBox(width: 10),
                    const Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('سامانه گزارش پروژه',
                            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                        Text('Sadr Reporting Suite',
                            style: TextStyle(fontSize: 11, color: AppColors.textMuted)),
                      ],
                    ),
                  ],
                ),
                const SizedBox(height: 26),
              ],
              const Text('ورود به حساب',
                  style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
              const SizedBox(height: 4),
              const Text('نام کاربری یا ایمیل خود را وارد کنید',
                  style: TextStyle(fontSize: 12.5, color: AppColors.textMuted)),
              const SizedBox(height: 22),
              if (_error.isNotEmpty) ...[
                ErrorNote(message: _error),
                const SizedBox(height: 12),
              ],
              LabeledField(
                label: 'نام کاربری یا ایمیل',
                child: TextField(
                  controller: _identifier,
                  textInputAction: TextInputAction.next,
                  textDirection: TextDirection.ltr,
                  decoration: const InputDecoration(hintText: 'admin'),
                ),
              ),
              const SizedBox(height: 14),
              LabeledField(
                label: 'رمز عبور',
                child: TextField(
                  controller: _password,
                  obscureText: true,
                  textDirection: TextDirection.ltr,
                  onSubmitted: (_) => _submit(),
                  decoration: const InputDecoration(hintText: '••••••••'),
                ),
              ),
              const SizedBox(height: 18),
              PrimaryButton(
                label: _submitting ? 'در حال ورود…' : 'ورود',
                busy: _submitting,
                onPressed: _submit,
              ),
              const SizedBox(height: 26),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppColors.surfaceAlt,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Text('حساب‌های نمونه برای آزمایش',
                        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                    const SizedBox(height: 5),
                    for (final account in _demoAccounts)
                      InkWell(
                        onTap: () {
                          setState(() {
                            _identifier.text = account.$2;
                            _password.text = account.$3;
                            _error = '';
                          });
                        },
                        borderRadius: BorderRadius.circular(8),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 7),
                          child: Row(
                            children: [
                              Expanded(
                                child: Text(account.$1,
                                    style: const TextStyle(fontSize: 11.5, color: AppColors.textSoft)),
                              ),
                              Text(
                                '${account.$2} / ${account.$3}',
                                style: const TextStyle(
                                  fontSize: 10.5,
                                  color: AppColors.textMuted,
                                  fontFamily: 'monospace',
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );

    if (!wide) {
      return Scaffold(backgroundColor: AppColors.surface, body: SafeArea(child: panel));
    }

    return Scaffold(
      backgroundColor: AppColors.surface,
      body: Row(
        children: [
          Expanded(
            flex: 5,
            child: Container(
              padding: const EdgeInsets.all(48),
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topRight,
                  end: Alignment.bottomLeft,
                  colors: [Color(0xFF0F172A), Color(0xFF312E81)],
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      _brandMark(),
                      const SizedBox(width: 12),
                      const Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('سامانه گزارش پروژه',
                              style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w800)),
                          Text('Sadr Reporting Suite',
                              style: TextStyle(color: Color(0xFFA5B4FC), fontSize: 11.5)),
                        ],
                      ),
                    ],
                  ),
                  const Spacer(),
                  const Text(
                    'گزارش روزانه، مدیریت پروژه و تقویم شمسی در یک فضای کاری',
                    style: TextStyle(color: Colors.white, fontSize: 26, fontWeight: FontWeight.w800, height: 1.6),
                  ),
                  const SizedBox(height: 14),
                  const Text(
                    'گزارش کار تیم را ثبت کنید، پیشرفت تسک‌ها و مراحل را دنبال کنید و مناسبت‌ها و رویدادها را روی تقویم شمسی ببینید.',
                    style: TextStyle(color: Color(0xFFCBD5E1), fontSize: 13, height: 2),
                  ),
                  const SizedBox(height: 26),
                  const _FeatureLine('گزارش‌های روزانه با فایل پیوست تصویر، ویدئو و سند'),
                  const _FeatureLine('پروژه، تسک و مراحل با کنترل دسترسی نقش‌محور'),
                  const _FeatureLine('تقویم شمسی با مناسبت‌های رسمی و سررسید پروژه‌ها'),
                  const Spacer(),
                  Text(
                    'نسخه ${toFa('1.0.0')} — داده‌ها روی سرور سازمان نگهداری می‌شود',
                    style: const TextStyle(color: Color(0xFF64748B), fontSize: 11),
                  ),
                ],
              ),
            ),
          ),
          Expanded(flex: 4, child: panel),
        ],
      ),
    );
  }

  Widget _brandMark() {
    return Container(
      width: 40,
      height: 40,
      decoration: BoxDecoration(
        gradient: const LinearGradient(colors: [Color(0xFF8B5CF6), Color(0xFF6366F1)]),
        borderRadius: BorderRadius.circular(11),
      ),
      alignment: Alignment.center,
      child: const Text('گ',
          style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w800)),
    );
  }
}

class _FeatureLine extends StatelessWidget {
  const _FeatureLine(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: const BoxDecoration(color: Color(0xFF818CF8), shape: BoxShape.circle),
          ),
          const SizedBox(width: 9),
          Expanded(
            child: Text(text, style: const TextStyle(color: Color(0xFFE2E8F0), fontSize: 12.5)),
          ),
        ],
      ),
    );
  }
}
