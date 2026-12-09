import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../core/api_client.dart';
import '../core/format.dart';
import '../core/jalali.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/ui.dart';
import 'project_form_dialog.dart';
import 'task_detail_page.dart';
import 'task_form_dialog.dart';

class ProjectDetailPage extends StatefulWidget {
  const ProjectDetailPage({super.key, required this.projectId});

  final String projectId;

  @override
  State<ProjectDetailPage> createState() => _ProjectDetailPageState();
}

class _ProjectDetailPageState extends State<ProjectDetailPage> {
  Project? _project;
  bool _loading = true;
  String _error = '';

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
      final map = await AppScope.client(context).apiMap('/api/projects/${widget.projectId}');
      if (!mounted) return;
      setState(() => _project = Project.fromJson(map));
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _deleteProject(Project project) async {
    final confirmed = await confirmDialog(
      context,
      'پروژه «${project.name}» و همه تسک‌ها و گزارش‌های آن حذف می‌شود. ادامه می‌دهید؟',
      confirmLabel: 'حذف پروژه',
    );
    if (!confirmed || !mounted) return;
    try {
      await AppScope.client(context).api('/api/projects/${project.id}', method: 'DELETE');
      if (mounted) Navigator.of(context).pop();
    } catch (error) {
      if (mounted) showNotice(context, errorMessage(error));
    }
  }

  Future<void> _removeMember(Project project, ProjectMember member) async {
    final confirmed = await confirmDialog(
      context,
      'عضویت «${member.user.fullName}» در این پروژه حذف شود؟',
      confirmLabel: 'حذف عضو',
    );
    if (!confirmed || !mounted) return;
    try {
      await AppScope.client(context).api(
        '/api/projects/${project.id}/members/${member.userId}',
        method: 'DELETE',
      );
      await _load();
    } catch (error) {
      if (mounted) showNotice(context, errorMessage(error));
    }
  }

