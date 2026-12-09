import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../core/api_client.dart';
import '../core/format.dart';
import '../core/jalali.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/ui.dart';
import 'project_detail_page.dart';
import 'task_detail_page.dart';

class DashboardPage extends StatefulWidget {
  const DashboardPage({super.key, required this.onOpenReports});

  final VoidCallback onOpenReports;

  @override
  State<DashboardPage> createState() => _DashboardPageState();
}

class _DashboardPageState extends State<DashboardPage> {
  DashboardData? _data;
  String _error = '';
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = '';
    });
    try {
      final map = await AppScope.client(context).apiMap('/api/dashboard');
      final data = DashboardData.fromJson(map);
      if (!mounted) return;
      setState(() => _data = data);
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = AppScope.session(context);
    final user = session.user;
    final data = _data;

    if (_loading && data == null) return const LoadingView(label: 'در حال دریافت داشبورد…');
    if (data == null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ErrorNote(message: _error.isEmpty ? 'داده‌ای برای نمایش نیست' : _error),
              const SizedBox(height: 12),
              GhostButton(label: 'تلاش دوباره', onPressed: _load),
            ],
          ),
        ),
      );
    }

    final maxHours = data.weekly.fold<double>(1, (max, day) => day.hours > max ? day.hours : max);
    final firstName = (user?.fullName ?? '').split(' ').first;

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: EdgeInsets.all(pageEdge(context)),
        children: [
          PageHeader(
            title: 'سلام $firstName 👋',
            description: 'امروز ${formatJalaliLong(tehranNowIso())}',
            actions: [
              PrimaryButton(
                label: 'ثبت گزارش روز',
                icon: Icons.description_outlined,
                onPressed: widget.onOpenReports,
              ),
            ],
          ),
          const SizedBox(height: 16),
          _StatsGrid(data: data),
          const SizedBox(height: 16),
          TwoColumn(
            left: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      CardHeader(
                        title: 'گزارش‌های اخیر تیم',
                        trailing: TextButton(
                          onPressed: widget.onOpenReports,
                          child: const Text('همه گزارش‌ها'),
                        ),
                      ),
                      const Divider(height: 1),
                      if (data.recentReports.isEmpty)
                        const EmptyState(
                          title: 'هنوز گزارشی ثبت نشده است',
                          description: 'اولین گزارش روز را ثبت کنید',
                          icon: Icons.description_outlined,
                        )
                      else
                        for (final report in data.recentReports)
                          _RecentReportRow(report: report, onTap: widget.onOpenReports),
                    ],
                  ),
                ),
                const SizedBox(height: 14),
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const CardHeader(title: 'فعالیت هفت روز گذشته', subtitle: 'ساعت کار ثبت‌شده'),
                      const Divider(height: 1),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 18, 16, 14),
                        child: SizedBox(
                          height: 132,
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              for (final day in data.weekly)
                                Expanded(
                                  child: Padding(
                                    padding: const EdgeInsets.symmetric(horizontal: 4),
                                    child: Column(
                                      mainAxisAlignment: MainAxisAlignment.end,
                                      children: [
                                        Tooltip(
                                          message: '${formatJalali(day.date)} — ${toFa(formatNumber(day.hours))} ساعت',
                                          child: Container(
                                            height: (day.hours / maxHours * 96).clamp(6, 96),
                                            decoration: BoxDecoration(
                                              gradient: day.hours > 0
                                                  ? const LinearGradient(
                                                      begin: Alignment.topCenter,
                                                      end: Alignment.bottomCenter,
                                                      colors: [Color(0xFF8B5CF6), Color(0xFF6366F1)],
                                                    )
                                                  : null,
                                              color: day.hours > 0 ? null : AppColors.border,
                                              borderRadius: BorderRadius.circular(8),
                                            ),
                                          ),
                                        ),
                                        const SizedBox(height: 6),
                                        Text(
                                          formatJalali(day.date).split(' ').first,
                                          style: const TextStyle(fontSize: 10, color: AppColors.textMuted),
                                        ),
                                      ],
                                    ),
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
            right: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const CardHeader(title: 'تسک‌های من'),
                      const Divider(height: 1),
                      if (data.myTasks.isEmpty)
                        const EmptyState(title: 'تسک بازی ندارید', description: 'همه کارها انجام شده است')
                      else
                        for (final task in data.myTasks)
                          InkWell(
                            onTap: () => Navigator.of(context).push(
                              MaterialPageRoute(
                                builder: (_) => TaskDetailPage(taskId: task.id),
                              ),
                            ),
                            child: Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          task.title,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600),
                                        ),
                                        const SizedBox(height: 2),
                                        Text(
                                          task.dueDate == null
                                              ? task.projectName
                                              : '${task.projectName} · سررسید ${formatJalali(task.dueDate)}',
                                          style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted),
                                        ),
                                        const SizedBox(height: 6),
                                        AppProgress(value: task.progress),
                                      ],
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  AppBadge(
                                    label: taskStatusLabels[task.status] ?? task.status,
                                    tone: taskStatusTone(task.status),
                                  ),
                                ],
                              ),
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
                      CardHeader(
                        title: 'سررسیدهای نزدیک',
                        trailing: Text(
                          '${toFa(data.eventCount)} رویداد تقویم',
                          style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted),
                        ),
                      ),
                      const Divider(height: 1),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            if (data.projectDeadlines.isEmpty && data.taskDeadlines.isEmpty)
                              const Text(
                                'در دو هفته آینده سررسیدی ثبت نشده است.',
                                style: TextStyle(fontSize: 12, color: AppColors.textMuted),
                              ),
                            for (final project in data.projectDeadlines)
                              InkWell(
                                onTap: () => Navigator.of(context).push(
                                  MaterialPageRoute(
                                    builder: (_) => ProjectDetailPage(projectId: project.id),
                                  ),
                                ),
                                child: Padding(
                                  padding: const EdgeInsets.only(bottom: 10),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Row(
                                        children: [
                                          Expanded(
                                            child: Text(
                                              project.name,
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: const TextStyle(
                                                  fontSize: 12, fontWeight: FontWeight.w600),
                                            ),
                                          ),
                                          const AppBadge(label: 'پایان پروژه', tone: 'amber'),
                                        ],
                                      ),
                                      Text(
                                        '${project.code} · ${formatJalali(project.endDate)} · ${toFa(project.progress)}٪',
                                        style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            for (final task in data.taskDeadlines)
                              InkWell(
                                onTap: () => Navigator.of(context).push(
                                  MaterialPageRoute(
                                    builder: (_) => TaskDetailPage(taskId: task.id),
                                  ),
                                ),
                                child: Padding(
                                  padding: const EdgeInsets.only(bottom: 10),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Row(
                                        children: [
                                          Expanded(
                                            child: Text(
                                              task.title,
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: const TextStyle(fontSize: 12),
                                            ),
                                          ),
                                          Text(
                                            formatJalali(task.dueDate),
                                            style: const TextStyle(
                                                fontSize: 10.5, color: AppColors.textMuted),
                                          ),
                                        ],
                                      ),
                                      Text(
                                        '${task.projectName} · ${taskStatusLabels[task.status] ?? task.status}',
                                        style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted),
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
              ],
            ),
          ),
          const SizedBox(height: 16),
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const CardHeader(title: 'وضعیت پروژه‌ها'),
                const Divider(height: 1),
                Padding(
                  padding: const EdgeInsets.all(16),
                  child: Wrap(
                    spacing: 18,
                    runSpacing: 12,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      if (data.projectsByStatus.values.every((value) => value == 0))
                        const Text('پروژه‌ای برای نمایش نیست.',
                            style: TextStyle(fontSize: 12, color: AppColors.textMuted)),
                      for (final entry in data.projectsByStatus.entries)
                        if (entry.value > 0)
                          Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              AppBadge(label: projectStatusLabels[entry.key] ?? entry.key),
                              const SizedBox(width: 6),
                              Text(
                                toFa(entry.value),
                                style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                              ),
                            ],
                          ),
                      Text(
                        'اولویت‌ها: ${priorityLabels.values.join(' / ')}',
                        style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _StatsGrid extends StatelessWidget {
  const _StatsGrid({required this.data});

  final DashboardData data;

  @override
  Widget build(BuildContext context) {
    final stats = <_StatData>[
      _StatData(
        icon: Icons.folder_outlined,
        label: 'پروژه‌های در دسترس',
        value: toFa(data.projectTotal),
        hint: '${toFa(data.projectsByStatus['ACTIVE'] ?? 0)} پروژه در جریان',
      ),
      _StatData(
        icon: Icons.task_alt,
        label: 'تسک‌های باز',
        value: toFa(data.taskOpen),
        hint: 'از ${toFa(data.taskTotal)} تسک',
      ),
      _StatData(
        icon: Icons.warning_amber_outlined,
        label: 'تسک‌های عقب‌افتاده',
        value: toFa(data.taskOverdue),
        hint: 'سررسید گذشته، انجام‌نشده',
      ),
      _StatData(
        icon: Icons.schedule,
        label: 'ساعت کاری این ماه',
        value: toFa(formatNumber(data.myHoursThisMonth)),
        hint: '${toFa(data.mineToday)} گزارش امروز',
      ),
      if (data.people != null)
        _StatData(
          icon: Icons.groups_outlined,
          label: 'کاربران فعال',
          value: toFa(data.people!.values.fold<int>(0, (sum, count) => sum + count)),
          hint: '${toFa(data.people!['ADMIN'] ?? 0)} مدیر، ${toFa(data.people!['MANAGER'] ?? 0)} مدیر پروژه',
        ),
    ];

    return LayoutBuilder(
      builder: (context, constraints) {
        final columns = constraints.maxWidth >= 1000 ? 5 : (constraints.maxWidth >= 620 ? 3 : 2);
        const gap = 10.0;
        final width = (constraints.maxWidth - gap * (columns - 1)) / columns;
        return Wrap(
          spacing: gap,
          runSpacing: gap,
          children: [
            for (final stat in stats)
              SizedBox(
                width: width,
                child: AppCard(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: 32,
                        height: 32,
                        decoration: BoxDecoration(
                          color: AppColors.brandSoft,
                          borderRadius: BorderRadius.circular(9),
                        ),
                        child: Icon(stat.icon, size: 17, color: AppColors.brand),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        stat.label,
                        style: const TextStyle(fontSize: 11.5, color: AppColors.textSoft),
                      ),
                      Text(
                        stat.value,
                        style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800, height: 1.5),
                      ),
                      Text(
                        stat.hint,
                        style: const TextStyle(fontSize: 10, color: AppColors.textMuted),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}

class _StatData {
  const _StatData({required this.icon, required this.label, required this.value, required this.hint});

  final IconData icon;
  final String label;
  final String value;
  final String hint;
}

class _RecentReportRow extends StatelessWidget {
  const _RecentReportRow({required this.report, required this.onTap});

  final RecentReport report;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            AppAvatar(name: report.authorName, url: report.authorAvatar, size: 30),
            const SizedBox(width: 9),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          report.title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600),
                        ),
                      ),
                      const SizedBox(width: 6),
                      AppBadge(
                        label: report.projectCode ?? 'روزانه',
                        tone: report.projectCode == null ? 'slate' : 'blue',
                      ),
                    ],
                  ),
                  const SizedBox(height: 2),
                  Text(
                    [
                      report.authorName,
                      formatJalali(report.reportDate),
                      if (report.attachmentCount > 0) '${toFa(report.attachmentCount)} پیوست',
                    ].join(' · '),
                    style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
