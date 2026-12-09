import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../core/api_client.dart';
import '../core/format.dart';
import '../core/jalali.dart';
import '../core/theme.dart';
import '../widgets/jalali_date_field.dart';
import '../widgets/ui.dart';

class ProfilePage extends StatefulWidget {
  const ProfilePage({super.key});

  @override
  State<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends State<ProfilePage> {
  final _fullName = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _address = TextEditingController();
  final _currentPassword = TextEditingController();
  final _newPassword = TextEditingController();
  final _confirmPassword = TextEditingController();
  String _birthDate = '';
  bool _initialised = false;
  bool _saving = false;
  bool _changingPassword = false;
  String _message = '';
  String _error = '';
  String _passwordError = '';

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_initialised) return;
    final user = AppScope.session(context).user;
    if (user != null) {
      _fullName.text = user.fullName;
      _email.text = user.email;
      _phone.text = user.phone ?? '';
      _address.text = user.address ?? '';
      _birthDate = isoDay(user.birthDate);
      _initialised = true;
    }
  }

  @override
  void dispose() {
    _fullName.dispose();
    _email.dispose();
    _phone.dispose();
    _address.dispose();
    _currentPassword.dispose();
    _newPassword.dispose();
    _confirmPassword.dispose();
    super.dispose();
  }

  Future<void> _saveProfile() async {
    final session = AppScope.session(context);
    final user = session.user;
    if (user == null) return;
    if (_fullName.text.trim().length < 3) {
      setState(() => _error = 'نام و نام خانوادگی را کامل وارد کنید.');
      return;
    }
    setState(() {
      _saving = true;
      _message = '';
      _error = '';
    });
    try {
      await AppScope.client(context).api(
        '/api/users/${user.id}',
        method: 'PATCH',
        body: {
          'fullName': _fullName.text.trim(),
          'phone': _phone.text.trim().isEmpty ? null : _phone.text.trim(),
          'address': _address.text.trim().isEmpty ? null : _address.text.trim(),
          'birthDate': _birthDate.isEmpty ? null : isoDay(_birthDate),
        },
      );
      await session.refreshUser();
      if (mounted) setState(() => _message = 'اطلاعات پروفایل ذخیره شد.');
    } catch (error) {
      if (mounted) setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _changePassword() async {
    final session = AppScope.session(context);
    final user = session.user;
    if (user == null) return;
    setState(() => _passwordError = '');
    if (_newPassword.text.length < 8) {
      setState(() => _passwordError = 'رمز عبور جدید حداقل ۸ کاراکتر است.');
      return;
    }
    if (_newPassword.text != _confirmPassword.text) {
      setState(() => _passwordError = 'تکرار رمز عبور مطابقت ندارد.');
      return;
    }
    setState(() => _changingPassword = true);
    try {
      await AppScope.client(context).api(
        '/api/users/${user.id}/password',
        method: 'POST',
        body: {
          'currentPassword': _currentPassword.text,
          'newPassword': _newPassword.text,
        },
      );
      if (!mounted) return;
      showNotice(context, 'رمز عبور تغییر کرد. لطفاً دوباره وارد شوید.');
      await session.signOut();
    } catch (error) {
      if (mounted) setState(() => _passwordError = errorMessage(error));
    } finally {
      if (mounted) setState(() => _changingPassword = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = AppScope.session(context);
    final user = session.user;
    if (user == null) return const SizedBox.shrink();

    return ListView(
      padding: EdgeInsets.all(pageEdge(context)),
      children: [
        const PageHeader(
          title: 'پروفایل من',
          description: 'اطلاعات شخصی و امنیت حساب',
        ),
        const SizedBox(height: 16),
        TwoColumn(
          left: AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const CardHeader(title: 'اطلاعات شخصی'),
                const Divider(height: 1),
                Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        children: [
                          AppAvatar(name: user.fullName, url: user.avatarUrl, size: 54),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  user.fullName,
                                  style: const TextStyle(
                                      fontSize: 15, fontWeight: FontWeight.w700),
                                ),
                                const SizedBox(height: 4),
                                Wrap(
                                  spacing: 8,
                                  crossAxisAlignment: WrapCrossAlignment.center,
                                  children: [
                                    AppBadge(
                                        label: roleLabel(user.role), tone: roleTone(user.role)),
                                    Text(
                                      user.username,
                                      textDirection: TextDirection.ltr,
                                      style: const TextStyle(
                                          fontSize: 10.5, color: AppColors.textMuted),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),
                      if (_error.isNotEmpty) ...[
                        ErrorNote(message: _error),
                        const SizedBox(height: 10),
                      ],
                      if (_message.isNotEmpty) ...[
                        SuccessNote(message: _message),
                        const SizedBox(height: 10),
                      ],
                      LabeledField(
                        label: 'نام و نام خانوادگی',
                        child: TextField(controller: _fullName),
                      ),
                      const SizedBox(height: 12),
                      LabeledField(
                        label: 'ایمیل',
                        hint: 'ایمیل فقط توسط مدیر سیستم تغییر می‌کند',
                        child: TextField(
                          controller: _email,
                          enabled: false,
                          textDirection: TextDirection.ltr,
                        ),
                      ),
                      const SizedBox(height: 12),
                      LabeledField(
                        label: 'تلفن',
                        child: TextField(
                          controller: _phone,
                          textDirection: TextDirection.ltr,
                          keyboardType: TextInputType.phone,
                        ),
                      ),
                      const SizedBox(height: 12),
                      LabeledField(
                        label: 'تاریخ تولد',
                        child: JalaliDateField(
                          value: _birthDate,
                          onChanged: (value) => setState(() => _birthDate = value),
                        ),
                      ),
                      const SizedBox(height: 12),
                      LabeledField(
                        label: 'نشانی',
                        child: TextField(controller: _address, maxLines: 2),
                      ),
                      const SizedBox(height: 16),
                      Align(
                        alignment: Alignment.centerRight,
                        child: PrimaryButton(
                          label: 'ذخیره تغییرات',
                          busy: _saving,
                          onPressed: _saveProfile,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          right: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              AppCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const CardHeader(title: 'اطلاعات سازمانی'),
                    const Divider(height: 1),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
                      child: Column(
                        children: [
                          KeyValueText(label: 'کد پرسنلی', value: user.employeeCode ?? '—'),
                          KeyValueText(label: 'سمت', value: user.jobTitle ?? '—'),
                          KeyValueText(label: 'واحد', value: user.department ?? '—'),
                          KeyValueText(
                              label: 'تاریخ استخدام', value: formatJalali(user.hireDate)),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              AppCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const CardHeader(title: 'تغییر رمز عبور'),
                    const Divider(height: 1),
                    Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          if (_passwordError.isNotEmpty) ...[
                            ErrorNote(message: _passwordError),
                            const SizedBox(height: 10),
                          ],
                          LabeledField(
                            label: 'رمز عبور فعلی',
                            child: TextField(
                              controller: _currentPassword,
                              obscureText: true,
                              textDirection: TextDirection.ltr,
                            ),
                          ),
                          const SizedBox(height: 12),
                          LabeledField(
                            label: 'رمز عبور جدید',
                            hint: 'حداقل ۸ کاراکتر',
                            child: TextField(
                              controller: _newPassword,
                              obscureText: true,
                              textDirection: TextDirection.ltr,
                            ),
                          ),
                          const SizedBox(height: 12),
                          LabeledField(
                            label: 'تکرار رمز عبور جدید',
                            child: TextField(
                              controller: _confirmPassword,
                              obscureText: true,
                              textDirection: TextDirection.ltr,
                            ),
                          ),
                          const SizedBox(height: 16),
                          Align(
                            alignment: Alignment.centerRight,
                            child: PrimaryButton(
                              label: 'تغییر رمز عبور',
                              busy: _changingPassword,
                              onPressed: _changePassword,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
