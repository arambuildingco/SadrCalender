import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../core/api_client.dart';
import '../core/format.dart';
import '../core/jalali.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/ui.dart';
import 'project_detail_page.dart';
import 'project_form_dialog.dart';

class ProjectsPage extends StatefulWidget {
  const ProjectsPage({super.key});

  @override
  State<ProjectsPage> createState() => _ProjectsPageState();
}

class _ProjectsPageState extends State<ProjectsPage> {
  final _search = TextEditingController();
  String _query = '';
  String _status = '';
  List<Project> _projects = const [];
  int _total = 0;
  bool _loading = true;
  String _error = '';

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
        '/api/projects',
        Project.fromJson,
        query: {'q': _query, 'status': _status, 'pageSize': 100},
      );
      if (!mounted) return;
      setState(() {
        _projects = result.items;
        _total = result.total;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _applySearch() {
    setState(() => _query = _search.text.trim());
    _load();
  }

  @override
  Widget build(BuildContext context) {
    final user = AppScope.session(context).user;
    final canManage = user != null && user.role != 'CLIENT';

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: EdgeInsets.all(pageEdge(context)),
        children: [
          PageHeader(
            title: 'پروژه‌ها',
            description: 'پروژه‌هایی که به آن‌ها دسترسی دارید',
            actions: [
              if (canManage)
                PrimaryButton(
                  label: 'پروژه جدید',
                  icon: Icons.add,
                  onPressed: () async {
                    await showProjectFormDialog(context, onSaved: _load);
                  },
                ),
            ],
          ),
          const SizedBox(height: 16),
          AppCard(
            padding: const EdgeInsets.all(12),
            child: LayoutBuilder(
              builder: (context, constraints) {
                final compact = constraints.maxWidth < 620;
                final searchField = TextField(
                  controller: _search,
                  textInputAction: TextInputAction.search,
                  onSubmitted: (_) => _applySearch(),
                  decoration: const InputDecoration(
                    hintText: 'جستجو در نام یا کد پروژه…',
                    prefixIcon: Icon(Icons.search, size: 18),
                  ),
                );
                final statusField = DropdownButtonFormField<String>(
                  value: _status,
                  items: [
                    const DropdownMenuItem(value: '', child: Text('همه وضعیت‌ها')),
                    for (final entry in projectStatusLabels.entries)
                      DropdownMenuItem(value: entry.key, child: Text(entry.value)),
                  ],
                  onChanged: (value) {
                    setState(() => _status = value ?? '');
                    _load();
                  },
                );
                final submit = GhostButton(label: 'جستجو', onPressed: _applySearch);
                final count = Text(
                  '${toFa(_total)} پروژه',
                  style: const TextStyle(fontSize: 11, color: AppColors.textMuted),
                );

                if (compact) {
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      searchField,
                      const SizedBox(height: 8),
                      statusField,
                      const SizedBox(height: 8),
                      Row(children: [submit, const SizedBox(width: 10), count]),
                    ],
                  );
                }
                return Row(
                  children: [
                    Expanded(flex: 4, child: searchField),
                    const SizedBox(width: 8),
                    SizedBox(width: 180, child: statusField),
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
          if (_loading && _projects.isEmpty)
            const LoadingView()
          else if (_projects.isEmpty)
            const AppCard(
              child: EmptyState(
                title: 'پروژه‌ای یافت نشد',
                description: 'فیلترها را تغییر دهید یا پروژه جدیدی ایجاد کنید',
                icon: Icons.folder_outlined,
              ),
            )
          else
            LayoutBuilder(
              builder: (context, constraints) {
                final columns = constraints.maxWidth >= 1040
                    ? 3
                    : (constraints.maxWidth >= 640 ? 2 : 1);
                const gap = 12.0;
                final width = (constraints.maxWidth - gap * (columns - 1)) / columns;
                return Wrap(
                  spacing: gap,
                  runSpacing: gap,
                  children: [
                    for (final project in _projects)
                      SizedBox(
                        width: width,
                        child: _ProjectCard(
                          project: project,
                          onTap: () => Navigator.of(context).push(
                            MaterialPageRoute(
                              builder: (_) => ProjectDetailPage(projectId: project.id),
                            ),
                          ),
                        ),
                      ),
                  ],
                );
              },
            ),
        ],
      ),
    );
  }
}

class _ProjectCard extends StatelessWidget {
  const _ProjectCard({required this.project, required this.onTap});

  final Project project;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      onTap: onTap,
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      project.code,
                      style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted),
                    ),
                    Text(
                      project.name,
                      style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700, height: 1.6),
                    ),
                  ],
                ),
              ),
              AppBadge(
                label: projectStatusLabels[project.status] ?? project.status,
                tone: projectStatusTone(project.status),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              AppBadge(
                label: priorityLabels[project.priority] ?? project.priority,
                tone: priorityTone(project.priority),
              ),
              Text(
                'کارفرما: ${project.client?.fullName ?? '—'}',
                style: const TextStyle(fontSize: 11.5, color: AppColors.textSoft),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              const Text('پیشرفت', style: TextStyle(fontSize: 11, color: AppColors.textMuted)),
              const Spacer(),
              Text(
                '${toFa(project.progress)}٪',
                style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700),
              ),
            ],
          ),
          const SizedBox(height: 5),
          AppProgress(value: project.progress),
          const SizedBox(height: 12),
          const Divider(height: 1),
          const SizedBox(height: 10),
          Row(
            children: [
              _Meta(text: '${toFa(project.taskCount)} تسک'),
              const SizedBox(width: 12),
              _Meta(text: '${toFa(project.memberCount)} عضو'),
              const SizedBox(width: 12),
              _Meta(text: '${toFa(project.reportCount)} گزارش'),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            '${formatJalali(project.startDate)} تا ${formatJalali(project.endDate)}',
            style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted),
          ),
        ],
      ),
    );
  }
}

class _Meta extends StatelessWidget {
  const _Meta({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Text(text, style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted));
  }
}