  Future<void> _addMember(Project project) async {
    final key = GlobalKey<_AddMemberBodyState>();
    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (_) => FormDialogFrame(
        title: 'افزودن عضو به پروژه',
        submitLabel: 'افزودن',
        child: _AddMemberBody(key: key, project: project),
        onSubmit: () async => key.currentState?.submit() ?? 'فرم آماده نیست',
      ),
    );
    if (mounted) _load();
  }

  @override
  Widget build(BuildContext context) {
    final user = AppScope.session(context).user;
    final canManage = user != null && user.role != 'CLIENT';
    final isAdmin = user?.role == 'ADMIN';
    final project = _project;

    return DetailScaffold(
      title: 'جزئیات پروژه',
      child: _loading && project == null
          ? const LoadingView()
          : project == null
              ? Column(
                  children: [
                    ErrorNote(message: _error.isEmpty ? 'پروژه یافت نشد' : _error),
                    const SizedBox(height: 12),
                    GhostButton(label: 'تلاش دوباره', onPressed: _load),
                  ],
                )
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    PageHeader(
                      title: project.name,
                      description: project.code,
                      titleSuffix: Wrap(
                        spacing: 6,
                        children: [
                          AppBadge(
                            label: projectStatusLabels[project.status] ?? project.status,
                            tone: projectStatusTone(project.status),
                          ),
                          AppBadge(
                            label: priorityLabels[project.priority] ?? project.priority,
                            tone: priorityTone(project.priority),
                          ),
                        ],
                      ),
                      actions: [
                        if (canManage) ...[
                          GhostButton(
                            label: 'ویرایش پروژه',
                            onPressed: () => showProjectFormDialog(
                              context,
                              project: project,
                              onSaved: _load,
                            ),
                          ),
                          PrimaryButton(
                            label: 'تسک جدید',
                            icon: Icons.add,
                            onPressed: () => showTaskFormDialog(
                              context,
                              projectId: project.id,
                              members: project.members.map((member) => member.user).toList(),
                              onSaved: _load,
                            ),
                          ),
                        ],
                        if (isAdmin)
                          DangerButton(
                            label: 'حذف',
                            icon: Icons.delete_outline,
                            onPressed: () => _deleteProject(project),
                          ),
                      ],
                    ),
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
                                  title: 'تسک‌ها',
                                  trailing: Text(
                                    '${toFa(project.tasks.length)} تسک',
                                    style: const TextStyle(
                                        fontSize: 10.5, color: AppColors.textMuted),
                                  ),
                                ),
                                const Divider(height: 1),
                                if (project.tasks.isEmpty)
                                  EmptyState(
                                    title: 'تسکی ثبت نشده است',
                                    description: canManage ? 'اولین تسک پروژه را ایجاد کنید' : null,
                                    icon: Icons.task_alt,
                                  )
                                else
                                  for (final task in project.tasks)
                                    _TaskRow(
                                      task: task,
                                      onTap: () => Navigator.of(context).push(
                                        MaterialPageRoute(
                                          builder: (_) => TaskDetailPage(taskId: task.id),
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
                                const CardHeader(title: 'درباره پروژه'),
                                const Divider(height: 1),
                                Padding(
                                  padding: const EdgeInsets.all(16),
                                  child: Text(
                                    project.description?.trim().isNotEmpty == true
                                        ? project.description!
                                        : 'توضیحی ثبت نشده است.',
                                    style: const TextStyle(
                                      fontSize: 12.5,
                                      color: AppColors.textSoft,
                                      height: 1.9,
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
                                CardHeader(
                                  title: 'اطلاعات پروژه',
                                  trailing: Text(
                                    '${toFa(project.progress)}٪',
                                    style: const TextStyle(
                                        fontSize: 12, fontWeight: FontWeight.w700),
                                  ),
                                ),
                                const Divider(height: 1),
                                Padding(
                                  padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
                                  child: Column(
                                    children: [
                                      AppProgress(value: project.progress),
                                      const SizedBox(height: 8),
                                      KeyValueText(
                                          label: 'کارفرما', value: project.client?.fullName ?? '—'),
                                      KeyValueText(
                                          label: 'مدیر/ایجادکننده',
                                          value: project.createdByName.isEmpty
                                              ? '—'
                                              : project.createdByName),
                                      KeyValueText(
                                          label: 'شروع', value: formatJalali(project.startDate)),
                                      KeyValueText(
                                          label: 'پایان', value: formatJalali(project.endDate)),
                                      KeyValueText(
                                          label: 'بودجه', value: formatCurrency(project.budget)),
                                      KeyValueText(
                                          label: 'محل اجرا', value: project.location ?? '—'),
                                      KeyValueText(
                                          label: 'گزارش‌ها',
                                          value: '${toFa(project.reportCount)} گزارش'),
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
                                CardHeader(
                                  title: 'اعضای تیم',
                                  trailing: canManage
                                      ? TextButton(
                                          onPressed: () => _addMember(project),
                                          child: const Text('افزودن عضو'),
                                        )
                                      : null,
                                ),
                                const Divider(height: 1),
                                if (project.members.isEmpty)
                                  const EmptyState(title: 'عضوی ثبت نشده است')
                                else
                                  for (final member in project.members)
                                    Padding(
                                      padding: const EdgeInsets.symmetric(
                                          horizontal: 16, vertical: 9),
                                      child: Row(
                                        children: [
                                          AppAvatar(
                                            name: member.user.fullName,
                                            url: member.user.avatarUrl,
                                            size: 30,
                                          ),
                                          const SizedBox(width: 8),
                                          Expanded(
                                            child: Column(
                                              crossAxisAlignment: CrossAxisAlignment.start,
                                              children: [
                                                Text(
                                                  member.user.fullName,
                                                  maxLines: 1,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: const TextStyle(
                                                      fontSize: 12, fontWeight: FontWeight.w600),
                                                ),
                                                Text(
                                                  [
                                                    projectRoleLabels[member.roleOnProject] ??
                                                        member.roleOnProject,
                                                    if (member.user.jobTitle != null)
                                                      member.user.jobTitle!,
                                                  ].join(' · '),
                                                  style: const TextStyle(
                                                      fontSize: 10.5, color: AppColors.textMuted),
                                                ),
                                              ],
                                            ),
                                          ),
                                          if (canManage)
                                            TextButton(
                                              onPressed: () => _removeMember(project, member),
                                              style: TextButton.styleFrom(
                                                foregroundColor: AppColors.red,
                                                padding: const EdgeInsets.symmetric(horizontal: 8),
                                              ),
                                              child: const Text('حذف',
                                                  style: TextStyle(fontSize: 11.5)),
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
                ),
    );
  }
}

class _TaskRow extends StatelessWidget {
  const _TaskRow({required this.task, required this.onTap});

  final Task task;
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
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    task.title,
                    style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600),
                  ),
                  Text(
                    '${toFa(task.doneSteps)} از ${toFa(task.steps.length)} مرحله · ${formatJalali(task.dueDate)}',
                    style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted),
                  ),
                  const SizedBox(height: 6),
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
            const SizedBox(width: 10),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                AppBadge(
                  label: taskStatusLabels[task.status] ?? task.status,
                  tone: taskStatusTone(task.status),
                ),
                if (task.assignee != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        AppAvatar(
                          name: task.assignee!.fullName,
                          url: task.assignee!.avatarUrl,
                          size: 20,
                        ),
                        const SizedBox(width: 5),
                        Text(
                          task.assignee!.fullName,
                          style: const TextStyle(fontSize: 10.5, color: AppColors.textSoft),
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _AddMemberBody extends StatefulWidget {
  const _AddMemberBody({super.key, required this.project});

  final Project project;

  @override
  State<_AddMemberBody> createState() => _AddMemberBodyState();
}

class _AddMemberBodyState extends State<_AddMemberBody> {
  List<User> _users = const [];
  String _userId = '';
  String _role = 'MEMBER';

  @override
  void initState() {
    super.initState();
    _loadUsers();
  }

  Future<void> _loadUsers() async {
    try {
      final result = await AppScope.client(context).apiList(
        '/api/users',
        User.fromJson,
        query: {'pageSize': 100},
      );
      if (!mounted) return;
      setState(() => _users = result.items);
    } catch (_) {
      // Leave the list empty; the select stays usable with no candidates.
    }
  }

  Future<String?> submit() async {
    if (_userId.isEmpty) return 'یک کاربر را انتخاب کنید.';
    try {
      await AppScope.client(context).api(
        '/api/projects/${widget.project.id}/members',
        method: 'POST',
        body: {'userId': _userId, 'roleOnProject': _role},
      );
      return null;
    } catch (error) {
      return errorMessage(error);
    }
  }

  @override
  Widget build(BuildContext context) {
    final memberIds = widget.project.members.map((member) => member.userId).toSet();
    final available = _users.where((user) => !memberIds.contains(user.id)).toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        LabeledField(
          label: 'کاربر',
          child: DropdownButtonFormField<String>(
            value: _userId,
            items: [
              const DropdownMenuItem(value: '', child: Text('— انتخاب کاربر —')),
              for (final user in available)
                DropdownMenuItem(
                  value: user.id,
                  child: Text('${user.fullName} (${roleLabel(user.role)})'),
                ),
            ],
            onChanged: (value) => setState(() => _userId = value ?? ''),
          ),
        ),
        const SizedBox(height: 12),
        LabeledField(
          label: 'نقش در پروژه',
          child: DropdownButtonFormField<String>(
            value: _role,
            items: [
              for (final entry in projectRoleLabels.entries)
                DropdownMenuItem(value: entry.key, child: Text(entry.value)),
            ],
            onChanged: (value) => setState(() => _role = value ?? 'MEMBER'),
          ),
        ),
      ],
    );
  }
}
