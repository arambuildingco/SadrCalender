import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../core/api_client.dart';
import '../core/format.dart';
import '../core/jalali.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/ui.dart';
import 'task_detail_page.dart';

class TasksPage extends StatefulWidget {
  const TasksPage({super.key});

  @override
  State<TasksPage> createState() => _TasksPageState();
}

class _TasksPageState extends State<TasksPage> {
  final _search = TextEditingController();
  String _query = '';
  String _status = '';
  bool _mine = false;
  List<Task> _tasks = const [];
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
      final user = AppScope.peekSession(context).user;
      final result = await AppScope.client(context).apiList(
        '/api/tasks',
        Task.fromJson,
        query: {
          'q': _query,
          'status': _status,
          'assigneeId': _mine ? user?.id : null,
          'pageSize': 100,
        },
      );
      if (!mounted) return;
      setState(() {
        _tasks = result.items;
        _total = result.total;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final groups = [
      for (final status in taskStatusOrder)
        (
          status: status,
          items: _tasks.where((task) => task.status == status).toList(),
        ),
    ].where((group) => group.items.isNotEmpty).toList();

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: EdgeInsets.all(pageEdge(context)),
        children: [
          const PageHeader(
            title: 'تسک‌ها',
            description: 'همه تسک‌های پروژه‌های در دسترس شما',
          ),
          const SizedBox(height: 16),
          AppCard(
            padding: const EdgeInsets.all(12),
            child: LayoutBuilder(
              builder: (context, constraints) {
                final compact = constraints.maxWidth < 700;
                final search = TextField(
                  controller: _search,
                  textInputAction: TextInputAction.search,
                  onSubmitted: (_) {
                    setState(() => _query = _search.text.trim());
                    _load();
                  },
                  decoration: const InputDecoration(
                    hintText: 'جستجو در عنوان تسک…',
                    prefixIcon: Icon(Icons.search, size: 18),
                  ),
                );
                final status = DropdownButtonFormField<String>(
                  value: _status,
                  items: [
                    const DropdownMenuItem(value: '', child: Text('همه وضعیت‌ها')),
                    for (final entry in taskStatusLabels.entries)
                      DropdownMenuItem(value: entry.key, child: Text(entry.value)),
                  ],
                  onChanged: (value) {
                    setState(() => _status = value ?? '');
                    _load();
                  },
                );
                final mine = TextButton(
                  onPressed: () {
                    setState(() => _mine = !_mine);
                    _load();
                  },
                  style: TextButton.styleFrom(
                    backgroundColor: _mine ? AppColors.brand : AppColors.slateSoft,
                    foregroundColor: _mine ? Colors.white : AppColors.textSoft,
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                  child: const Text('فقط تسک‌های من', style: TextStyle(fontSize: 12)),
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
                      status,
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          mine,
                          const SizedBox(width: 8),
                          submit,
                          const Spacer(),
                          Text(
                            '${toFa(_total)} تسک',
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
                    SizedBox(width: 170, child: status),
                    const SizedBox(width: 8),
                    mine,
                    const SizedBox(width: 8),
                    submit,
                    const SizedBox(width: 10),
                    Text(
                      '${toFa(_total)} تسک',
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
          if (_loading && _tasks.isEmpty)
            const LoadingView()
          else if (_tasks.isEmpty)
            const AppCard(
              child: EmptyState(
                title: 'تسکی یافت نشد',
                description: 'فیلترها را تغییر دهید',
                icon: Icons.task_alt,
              ),
            )
          else
            for (final group in groups) ...[
              AppCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 10),
                      child: Row(
                        children: [
                          AppBadge(
                            label: taskStatusLabels[group.status] ?? group.status,
                            tone: taskStatusTone(group.status),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            '${toFa(group.items.length)} تسک',
                            style: const TextStyle(fontSize: 11, color: AppColors.textMuted),
                          ),
                        ],
                      ),
                    ),
                    const Divider(height: 1),
                    for (final task in group.items)
                      _TaskListRow(
                        task: task,
                        onTap: () async {
                          await Navigator.of(context).push(
                            MaterialPageRoute(
                              builder: (_) => TaskDetailPage(taskId: task.id),
                            ),
                          );
                          if (mounted) _load();
                        },
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
            ],
        ],
      ),
    );
  }
}

class _TaskListRow extends StatelessWidget {
  const _TaskListRow({required this.task, required this.onTap});

  final Task task;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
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
                        task.title,
                        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        task.project?.name ?? '—',
                        style: const TextStyle(fontSize: 10.5, color: AppColors.textSoft),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                AppBadge(
                  label: priorityLabels[task.priority] ?? task.priority,
                  tone: priorityTone(task.priority),
                ),
              ],
            ),
            const SizedBox(height: 7),
            Row(
              children: [
                if (task.assignee != null) ...[
                  AppAvatar(name: task.assignee!.fullName, url: task.assignee!.avatarUrl, size: 20),
                  const SizedBox(width: 5),
                  Text(
                    task.assignee!.fullName,
                    style: const TextStyle(fontSize: 10.5, color: AppColors.textSoft),
                  ),
                  const SizedBox(width: 10),
                ],
                Text(
                  formatJalali(task.dueDate),
                  style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted),
                ),
                const Spacer(),
                Text(
                  '${toFa(task.doneSteps)}/${toFa(task.steps.length)} مرحله',
                  style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted),
                ),
              ],
            ),
            const SizedBox(height: 7),
            Row(
              children: [
                Expanded(child: AppProgress(value: task.progress)),
                const SizedBox(width: 8),
                Text(
                  '${toFa(task.progress)}٪',
                  style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
