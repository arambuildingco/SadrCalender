import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../core/api_client.dart';
import '../core/format.dart';
import '../widgets/ui.dart';

Future<void> showUserFormDialog(BuildContext context, {required VoidCallback onSaved}) {
  final formKey = GlobalKey<_UserFormBodyState>();
  return showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (_) => FormDialogFrame(
      title: 'کاربر جدید',
      submitLabel: 'ایجاد کاربر',
      child: _UserFormBody(key: formKey, onSaved: onSaved),
      onSubmit: () async => formKey.currentState?.submit() ?? 'فرم آماده نیست',
    ),
  );
}

class _UserFormBody extends StatefulWidget {
  const _UserFormBody({super.key, required this.onSaved});

  final VoidCallback onSaved;

  @override
  State<_UserFormBody> createState() => _UserFormBodyState();
}

class _UserFormBodyState extends State<_UserFormBody> {
  final _fullName = TextEditingController();
  final _email = TextEditingController();
  final _username = TextEditingController();
  final _password = TextEditingController();
  final _phone = TextEditingController();
  final _jobTitle = TextEditingController();
  final _department = TextEditingController();
  final _employeeCode = TextEditingController();
  String _role = 'CLIENT';

  @override
  void dispose() {
    _fullName.dispose();
    _email.dispose();
    _username.dispose();
    _password.dispose();
    _phone.dispose();
    _jobTitle.dispose();
    _department.dispose();
    _employeeCode.dispose();
    super.dispose();
  }

  Future<String?> submit() async {
    if (_fullName.text.trim().length < 3) return 'نام و نام خانوادگی را کامل وارد کنید.';
    if (!_email.text.contains('@')) return 'ایمیل معتبر وارد کنید.';
    if (_username.text.trim().length < 3) return 'نام کاربری حداقل ۳ کاراکتر است.';
    if (_password.text.length < 8) return 'رمز عبور حداقل ۸ کاراکتر است.';

    try {
      await AppScope.client(context).api(
        '/api/users',
        method: 'POST',
        body: {
          'fullName': _fullName.text.trim(),
          'email': _email.text.trim(),
          'username': _username.text.trim(),
          'password': _password.text,
          'role': _role,
          'phone': _phone.text.trim().isEmpty ? null : _phone.text.trim(),
          'jobTitle': _jobTitle.text.trim().isEmpty ? null : _jobTitle.text.trim(),
          'department': _department.text.trim().isEmpty ? null : _department.text.trim(),
          'employeeCode':
              _employeeCode.text.trim().isEmpty ? null : _employeeCode.text.trim(),
        },
      );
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
            label: 'نام و نام خانوادگی',
            child: TextField(controller: _fullName),
          ),
          full: true,
        ),
        FormFieldSlot(
          LabeledField(
            label: 'ایمیل',
            child: TextField(
              controller: _email,
              keyboardType: TextInputType.emailAddress,
              textDirection: TextDirection.ltr,
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'نام کاربری',
            hint: 'حروف انگلیسی، عدد، نقطه، خط تیره',
            child: TextField(controller: _username, textDirection: TextDirection.ltr),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'رمز عبور',
            hint: 'حداقل ۸ کاراکتر',
            child: TextField(
              controller: _password,
              obscureText: true,
              textDirection: TextDirection.ltr,
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'نقش',
            child: DropdownButtonFormField<String>(
              value: _role,
              items: [
                for (final entry in roleLabels.entries)
                  DropdownMenuItem(value: entry.key, child: Text(entry.value)),
              ],
              onChanged: (value) => setState(() => _role = value ?? 'CLIENT'),
            ),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'تلفن',
            child: TextField(controller: _phone, textDirection: TextDirection.ltr),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'عنوان شغلی',
            child: TextField(controller: _jobTitle),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'دپارتمان',
            child: TextField(controller: _department),
          ),
        ),
        FormFieldSlot(
          LabeledField(
            label: 'کد پرسنلی',
            child: TextField(controller: _employeeCode, textDirection: TextDirection.ltr),
          ),
        ),
      ],
    );
  }
}
