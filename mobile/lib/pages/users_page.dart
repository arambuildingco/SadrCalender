import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../core/api_client.dart';
import '../core/format.dart';
import '../core/jalali.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/ui.dart';
import 'user_form_dialog.dart';

class UsersPage extends StatefulWidget {
  const UsersPage({super.key});

  @override
  State<UsersPage> createState() => _UsersPageState();
}

class _UsersPageState extends State<UsersPage> {
  final _search = TextEditingController();
  String _query = '';
  String _role = '';
  List<User> _users = const [];
  int _total = 0;
  bool _loading = true;
  String _error = '';
  String _actionError = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = '';
    });
    try {
      final result = await AppScope.client(context).apiList(
        '/api/users',
        User.fromJson,
        query: {'q': _query, 'role': _role, 'pageSize': 100},
      );
      if (!mounted) return;
      setState(() {
        _users = result.items;
        _total = result.total;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _changeRole(User target, String nextRole) async {
    if (nextRole == target.role) return;
    final confirmed = await confirmDialog(
      context,
      'نقش «${target.fullName}» به «${roleLabel(nextRole)}» تغییر کند؟',
      confirmLabel: 'تغییر نقش',
      danger: false,
    );
    if (!confirmed || !mounted) return;
    setState(() => _actionError = '');
    try {
      await AppScope.client(context).api(
        '/api/users/${target.id}/role',
        method: 'POST',
        body: {'role': nextRole},
      );
      await _load();
    } catch (error) {
      if (mounted) setState(() => _actionError = errorMessage(error));
    }
  }

  Future<void> _toggleActive(User target) async {
    final deactivating = target.isActive;
    final confirmed = await confirmDialog(
      context,
      deactivating
          ? 'حساب «${target.fullName}» غیرفعال شود؟'
          : 'حساب «${target.fullName}» دوباره فعال شود؟',
      confirmLabel: deactivating ? 'غیرفعال‌سازی' : 'فعال‌سازی',
    );
    if (!confirmed || !mounted) return;
    setState(() => _actionError = '');
    try {
      final api = AppScope.client(context);
      if (deactivating) {
        await api.api('/api/users/${target.id}', method: 'DELETE');
      } else {
        await api.api('/api/users/${target.id}', method: 'PATCH', body: {'isActive': true});
      }
      await _load();
    } catch (error) {
      if (mounted) setState(() => _actionError = errorMessage(error));
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = AppScope.session(context);
    final user = session.user;
    if (user == null) return const SizedBox.shrink();
    if (user.role == 'CLIENT') {
      return const Center(
        child: Padding(
          padding: EdgeInsets.all(30),
          child: Text(
            'شما به مدیریت کاربران دسترسی ندارید.',
            style: TextStyle(color: AppColors.textMuted, fontSize: 13),
          ),
        ),
      );
    }
    final isAdmin = user.role == 'ADMIN';

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: EdgeInsets.all(pageEdge(context)),
        children: [
          PageHeader(
            title: 'کاربران',
            description: 'مدیریت اعضای سازمان و نقش‌های دسترسی',
            actions: [
              if (isAdmin)
                PrimaryButton(
                  label: 'کاربر جدید',
                  icon: Icons.person_add_alt,
                  onPressed: () => showUserFormDialog(context, onSaved: _load),
                ),
            ],
          ),
          const SizedBox(height: 16),
          AppCard(
            padding: const EdgeInsets.all(12),
            child: LayoutBuilder(
              builder: (context, constraints) {
                final compact = constraints.maxWidth < 620;
                final search = TextField(
                  controller: _search,
                  textInputAction: TextInputAction.search,
                  onSubmitted: (_) {
                    setState(() => _query = _search.text.trim());
                    _load();
                  },
                  decoration: const InputDecoration(
                    hintText: 'جستجو در نام، ایمیل یا کد پرسنلی…',
                    prefixIcon: Icon(Icons.search, size: 18),
                  ),
                );
                final role = DropdownButtonFormField<String>(
                  value: _role,
                  items: [
                    const DropdownMenuItem(value: '', child: Text('همه نقش‌ها')),
                    for (final entry in roleLabels.entries)
                      DropdownMenuItem(value: entry.key, child: Text(entry.value)),
                  ],
                  onChanged: (value) {
                    setState(() => _role = value ?? '');
                    _load();
                  },
                );
                final submit = GhostButton(
                  label: 'جستجو',
                  onPressed: () {
                    setState(() => _query = _search.text.trim());
                    _load();
                  },
                );
                final count = Text(
                  '${toFa(_total)} کاربر',
                  style: const TextStyle(fontSize: 11, color: AppColors.textMuted),
                );

                if (compact) {
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      search,
                      const SizedBox(height: 8),
                      role,
                      const SizedBox(height: 8),
                      Row(children: [submit, const SizedBox(width: 10), count]),
                    ],
                  );
                }
                return Row(
                  children: [
                    Expanded(flex: 4, child: search),
                    const SizedBox(width: 8),
                    SizedBox(width: 180, child: role),
                    const SizedBox(width: 8),
                    submit,
                    const SizedBox(width: 10),
                    count,
                  ],
                );
              },
            ),
          ),
          const SizedBox(height: 14),
          if (_error.isNotEmpty) ...[
            ErrorNote(message: _error),
            const SizedBox(height: 12),
          ],
          if (_actionError.isNotEmpty) ...[
            ErrorNote(message: _actionError),
            const SizedBox(height: 12),
          ],
          if (_loading && _users.isEmpty)
            const LoadingView()
          else if (_users.isEmpty)
            const AppCard(child: EmptyState(title: 'کاربری یافت نشد'))
          else
            AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (var index = 0; index < _users.length; index++) ...[
                    _UserRow(
                      item: _users[index],
                      isAdmin: isAdmin,
                      isSelf: _users[index].id == user.id,
                      onChangeRole: (role) => _changeRole(_users[index], role),
                      onToggleActive: () => _toggleActive(_users[index]),
                    ),
                    if (index != _users.length - 1) const Divider(height: 1),
                  ],
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _UserRow extends StatelessWidget {
  const _UserRow({
    required this.item,
    required this.isAdmin,
    required this.isSelf,
    required this.onChangeRole,
    required this.onToggleActive,
  });

  final User item;
  final bool isAdmin;
  final bool isSelf;
  final ValueChanged<String> onChangeRole;
  final VoidCallback onToggleActive;

  @override
  Widget build(BuildContext context) {
    final compact = MediaQuery.sizeOf(context).width < 760;

    final identity = Row(
      children: [
        AppAvatar(name: item.fullName, url: item.avatarUrl, size: 32),
        const SizedBox(width: 9),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                item.fullName,
                style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
              ),
              Text(
                item.email,
                textDirection: TextDirection.ltr,
                textAlign: TextAlign.right,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted),
              ),
            ],
          ),
        ),
      ],
    );

    final department = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(item.department ?? '—',
            style: const TextStyle(fontSize: 12, color: AppColors.textSoft)),
        if (item.jobTitle != null)
          Text(item.jobTitle!,
              style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted)),
      ],
    );

    final roleWidget = isAdmin
        ? SizedBox(
            width: 130,
            child: DropdownButtonFormField<String>(
              value: item.role,
              isDense: true,
              style: const TextStyle(fontSize: 12, color: AppColors.text),
              items: [
                for (final entry in roleLabels.entries)
                  DropdownMenuItem(value: entry.key, child: Text(entry.value)),
              ],
              onChanged: isSelf ? null : (value) {
                if (value != null) onChangeRole(value);
              },
            ),
          )
        : AppBadge(label: roleLabel(item.role), tone: roleTone(item.role));

    final status = AppBadge(
      label: item.isActive ? 'فعال' : 'غیرفعال',
      tone: item.isActive ? 'green' : 'slate',
    );

    final reports = Text(
      '${toFa(item.reportCount)} گزارش',
      style: const TextStyle(fontSize: 11, color: AppColors.textMuted),
    );

    final action = isAdmin
        ? TextButton(
            onPressed: isSelf ? null : onToggleActive,
            style: TextButton.styleFrom(
              foregroundColor: item.isActive ? AppColors.red : AppColors.brand,
              padding: const EdgeInsets.symmetric(horizontal: 8),
              minimumSize: Size.zero,
            ),
            child: Text(
              item.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی',
              style: const TextStyle(fontSize: 11.5),
            ),
          )
        : const SizedBox.shrink();

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
      child: compact
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                identity,
                const SizedBox(height: 8),
                Wrap(
                  spacing: 10,
                  runSpacing: 8,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [roleWidget, status, reports, action],
                ),
                if (item.department != null || item.jobTitle != null) ...[
                  const SizedBox(height: 6),
                  department,
                ],
              ],
            )
          : Row(
              children: [
                Expanded(flex: 3, child: identity),
                const SizedBox(width: 8),
                Expanded(flex: 2, child: department),
                roleWidget,
                const SizedBox(width: 10),
                status,
                const SizedBox(width: 10),
                SizedBox(width: 72, child: reports),
                if (isAdmin) ...[const SizedBox(width: 6), action],
              ],
            ),
    );
  }
}
