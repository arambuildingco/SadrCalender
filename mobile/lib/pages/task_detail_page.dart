import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../core/api_client.dart';
import '../core/format.dart';
import '../core/jalali.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/ui.dart';

class TaskDetailPage extends StatefulWidget {
  const TaskDetailPage({super.key, required this.taskId});

  final String taskId;

  @override
  State<TaskDetailPage> createState() => _TaskDetailPageState();
}

class _TaskDetailPageState extends State<TaskDetailPage> {
  Task? _task;
  bool _loading = true;
  String _error = '';

  String _status = 'TODO';
  int _progress = 0;
  final _description = TextEditingController();
  final _newStep = TextEditingController();
  bool _saving = false;
  String _saveError = '';
  String _stepError = '';
  String _loadedKey = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _description.dispose();
    _newStep.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = '';
    });
    try {
      final map = await AppScope.client(context).apiMap('/api/tasks/${widget.taskId}');
      final task = Task.fromJson(map);
      if (!mounted) return;
      setState(() {
        _task = task;
        final key = '${task.id}:${task.updatedAt}';
        if (key != _loadedKey) {
          _loadedKey = key;
          _status = task.status;
          _progress = task.progress;
          _description.text = task.description ?? '';
        }
      });
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _save() async {
    final task = _task;
    if (task == null) return;
    setState(() {
      _saving = true;
      _saveError = '';
    });
    try {
      await AppScope.client(context).api(
        '/api/tasks/${task.id}',
        method: 'PATCH',
        body: {
          'status': _status,
          'progress': _progress,
          'description': _description.text.trim(),
        },
      );
      await _load();
      if (mounted) showNotice(context, 'تغییرات تسک ذخیره شد.');
    } catch (error) {
      if (mounted) setState(() => _saveError = errorMessage(error));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _toggleStep(TaskStep step, bool isDone) async {
    final task = _task;
    if (task == null) return;
    setState(() {
      _stepError = '';
      _task = _withStep(task, step.id, isDone);
    });
    try {
      await AppScope.client(context).api(
        '/api/tasks/${task.id}/steps/${step.id}',
        method: 'PATCH',
        body: {'isDone': isDone},
      );
      await _load();
    } catch (error) {
      if (!mounted) return;
      setState(() => _stepError = errorMessage(error));
      await _load();
    }
  }

  Task _withStep(Task task, String stepId, bool isDone) {
    return Task(
      id: task.id,
      projectId: task.projectId,
      parentId: task.parentId,
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      assigneeId: task.assigneeId,
      startDate: task.startDate,
      dueDate: task.dueDate,
      progress: task.progress,
      createdById: task.createdById,
      assignee: task.assignee,
      createdByName: task.createdByName,
      steps: [
        for (final step in task.steps)
          if (step.id == stepId)
            TaskStep(
              id: step.id,
              taskId: step.taskId,
              title: step.title,
              description: step.description,
              isDone: isDone,
              sortOrder: step.sortOrder,
              dueDate: step.dueDate,
              completedAt: step.completedAt,
            )
          else
            step,
      ],
      reportCount: task.reportCount,
      subtaskCount: task.subtaskCount,
      project: task.project,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    );
  }

  Future<void> _addStep() async {
    final task = _task;
    if (task == null || _newStep.text.trim().isEmpty) return;
    setState(() => _stepError = '');
    try {
      await AppScope.client(context).api(
        '/api/tasks/${task.id}/steps',
        method: 'POST',
        body: {'title': _newStep.text.trim(), 'sortOrder': task.steps.length},
      );
      _newStep.clear();
      await _load();
    } catch (error) {
      if (mounted) setState(() => _stepError = errorMessage(error));
    }
  }

  Future<void> _deleteStep(TaskStep step) async {
    final task = _task;
    if (task == null) return;
    final confirmed = await confirmDialog(context, 'این مرحله حذف شود؟', confirmLabel: 'حذف مرحله');
    if (!confirmed || !mounted) return;
    try {
      await AppScope.client(context).api(
        '/api/tasks/${task.id}/steps/${step.id}',
        method: 'DELETE',
      );
      await _load();
    } catch (error) {
      if (mounted) setState(() => _stepError = errorMessage(error));
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = AppScope.session(context).user;
    final task = _task;

    return DetailScaffold(
      title: 'جزئیات تسک',
      child: _loading && task == null
          ? const LoadingView()
          : task == null
              ? Column(
                  children: [
                    ErrorNote(message: _error.isEmpty ? 'تسک یافت نشد' : _error),
                    const SizedBox(height: 12),
                    GhostButton(label: 'تلاش دوباره', onPressed: _load),
                  ],
                )
              : Builder(
                  builder: (context) {
                    final canManage = user != null && user.role != 'CLIENT';
                    final canEdit = canManage || task.assigneeId == user?.id;

                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        PageHeader(
                          title: task.title,
                          description: task.project == null
                              ? 'تسک مستقل'
                              : '${task.project!.name} · ${task.project!.code}',
                          titleSuffix: Wrap(
                            spacing: 6,
                            children: [
                              AppBadge(
                                label: taskStatusLabels[task.status] ?? task.status,
                                tone: taskStatusTone(task.status),
                              ),
                              AppBadge(
                                label: priorityLabels[task.priority] ?? task.priority,
                                tone: priorityTone(task.priority),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 8),
                        Row(
                          children: [
                            Expanded(child: AppProgress(value: task.progress, height: 8)),
                            const SizedBox(width: 10),
                            Text(
                              '${toFa(task.progress)}٪',
                              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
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
                                      title: 'شرح تسک',
                                      trailing: task.createdByName.isEmpty
                                          ? null
                                          : Text(
                                              'ایجاد: ${task.createdByName}',
                                              style: const TextStyle(
                                                  fontSize: 10.5, color: AppColors.textMuted),
                                            ),
                                    ),
                                    const Divider(height: 1),
                                    Padding(
                                      padding: const EdgeInsets.all(16),
                                      child: canEdit
                                          ? TextField(
                                              controller: _description,
                                              maxLines: 4,
                                              decoration: const InputDecoration(
                                                hintText: 'شرح کار مورد نظر…',
                                              ),
                                            )
                                          : Text(
                                              task.description?.trim().isNotEmpty == true
                                                  ? task.description!
                                                  : 'شرحی ثبت نشده است.',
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
                              const SizedBox(height: 14),
                              AppCard(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.stretch,
                                  children: [
                                    CardHeader(
                                      title: 'مراحل انجام',
                                      trailing: Text(
                                        '${toFa(task.doneSteps)} از ${toFa(task.steps.length)} انجام شده',
                                        style: const TextStyle(
                                            fontSize: 10.5, color: AppColors.textMuted),
                                      ),
                                    ),
                                    const Divider(height: 1),
                                    if (task.steps.isEmpty)
                                      const EmptyState(title: 'مرحله‌ای ثبت نشده است')
                                    else
                                      for (final step in task.steps)
                                        Padding(
                                          padding: const EdgeInsets.symmetric(
                                              horizontal: 10, vertical: 4),
                                          child: Row(
                                            children: [
                                              Checkbox(
                                                value: step.isDone,
                                                onChanged: canEdit
                                                    ? (value) => _toggleStep(step, value ?? false)
                                                    : null,
                                                visualDensity: VisualDensity.compact,
                                                activeColor: AppColors.brand,
                                              ),
                                              Expanded(
                                                child: Column(
                                                  crossAxisAlignment: CrossAxisAlignment.start,
                                                  children: [
                                                    Text(
                                                      step.title,
                                                      style: TextStyle(
                                                        fontSize: 12,
                                                        color: step.isDone
                                                            ? AppColors.textMuted
                                                            : AppColors.text,
                                                        decoration: step.isDone
                                                            ? TextDecoration.lineThrough
                                                            : null,
                                                      ),
                                                    ),
                                                    if (step.dueDate != null)
                                                      Text(
                                                        'سررسید ${formatJalali(step.dueDate)}',
                                                        style: const TextStyle(
                                                            fontSize: 10,
                                                            color: AppColors.textMuted),
                                                      ),
                                                  ],
                                                ),
                                              ),
                                              if (canManage)
                                                TextButton(
                                                  onPressed: () => _deleteStep(step),
                                                  style: TextButton.styleFrom(
                                                    foregroundColor: AppColors.red,
                                                    padding: const EdgeInsets.symmetric(
                                                        horizontal: 8, vertical: 6),
                                                    minimumSize: Size.zero,
                                                  ),
                                                  child: const Text('حذف',
                                                      style: TextStyle(fontSize: 11)),
                                                ),
                                            ],
                                          ),
                                        ),
                                    if (canManage) ...[
                                      const Divider(height: 1),
                                      Padding(
                                        padding: const EdgeInsets.all(12),
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.stretch,
                                          children: [
                                            Row(
                                              children: [
                                                Expanded(
                                                  child: TextField(
                                                    controller: _newStep,
                                                    onSubmitted: (_) => _addStep(),
                                                    decoration: const InputDecoration(
                                                      hintText: 'عنوان مرحله جدید…',
                                                    ),
                                                  ),
                                                ),
                                                const SizedBox(width: 8),
                                                SoftButton(
                                                  label: 'افزودن',
                                                  icon: Icons.add,
                                                  onPressed: _addStep,
                                                ),
                                              ],
                                            ),
                                            if (_stepError.isNotEmpty)
                                              Padding(
                                                padding: const EdgeInsets.only(top: 8),
                                                child: ErrorNote(message: _stepError),
                                              ),
                                          ],
                                        ),
                                      ),
                                    ],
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
                                    const CardHeader(title: 'اطلاعات تسک'),
                                    const Divider(height: 1),
                                    Padding(
                                      padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
                                      child: Column(
                                        children: [
                                          KeyValue(
                                            label: 'مسئول',
                                            value: task.assignee == null
                                                ? const Text('—',
                                                    style: TextStyle(fontSize: 12.5))
                                                : Row(
                                                    children: [
                                                      AppAvatar(
                                                        name: task.assignee!.fullName,
                                                        url: task.assignee!.avatarUrl,
                                                        size: 22,
                                                      ),
                                                      const SizedBox(width: 6),
                                                      Text(
                                                        task.assignee!.fullName,
                                                        style: const TextStyle(fontSize: 12.5),
                                                      ),
                                                    ],
                                                  ),
                                          ),
                                          KeyValueText(
                                              label: 'شروع', value: formatJalali(task.startDate)),
                                          KeyValueText(
                                              label: 'سررسید', value: formatJalali(task.dueDate)),
                                          KeyValueText(
                                              label: 'گزارش‌ها',
                                              value: '${toFa(task.reportCount)} گزارش'),
                                          KeyValueText(
                                              label: 'زیرتسک‌ها',
                                              value: '${toFa(task.subtaskCount)} مورد'),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 14),
                              if (!canEdit)
                                const AppCard(
                                  child: Padding(
                                    padding: EdgeInsets.all(16),
                                    child: Text(
                                      'برای تغییر وضعیت این تسک باید مدیر پروژه یا مسئول آن باشید.',
                                      style: TextStyle(
                                          fontSize: 12, color: AppColors.textMuted, height: 1.8),
                                    ),
                                  ),
                                )
                              else
                                AppCard(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.stretch,
                                    children: [
                                      const CardHeader(title: 'به‌روزرسانی پیشرفت'),
                                      const Divider(height: 1),
                                      Padding(
                                        padding: const EdgeInsets.all(16),
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.stretch,
                                          children: [
                                            if (_saveError.isNotEmpty) ...[
                                              ErrorNote(message: _saveError),
                                              const SizedBox(height: 10),
                                            ],
                                            const Text('وضعیت',
                                                style: TextStyle(
                                                    fontSize: 12.5,
                                                    fontWeight: FontWeight.w600,
                                                    color: AppColors.textSoft)),
                                            const SizedBox(height: 6),
                                            DropdownButtonFormField<String>(
                                              value: _status,
                                              items: [
                                                for (final entry in taskStatusLabels.entries)
                                                  DropdownMenuItem(
                                                      value: entry.key, child: Text(entry.value)),
                                              ],
                                              onChanged: (value) =>
                                                  setState(() => _status = value ?? 'TODO'),
                                            ),
                                            const SizedBox(height: 14),
                                            Text(
                                              'درصد پیشرفت: ${toFa(_progress)}٪',
                                              style: const TextStyle(
                                                  fontSize: 12.5,
                                                  fontWeight: FontWeight.w600,
                                                  color: AppColors.textSoft),
                                            ),
                                            Slider(
                                              value: _progress.toDouble(),
                                              min: 0,
                                              max: 100,
                                              divisions: 20,
                                              activeColor: AppColors.brand,
                                              label: toFa(_progress),
                                              onChanged: (value) =>
                                                  setState(() => _progress = value.round()),
                                            ),
                                            const SizedBox(height: 6),
                                            PrimaryButton(
                                              label: 'ذخیره تغییرات',
                                              busy: _saving,
                                              onPressed: _save,
                                            ),
                                            const SizedBox(height: 8),
                                            const Text(
                                              'فقط مدیر پروژه یا مسئول تسک می‌تواند تغییر دهد.',
                                              style: TextStyle(
                                                  fontSize: 10.5, color: AppColors.textMuted),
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
                  },
                ),
    );
  }
}
