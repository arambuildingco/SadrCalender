import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../core/format.dart';
import '../core/jalali.dart';
import '../core/theme.dart';
import '../pages/calendar_page.dart';
import '../pages/dashboard_page.dart';
import '../pages/profile_page.dart';
import '../pages/projects_page.dart';
import '../pages/reports_page.dart';
import '../pages/tasks_page.dart';
import '../pages/users_page.dart';
import 'ui.dart';

class _NavItem {
  const _NavItem({required this.label, required this.icon});

  final String label;
  final IconData icon;
}

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _tab = 0;
  final _scaffoldKey = GlobalKey<ScaffoldState>();

  List<_NavItem> _itemsFor(String? role) {
    return [
      const _NavItem(label: 'داشبورد', icon: Icons.space_dashboard_outlined),
      const _NavItem(label: 'پروژه‌ها', icon: Icons.folder_outlined),
      const _NavItem(label: 'تسک‌ها', icon: Icons.task_alt),
      const _NavItem(label: 'گزارش‌های روزانه', icon: Icons.description_outlined),
      const _NavItem(label: 'تقویم شمسی', icon: Icons.calendar_month_outlined),
      if (role == 'ADMIN' || role == 'MANAGER')
        const _NavItem(label: 'کاربران', icon: Icons.people_outline),
      const _NavItem(label: 'پروفایل من', icon: Icons.person_outline),
    ];
  }

  void _select(int index) {
    setState(() => _tab = index);
  }

  @override
  Widget build(BuildContext context) {
    final session = AppScope.session(context);
    final user = session.user;
    if (user == null) return const SizedBox.shrink();

    final items = _itemsFor(user.role);
    if (_tab >= items.length) _tab = 0;

    final isStaff = user.role == 'ADMIN' || user.role == 'MANAGER';
    final pages = <Widget>[
      DashboardPage(onOpenReports: () => _select(3)),
      const ProjectsPage(),
      const TasksPage(),
      const ReportsPage(),
      const CalendarPage(),
      if (isStaff) const UsersPage(),
      const ProfilePage(),
    ];

    final sidebar = _Sidebar(
      items: items,
      selected: _tab,
      onSelect: (index) {
        _select(index);
        if (_scaffoldKey.currentState?.isDrawerOpen ?? false) {
          _scaffoldKey.currentState?.closeDrawer();
        }
      },
      userName: user.fullName,
      userRole: roleLabel(user.role),
      avatarUrl: user.avatarUrl,
      onProfile: () => _select(items.length - 1),
      onSignOut: () => _signOut(context),
    );

    final content = Column(
      children: [
        Container(
          height: 58,
          padding: const EdgeInsets.symmetric(horizontal: 14),
          decoration: const BoxDecoration(
            color: AppColors.surface,
            border: Border(bottom: BorderSide(color: AppColors.border)),
          ),
          child: Row(
            children: [
              if (isCompact(context))
                IconButton(
                  onPressed: () => _scaffoldKey.currentState?.openDrawer(),
                  icon: const Icon(Icons.menu, size: 20),
                  tooltip: 'منو',
                  color: AppColors.textSoft,
                ),
              Expanded(
                child: Text(
                  items[_tab].label,
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                ),
              ),
              if (!isCompact(context))
                Text(
                  formatJalaliLong(tehranNowIso()),
                  style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
                ),
            ],
          ),
        ),
        Expanded(
          child: IndexedStack(index: _tab, children: pages),
        ),
      ],
    );

    if (isCompact(context)) {
      return Scaffold(
        key: _scaffoldKey,
        backgroundColor: AppColors.bg,
        drawer: Directionality(
          textDirection: TextDirection.rtl,
          child: Drawer(
            width: 270,
            backgroundColor: AppColors.sidebar,
            child: SafeArea(child: sidebar),
          ),
        ),
        body: SafeArea(child: content),
      );
    }

    return Scaffold(
      backgroundColor: AppColors.bg,
      body: Row(
        children: [
          SizedBox(width: 256, child: sidebar),
          Expanded(
            child: SafeArea(
              child: content,
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _signOut(BuildContext context) async {
    await AppScope.session(context).signOut();
  }
}

class _Sidebar extends StatelessWidget {
  const _Sidebar({
    required this.items,
    required this.selected,
    required this.onSelect,
    required this.userName,
    required this.userRole,
    required this.avatarUrl,
    required this.onProfile,
    required this.onSignOut,
  });

  final List<_NavItem> items;
  final int selected;
  final ValueChanged<int> onSelect;
  final String userName;
  final String userRole;
  final String? avatarUrl;
  final VoidCallback onProfile;
  final VoidCallback onSignOut;

  @override
  Widget build(BuildContext context) {
    return Container(
      color: AppColors.sidebar,
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 18, 16, 18),
            child: Row(
              children: [
                Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(
                      colors: [Color(0xFF8B5CF6), Color(0xFF6366F1)],
                    ),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  alignment: Alignment.center,
                  child: const Text(
                    'گ',
                    style: TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 17),
                  ),
                ),
                const SizedBox(width: 10),
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'سامانه گزارش پروژه',
                        style: TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w700),
                      ),
                      Text(
                        'مدیریت پروژه و تقویم شمسی',
                        style: TextStyle(color: Color(0xFF94A3B8), fontSize: 10.5),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const Divider(color: Color(0xFF1E293B), height: 1),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
              children: [
                const _SectionLabel('فضای کاری'),
                for (var index = 0; index < items.length; index++)
                  if (index != items.length - 1)
                    _SidebarLink(
                      item: items[index],
                      active: index == selected,
                      onTap: () => onSelect(index),
                    ),
                const _SectionLabel('حساب من'),
                _SidebarLink(
                  item: items.last,
                  active: items.length - 1 == selected,
                  onTap: () => onSelect(items.length - 1),
                ),
              ],
            ),
          ),
          const Divider(color: Color(0xFF1E293B), height: 1),
          Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              children: [
                AppAvatar(name: userName, url: avatarUrl, size: 32),
                const SizedBox(width: 8),
                Expanded(
                  child: GestureDetector(
                    onTap: onProfile,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          userName,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w600),
                        ),
                        Text(
                          userRole,
                          style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 10.5),
                        ),
                      ],
                    ),
                  ),
                ),
                IconButton(
                  onPressed: onSignOut,
                  tooltip: 'خروج',
                  icon: const Icon(Icons.logout, size: 17, color: Color(0xFF94A3B8)),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SectionLabel extends StatelessWidget {
  const _SectionLabel(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(8, 8, 8, 6),
      child: Text(
        text,
        style: const TextStyle(color: Color(0xFF64748B), fontSize: 10.5, fontWeight: FontWeight.w600),
      ),
    );
  }
}

class _SidebarLink extends StatelessWidget {
  const _SidebarLink({required this.item, required this.active, required this.onTap});

  final _NavItem item;
  final bool active;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 2),
      child: Material(
        color: active ? AppColors.brand : Colors.transparent,
        borderRadius: BorderRadius.circular(9),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(9),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
            child: Row(
              children: [
                Icon(item.icon, size: 18, color: active ? Colors.white : const Color(0xFF94A3B8)),
                const SizedBox(width: 9),
                Text(
                  item.label,
                  style: TextStyle(
                    color: active ? Colors.white : const Color(0xFFCBD5E1),
                    fontSize: 12.5,
                    fontWeight: active ? FontWeight.w600 : FontWeight.w400,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
