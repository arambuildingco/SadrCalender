import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../core/api_client.dart';
import '../core/format.dart';
import '../core/jalali.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/ui.dart';
import 'report_detail_dialog.dart';
import 'report_editor_dialog.dart';

class ReportsPage extends StatefulWidget {
  const ReportsPage({super.key});

  @override
  State<ReportsPage> createState() => _ReportsPageState();
}

class _ReportsPageState extends State<ReportsPage> {
  final _search = TextEditingController();
  String _query = '';
  String _type = '';
  String _projectId = '';
  List<Report> _reports = const [];
  List<Project> _projects = const [];
  int _total = 0;
  bool _loading = true;
  String _error = '';

  @override
  void initState() {
    super.initState();
    _load();
    _loadProjects();
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  Future<void> _loadProjects() async {
    try {
      final result = await AppScope.client(context).apiList(
        '/api/projects',
        Project.fromJson,
        query: {'pageSize': 100},
      );
      if (!mounted) return;
      setState(() => _projects = result.items);
    } catch (_) {
      // Filters and the editor still work without the project list.
    }
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = '';
    });
    try {
      final result = await AppScope.client(context).apiList(
        '/api/reports',
        Report.fromJson,
        query: {
          'q': _query,
          'type': _type,
          'projectId': _projectId,
          'pageSize': 50,
        },
      );
      if (!mounted) return;
      setState(() {
        _reports = result.items;
        _total = result.total;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  bool _canEdit(Report report) {
    final user = AppScope.session(context).user;
    if (user == null) return false;
    return report.authorId == user.id || user.role == 'ADMIN';
  }

  Future<void> _openEditor({Report? report}) async {
    await showReportEditorDialog(
      context,
      report: report,
      projects: _projects,
      onSaved: _load,
    );
  }

  Future<void> _openDetail(Report report) async {
    await showReportDetailDialog(
      context,
      report: report,
      canEdit: _canEdit(report),
      onChanged: _load,
      onEdit: (value) => _openEditor(report: value),
      onDelete: (value) async {
        try {
          await AppScope.client(context).api('/api/reports/${value.id}', method: 'DELETE');
          await _load();
        } catch (error) {
          if (mounted) showNotice(context, errorMessage(error));
        }
      },
    );
    if (mounted) _load();
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: EdgeInsets.all(pageEdge(context)),
        children: [
          PageHeader(
            title: 'گزارش‌های روزانه',
            description: 'گزارش‌های خودتان و هم‌تیمی‌ها',
            actions: [
              PrimaryButton(
                label: 'گزارش جدید',
                icon: Icons.add,
                onPressed: () => _openEditor(),
              ),
            ],
          ),
          const SizedBox(height: 16),
          AppCard(
            padding: const EdgeInsets.all(12),
            child: LayoutBuilder(
              builder: (context, constraints) {
                final compact = constraints.maxWidth < 760;
                final search = TextField(
                  controller: _search,
                  textInputAction: TextInputAction.search,
                  onSubmitted: (_) {
                    setState(() => _query = _search.text.trim());
                    _load();
                  },
                  decoration: const InputDecoration(
                    hintText: 'جستجو در عنوان یا متن گزارش…',
                    prefixIcon: Icon(Icons.search, size: 18),
                  ),
                );
                final type = DropdownButtonFormField<String>(
                  value: _type,
                  items: const [
                    DropdownMenuItem(value: '', child: Text('همه انواع')),
                    DropdownMenuItem(value: 'normal', child: Text('گزارش عمومی')),
                    DropdownMenuItem(value: 'project', child: Text('گزارش پروژه')),
                    DropdownMenuItem(value: 'task', child: Text('گزارش تسک')),
                  ],
                  onChanged: (value) {
                    setState(() => _type = value ?? '');
                    _load();
                  },
                );
                final project = DropdownButtonFormField<String>(
                  value: _projectId,
                  isExpanded: true,
                  items: [
                    const DropdownMenuItem(value: '', child: Text('همه پروژه‌ها')),
                    for (final item in _projects)
                      DropdownMenuItem(value: item.id, child: Text(item.name)),
                  ],
                  onChanged: (value) {
                    setState(() => _projectId = value ?? '');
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

                if (compact) {
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      search,
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          Expanded(child: type),
                          const SizedBox(width: 8),
                          Expanded(child: project),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          submit,
                          const SizedBox(width: 10),
                          Text(
                            '${toFa(_total)} گزارش',
                            style: const TextStyle(fontSize: 11, color: AppColors.textMuted),
                          ),
                        ],
                      ),
                    ],
                  );
                }
                return Row(
                  children: [
                    Expanded(flex: 4, child: search),
                    const SizedBox(width: 8),
                    SizedBox(width: 150, child: type),
                    const SizedBox(width: 8),
                    SizedBox(width: 170, child: project),
                    const SizedBox(width: 8),
                    submit,
                    const SizedBox(width: 10),
                    Text(
                      '${toFa(_total)} گزارش',
                      style: const TextStyle(fontSize: 11, color: AppColors.textMuted),
                    ),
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
          if (_loading && _reports.isEmpty)
            const LoadingView()
          else if (_reports.isEmpty)
            const AppCard(
              child: EmptyState(
                title: 'گزارشی یافت نشد',
                description: 'اولین گزارش روز را ثبت کنید',
                icon: Icons.description_outlined,
              ),
            )
          else
            AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (var index = 0; index < _reports.length; index++) ...[
                    _ReportRow(
                      report: _reports[index],
                      canEdit: _canEdit(_reports[index]),
                      onOpen: () => _openDetail(_reports[index]),
                      onEdit: () => _openEditor(report: _reports[index]),
                    ),
                    if (index != _reports.length - 1) const Divider(height: 1),
                  ],
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _ReportRow extends StatelessWidget {
  const _ReportRow({
    required this.report,
    required this.canEdit,
    required this.onOpen,
    required this.onEdit,
  });

  final Report report;
  final bool canEdit;
  final VoidCallback onOpen;
  final VoidCallback onEdit;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onOpen,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            AppAvatar(name: report.author.fullName, url: report.author.avatarUrl, size: 34),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Wrap(
                    spacing: 6,
                    runSpacing: 4,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      Text(
                        report.title,
                        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                      ),
                      AppBadge(
                        label: report.project?.name ?? 'عمومی',
                        tone: report.project == null ? 'slate' : 'blue',
                      ),
                      AppBadge(
                        label: visibilityLabels[report.visibility] ?? report.visibility,
                        tone: report.visibility == 'PRIVATE' ? 'slate' : 'green',
                      ),
                      if (report.task != null)
                        AppBadge(label: 'تسک: ${report.task!.title}', tone: 'violet'),
                    ],
                  ),
                  const SizedBox(height: 3),
                  Text(
                    report.content,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 12, color: AppColors.textSoft),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    [
                      report.author.fullName,
                      formatJalaliLong(report.reportDate),
                      if (report.hoursWorked != null)
                        '${toFa(formatNumber(report.hoursWorked!))} ساعت',
                      if (report.attachments.isNotEmpty)
                        '${toFa(report.attachments.length)} پیوست',
                    ].join(' · '),
                    style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                GhostButton(label: 'مشاهده', dense: true, onPressed: onOpen),
                if (canEdit)
                  TextButton(
                    onPressed: onEdit,
                    style: TextButton.styleFrom(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      minimumSize: Size.zero,
                    ),
                    child: const Text('ویرایش', style: TextStyle(fontSize: 11.5)),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
