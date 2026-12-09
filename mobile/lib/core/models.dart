/// API models mirroring the shapes returned by the Sadr server.
library;

String _str(dynamic value, [String fallback = '']) => value is String ? value : fallback;

String? _strOrNull(dynamic value) => value is String ? value : null;

int _int(dynamic value, [int fallback = 0]) {
  if (value is num) return value.toInt();
  if (value is String) return int.tryParse(value) ?? fallback;
  return fallback;
}

int? _intOrNull(dynamic value) {
  if (value is num) return value.toInt();
  return null;
}

double? _doubleOrNull(dynamic value) {
  if (value is num) return value.toDouble();
  return null;
}

bool _bool(dynamic value, [bool fallback = false]) => value is bool ? value : fallback;

List<dynamic> _list(dynamic value) => value is List ? value : const [];

Map<String, dynamic> _map(dynamic value) =>
    value is Map ? Map<String, dynamic>.from(value) : <String, dynamic>{};

class Tokens {
  const Tokens({
    required this.accessToken,
    required this.refreshToken,
    this.tokenType = 'Bearer',
    this.expiresIn = '',
    this.refreshExpiresAt = '',
  });

  final String accessToken;
  final String refreshToken;
  final String tokenType;
  final String expiresIn;
  final String refreshExpiresAt;

  factory Tokens.fromJson(Map<String, dynamic> json) => Tokens(
        accessToken: _str(json['accessToken']),
        refreshToken: _str(json['refreshToken']),
        tokenType: _str(json['tokenType'], 'Bearer'),
        expiresIn: _str(json['expiresIn']),
        refreshExpiresAt: _str(json['refreshExpiresAt']),
      );

  Map<String, dynamic> toJson() => {
        'accessToken': accessToken,
        'refreshToken': refreshToken,
        'tokenType': tokenType,
        'expiresIn': expiresIn,
        'refreshExpiresAt': refreshExpiresAt,
      };
}

class User {
  const User({
    required this.id,
    required this.email,
    required this.username,
    required this.fullName,
    required this.role,
    required this.isActive,
    this.phone,
    this.nationalId,
    this.employeeCode,
    this.jobTitle,
    this.department,
    this.hireDate,
    this.birthDate,
    this.address,
    this.avatarUrl,
    this.reportCount = 0,
    this.createdAt,
    this.updatedAt,
  });

  final String id;
  final String email;
  final String username;
  final String fullName;
  final String role;
  final bool isActive;
  final String? phone;
  final String? nationalId;
  final String? employeeCode;
  final String? jobTitle;
  final String? department;
  final String? hireDate;
  final String? birthDate;
  final String? address;
  final String? avatarUrl;
  final int reportCount;
  final String? createdAt;
  final String? updatedAt;

  bool get isAdmin => role == 'ADMIN';
  bool get isManager => role == 'MANAGER';
  bool get isClient => role == 'CLIENT';

  factory User.fromJson(Map<String, dynamic> json) {
    final count = _map(json['_count']);
    return User(
      id: _str(json['id']),
      email: _str(json['email']),
      username: _str(json['username']),
      fullName: _str(json['fullName']),
      role: _str(json['role'], 'CLIENT'),
      isActive: _bool(json['isActive'], true),
      phone: _strOrNull(json['phone']),
      nationalId: _strOrNull(json['nationalId']),
      employeeCode: _strOrNull(json['employeeCode']),
      jobTitle: _strOrNull(json['jobTitle']),
      department: _strOrNull(json['department']),
      hireDate: _strOrNull(json['hireDate']),
      birthDate: _strOrNull(json['birthDate']),
      address: _strOrNull(json['address']),
      avatarUrl: _strOrNull(json['avatarUrl']),
      reportCount: _int(count['reports']),
      createdAt: _strOrNull(json['createdAt']),
      updatedAt: _strOrNull(json['updatedAt']),
    );
  }
}

class UserSummary {
  const UserSummary({
    required this.id,
    required this.fullName,
    this.email,
    this.avatarUrl,
    this.role,
    this.jobTitle,
    this.department,
  });

  final String id;
  final String fullName;
  final String? email;
  final String? avatarUrl;
  final String? role;
  final String? jobTitle;
  final String? department;

  factory UserSummary.fromJson(Map<String, dynamic> json) => UserSummary(
        id: _str(json['id']),
        fullName: _str(json['fullName']),
        email: _strOrNull(json['email']),
        avatarUrl: _strOrNull(json['avatarUrl']),
        role: _strOrNull(json['role']),
        jobTitle: _strOrNull(json['jobTitle']),
        department: _strOrNull(json['department']),
      );
}

class ProjectMember {
  const ProjectMember({
    required this.id,
    required this.userId,
    required this.roleOnProject,
    required this.user,
  });

  final String id;
  final String userId;
  final String roleOnProject;
  final UserSummary user;

  factory ProjectMember.fromJson(Map<String, dynamic> json) => ProjectMember(
        id: _str(json['id']),
        userId: _str(json['userId']),
        roleOnProject: _str(json['roleOnProject'], 'MEMBER'),
        user: UserSummary.fromJson(_map(json['user'])),
      );
}

class ProjectRef {
  const ProjectRef({required this.id, required this.name, required this.code});

  final String id;
  final String name;
  final String code;

  factory ProjectRef.fromJson(Map<String, dynamic> json) => ProjectRef(
        id: _str(json['id']),
        name: _str(json['name']),
        code: _str(json['code']),
      );
}

class Project {
  const Project({
    required this.id,
    required this.code,
    required this.name,
    required this.description,
    required this.status,
    required this.priority,
    required this.startDate,
    required this.endDate,
    required this.budget,
    required this.location,
    required this.progress,
    required this.clientId,
    required this.client,
    required this.createdByName,
    required this.members,
    required this.taskCount,
    required this.memberCount,
    required this.reportCount,
    this.tasks = const [],
    this.createdAt = '',
    this.updatedAt = '',
  });

  final String id;
  final String code;
  final String name;
  final String? description;
  final String status;
  final String priority;
  final String? startDate;
  final String? endDate;
  final double? budget;
  final String? location;
  final int progress;
  final String? clientId;
  final UserSummary? client;
  final String createdByName;
  final List<ProjectMember> members;
  final int taskCount;
  final int memberCount;
  final int reportCount;
  final List<Task> tasks;
  final String createdAt;
  final String updatedAt;

  factory Project.fromJson(Map<String, dynamic> json) {
    final count = _map(json['_count']);
    final createdBy = _map(json['createdBy']);
    return Project(
      id: _str(json['id']),
      code: _str(json['code']),
      name: _str(json['name']),
      description: _strOrNull(json['description']),
      status: _str(json['status'], 'ACTIVE'),
      priority: _str(json['priority'], 'MEDIUM'),
      startDate: _strOrNull(json['startDate']),
      endDate: _strOrNull(json['endDate']),
      budget: _doubleOrNull(json['budget']),
      location: _strOrNull(json['location']),
      progress: _int(json['progress']),
      clientId: _strOrNull(json['clientId']),
      client: json['client'] == null ? null : UserSummary.fromJson(_map(json['client'])),
      createdByName: _str(createdBy['fullName']),
      members: _list(json['members'])
          .whereType<Map>()
          .map((item) => ProjectMember.fromJson(Map<String, dynamic>.from(item)))
          .toList(),
      taskCount: _int(count['tasks']),
      memberCount: _int(count['members']),
      reportCount: _int(count['reports']),
      tasks: _list(json['tasks'])
          .whereType<Map>()
          .map((item) => Task.fromJson(Map<String, dynamic>.from(item)))
          .toList(),
      createdAt: _str(json['createdAt']),
      updatedAt: _str(json['updatedAt']),
    );
  }
}

class TaskStep {
  const TaskStep({
    required this.id,
    required this.taskId,
    required this.title,
    required this.description,
    required this.isDone,
    required this.sortOrder,
    required this.dueDate,
    required this.completedAt,
  });

  final String id;
  final String taskId;
  final String title;
  final String? description;
  final bool isDone;
  final int sortOrder;
  final String? dueDate;
  final String? completedAt;

  factory TaskStep.fromJson(Map<String, dynamic> json) => TaskStep(
        id: _str(json['id']),
        taskId: _str(json['taskId']),
        title: _str(json['title']),
        description: _strOrNull(json['description']),
        isDone: _bool(json['isDone']),
        sortOrder: _int(json['sortOrder']),
        dueDate: _strOrNull(json['dueDate']),
        completedAt: _strOrNull(json['completedAt']),
      );
}

class Task {
  const Task({
    required this.id,
    required this.projectId,
    required this.parentId,
    required this.title,
    required this.description,
    required this.status,
    required this.priority,
    required this.assigneeId,
    required this.startDate,
    required this.dueDate,
    required this.progress,
    required this.createdById,
    required this.assignee,
    required this.createdByName,
    required this.steps,
    required this.reportCount,
    required this.subtaskCount,
    this.project,
    this.createdAt = '',
    this.updatedAt = '',
  });

  final String id;
  final String projectId;
  final String? parentId;
  final String title;
  final String? description;
  final String status;
  final String priority;
  final String? assigneeId;
  final String? startDate;
  final String? dueDate;
  final int progress;
  final String createdById;
  final UserSummary? assignee;
  final String createdByName;
  final List<TaskStep> steps;
  final int reportCount;
  final int subtaskCount;
  final ProjectRef? project;
  final String createdAt;
  final String updatedAt;

  int get doneSteps => steps.where((step) => step.isDone).length;

  factory Task.fromJson(Map<String, dynamic> json) {
    final count = _map(json['_count']);
    final createdBy = _map(json['createdBy']);
    return Task(
      id: _str(json['id']),
      projectId: _str(json['projectId']),
      parentId: _strOrNull(json['parentId']),
      title: _str(json['title']),
      description: _strOrNull(json['description']),
      status: _str(json['status'], 'TODO'),
      priority: _str(json['priority'], 'MEDIUM'),
      assigneeId: _strOrNull(json['assigneeId']),
      startDate: _strOrNull(json['startDate']),
      dueDate: _strOrNull(json['dueDate']),
      progress: _int(json['progress']),
      createdById: _str(json['createdById']),
      assignee: json['assignee'] == null ? null : UserSummary.fromJson(_map(json['assignee'])),
      createdByName: _str(createdBy['fullName']),
      steps: _list(json['steps'])
          .whereType<Map>()
          .map((item) => TaskStep.fromJson(Map<String, dynamic>.from(item)))
          .toList(),
      reportCount: _int(count['reports']),
      subtaskCount: _int(count['subtasks']),
      project: json['project'] == null ? null : ProjectRef.fromJson(_map(json['project'])),
      createdAt: _str(json['createdAt']),
      updatedAt: _str(json['updatedAt']),
    );
  }
}

class ReportAttachment {
  const ReportAttachment({
    required this.id,
    required this.reportId,
    required this.fileName,
    required this.originalName,
    required this.mimeType,
    required this.size,
    required this.kind,
    required this.url,
    required this.createdAt,
  });

  final String id;
  final String reportId;
  final String fileName;
  final String originalName;
  final String mimeType;
  final int size;
  final String kind;
  final String url;
  final String createdAt;

  bool get isImage => kind == 'IMAGE';
  bool get isVideo => kind == 'VIDEO';
  bool get isPdf => mimeType == 'application/pdf';

  factory ReportAttachment.fromJson(Map<String, dynamic> json) => ReportAttachment(
        id: _str(json['id']),
        reportId: _str(json['reportId']),
        fileName: _str(json['fileName']),
        originalName: _str(json['originalName']),
        mimeType: _str(json['mimeType']),
        size: _int(json['size']),
        kind: _str(json['kind'], 'DOCUMENT'),
        url: _str(json['url']),
        createdAt: _str(json['createdAt']),
      );
}

class Report {
  const Report({
    required this.id,
    required this.authorId,
    required this.reportDate,
    required this.title,
    required this.content,
    required this.hoursWorked,
    required this.progress,
    required this.visibility,
    required this.projectId,
    required this.taskId,
    required this.createdAt,
    required this.updatedAt,
    required this.reportDateJalali,
    required this.author,
    required this.project,
    required this.task,
    required this.attachments,
  });

  final String id;
  final String authorId;
  final String reportDate;
  final String title;
  final String content;
  final double? hoursWorked;
  final int? progress;
  final String visibility;
  final String? projectId;
  final String? taskId;
  final String createdAt;
  final String updatedAt;
  final String reportDateJalali;
  final UserSummary author;
  final ProjectRef? project;
  final TaskRef? task;
  final List<ReportAttachment> attachments;

  factory Report.fromJson(Map<String, dynamic> json) => Report(
        id: _str(json['id']),
        authorId: _str(json['authorId']),
        reportDate: _str(json['reportDate']),
        title: _str(json['title']),
        content: _str(json['content']),
        hoursWorked: _doubleOrNull(json['hoursWorked']),
        progress: _intOrNull(json['progress']),
        visibility: _str(json['visibility'], 'PRIVATE'),
        projectId: _strOrNull(json['projectId']),
        taskId: _strOrNull(json['taskId']),
        createdAt: _str(json['createdAt']),
        updatedAt: _str(json['updatedAt']),
        reportDateJalali: _str(json['reportDateJalali']),
        author: UserSummary.fromJson(_map(json['author'])),
        project: json['project'] == null ? null : ProjectRef.fromJson(_map(json['project'])),
        task: json['task'] == null ? null : TaskRef.fromJson(_map(json['task'])),
        attachments: _list(json['attachments'])
            .whereType<Map>()
            .map((item) => ReportAttachment.fromJson(Map<String, dynamic>.from(item)))
            .toList(),
      );
}

class TaskRef {
  const TaskRef({required this.id, required this.title});

  final String id;
  final String title;

  factory TaskRef.fromJson(Map<String, dynamic> json) => TaskRef(
        id: _str(json['id']),
        title: _str(json['title']),
      );
}

class HolidayItem {
  const HolidayItem({
    required this.id,
    required this.title,
    required this.additionalDescription,
    required this.isHoliday,
    required this.isReligious,
  });

  final String id;
  final String title;
  final String? additionalDescription;
  final bool isHoliday;
  final bool isReligious;

  factory HolidayItem.fromJson(Map<String, dynamic> json) => HolidayItem(
        id: _str(json['id']),
        title: _str(json['title']),
        additionalDescription: _strOrNull(json['additionalDescription']),
        isHoliday: _bool(json['isHoliday']),
        isReligious: _bool(json['isReligious']),
      );
}

class Milestone {
  const Milestone({
    required this.type,
    required this.title,
    required this.projectId,
    required this.projectName,
    required this.refId,
    required this.status,
  });

  final String type;
  final String title;
  final String projectId;
  final String projectName;
  final String refId;
  final String status;

  factory Milestone.fromJson(Map<String, dynamic> json) => Milestone(
        type: _str(json['type']),
        title: _str(json['title']),
        projectId: _str(json['projectId']),
        projectName: _str(json['projectName']),
        refId: _str(json['refId']),
        status: _str(json['status']),
      );
}

class CalendarEvent {
  const CalendarEvent({
    required this.id,
    required this.title,
    required this.description,
    required this.startDate,
    required this.endDate,
    required this.allDay,
    required this.color,
    required this.visibility,
    required this.ownerId,
    required this.projectId,
    required this.startDateJalali,
    required this.endDateJalali,
    required this.owner,
    required this.project,
  });

  final String id;
  final String title;
  final String? description;
  final String startDate;
  final String? endDate;
  final bool allDay;
  final String? color;
  final String visibility;
  final String ownerId;
  final String? projectId;
  final String startDateJalali;
  final String? endDateJalali;
  final UserSummary owner;
  final ProjectRef? project;

  factory CalendarEvent.fromJson(Map<String, dynamic> json) => CalendarEvent(
        id: _str(json['id']),
        title: _str(json['title']),
        description: _strOrNull(json['description']),
        startDate: _str(json['startDate']),
        endDate: _strOrNull(json['endDate']),
        allDay: _bool(json['allDay'], true),
        color: _strOrNull(json['color']),
        visibility: _str(json['visibility'], 'ORGANIZATION'),
        ownerId: _str(json['ownerId']),
        projectId: _strOrNull(json['projectId']),
        startDateJalali: _str(json['startDateJalali']),
        endDateJalali: _strOrNull(json['endDateJalali']),
        owner: UserSummary.fromJson(_map(json['owner'])),
        project: json['project'] == null ? null : ProjectRef.fromJson(_map(json['project'])),
      );
}

class MonthDay {
  const MonthDay({
    required this.jalaliDate,
    required this.gregorianDate,
    required this.day,
    required this.weekday,
    required this.isFriday,
    required this.isHoliday,
    required this.holidays,
    required this.events,
    required this.milestones,
  });

  final String jalaliDate;
  final String gregorianDate;
  final int day;
  final int weekday;
  final bool isFriday;
  final bool isHoliday;
  final List<HolidayItem> holidays;
  final List<CalendarEvent> events;
  final List<Milestone> milestones;

  factory MonthDay.fromJson(Map<String, dynamic> json) => MonthDay(
        jalaliDate: _str(json['jalaliDate']),
        gregorianDate: _str(json['gregorianDate']),
        day: _int(json['day']),
        weekday: _int(json['weekday']),
        isFriday: _bool(json['isFriday']),
        isHoliday: _bool(json['isHoliday']),
        holidays: _list(json['holidays'])
            .whereType<Map>()
            .map((item) => HolidayItem.fromJson(Map<String, dynamic>.from(item)))
            .toList(),
        events: _list(json['events'])
            .whereType<Map>()
            .map((item) => CalendarEvent.fromJson(Map<String, dynamic>.from(item)))
            .toList(),
        milestones: _list(json['milestones'])
            .whereType<Map>()
            .map((item) => Milestone.fromJson(Map<String, dynamic>.from(item)))
            .toList(),
      );
}

class TodayInfo {
  const TodayInfo({required this.jalali, required this.year, required this.month, required this.day});

  final String jalali;
  final int year;
  final int month;
  final int day;

  factory TodayInfo.fromJson(Map<String, dynamic> json) => TodayInfo(
        jalali: _str(json['jalali']),
        year: _int(json['year']),
        month: _int(json['month']),
        day: _int(json['day']),
      );
}

class MonthData {
  const MonthData({
    required this.year,
    required this.month,
    required this.monthName,
    required this.daysInMonth,
    required this.firstWeekday,
    required this.today,
    required this.source,
    required this.fetchedDays,
    required this.days,
    required this.holidays,
    required this.events,
  });

  final int year;
  final int month;
  final String monthName;
  final int daysInMonth;
  final int firstWeekday;
  final TodayInfo? today;
  final String source;
  final int fetchedDays;
  final List<MonthDay> days;
  final List<HolidayItem> holidays;
  final List<CalendarEvent> events;

  factory MonthData.fromJson(Map<String, dynamic> json) => MonthData(
        year: _int(json['year']),
        month: _int(json['month']),
        monthName: _str(json['monthName']),
        daysInMonth: _int(json['daysInMonth'], 30),
        firstWeekday: _int(json['firstWeekday']),
        today: json['today'] == null ? null : TodayInfo.fromJson(_map(json['today'])),
        source: _str(json['source']),
        fetchedDays: _int(json['fetchedDays']),
        days: _list(json['days'])
            .whereType<Map>()
            .map((item) => MonthDay.fromJson(Map<String, dynamic>.from(item)))
            .toList(),
        holidays: _list(json['holidays'])
            .whereType<Map>()
            .map((item) => HolidayItem.fromJson(Map<String, dynamic>.from(item)))
            .toList(),
        events: _list(json['events'])
            .whereType<Map>()
            .map((item) => CalendarEvent.fromJson(Map<String, dynamic>.from(item)))
            .toList(),
      );
}

class MyTask {
  const MyTask({
    required this.id,
    required this.title,
    required this.status,
    required this.dueDate,
    required this.dueDateJalali,
    required this.progress,
    required this.projectId,
    required this.projectName,
  });

  final String id;
  final String title;
  final String status;
  final String? dueDate;
  final String? dueDateJalali;
  final int progress;
  final String projectId;
  final String projectName;

  factory MyTask.fromJson(Map<String, dynamic> json) {
    final project = _map(json['project']);
    return MyTask(
      id: _str(json['id']),
      title: _str(json['title']),
      status: _str(json['status']),
      dueDate: _strOrNull(json['dueDate']),
      dueDateJalali: _strOrNull(json['dueDateJalali']),
      progress: _int(json['progress']),
      projectId: _str(project['id']),
      projectName: _str(project['name']),
    );
  }
}

class RecentReport {
  const RecentReport({
    required this.id,
    required this.reportDate,
    required this.title,
    required this.visibility,
    required this.authorName,
    required this.authorAvatar,
    required this.projectCode,
    required this.attachmentCount,
  });

  final String id;
  final String reportDate;
  final String title;
  final String visibility;
  final String authorName;
  final String? authorAvatar;
  final String? projectCode;
  final int attachmentCount;

  factory RecentReport.fromJson(Map<String, dynamic> json) {
    final author = _map(json['author']);
    final project = _map(json['project']);
    final count = _map(json['_count']);
    return RecentReport(
      id: _str(json['id']),
      reportDate: _str(json['reportDate']),
      title: _str(json['title']),
      visibility: _str(json['visibility']),
      authorName: _str(author['fullName']),
      authorAvatar: _strOrNull(author['avatarUrl']),
      projectCode: _strOrNull(project['code']),
      attachmentCount: _int(count['attachments']),
    );
  }
}

class ProjectDeadline {
  const ProjectDeadline({
    required this.id,
    required this.name,
    required this.code,
    required this.endDate,
    required this.progress,
  });

  final String id;
  final String name;
  final String code;
  final String? endDate;
  final int progress;

  factory ProjectDeadline.fromJson(Map<String, dynamic> json) => ProjectDeadline(
        id: _str(json['id']),
        name: _str(json['name']),
        code: _str(json['code']),
        endDate: _strOrNull(json['endDate']),
        progress: _int(json['progress']),
      );
}

class TaskDeadline {
  const TaskDeadline({
    required this.id,
    required this.title,
    required this.dueDate,
    required this.status,
    required this.projectName,
  });

  final String id;
  final String title;
  final String? dueDate;
  final String status;
  final String projectName;

  factory TaskDeadline.fromJson(Map<String, dynamic> json) {
    final project = _map(json['project']);
    return TaskDeadline(
      id: _str(json['id']),
      title: _str(json['title']),
      dueDate: _strOrNull(json['dueDate']),
      status: _str(json['status']),
      projectName: _str(project['name']),
    );
  }
}

class WeeklyPoint {
  const WeeklyPoint({
    required this.date,
    required this.jalaliDate,
    required this.reports,
    required this.hours,
  });

  final String date;
  final String jalaliDate;
  final int reports;
  final double hours;

  factory WeeklyPoint.fromJson(Map<String, dynamic> json) => WeeklyPoint(
        date: _str(json['date']),
        jalaliDate: _str(json['jalaliDate']),
        reports: _int(json['reports']),
        hours: _doubleOrNull(json['hours']) ?? 0,
      );
}

class DashboardData {
  const DashboardData({
    required this.today,
    required this.projectTotal,
    required this.projectsByStatus,
    required this.taskTotal,
    required this.taskOpen,
    required this.taskOverdue,
    required this.visibleReports,
    required this.mineToday,
    required this.myHoursThisMonth,
    required this.people,
    required this.myTasks,
    required this.recentReports,
    required this.projectDeadlines,
    required this.taskDeadlines,
    required this.eventCount,
    required this.weekly,
  });

  final TodayInfo? today;
  final int projectTotal;
  final Map<String, int> projectsByStatus;
  final int taskTotal;
  final int taskOpen;
  final int taskOverdue;
  final int visibleReports;
  final int mineToday;
  final double myHoursThisMonth;
  final Map<String, int>? people;
  final List<MyTask> myTasks;
  final List<RecentReport> recentReports;
  final List<ProjectDeadline> projectDeadlines;
  final List<TaskDeadline> taskDeadlines;
  final int eventCount;
  final List<WeeklyPoint> weekly;

  factory DashboardData.fromJson(Map<String, dynamic> json) {
    final projects = _map(json['projects']);
    final tasks = _map(json['tasks']);
    final reports = _map(json['reports']);
    final upcoming = _map(json['upcoming']);
    final peopleJson = json['people'];
    final byStatus = _map(projects['byStatus']);

    return DashboardData(
      today: json['today'] == null ? null : TodayInfo.fromJson(_map(json['today'])),
      projectTotal: _int(projects['total']),
      projectsByStatus: {
        for (final entry in byStatus.entries) entry.key: _int(entry.value),
      },
      taskTotal: _int(tasks['total']),
      taskOpen: _int(tasks['open']),
      taskOverdue: _int(tasks['overdue']),
      visibleReports: _int(reports['visible']),
      mineToday: _int(reports['mineToday']),
      myHoursThisMonth: _doubleOrNull(reports['myHoursThisMonth']) ?? 0,
      people: peopleJson is Map
          ? {
              for (final entry in peopleJson.entries)
                entry.key.toString(): _int(entry.value),
            }
          : null,
      myTasks: _list(json['myTasks'])
          .whereType<Map>()
          .map((item) => MyTask.fromJson(Map<String, dynamic>.from(item)))
          .toList(),
      recentReports: _list(json['recentReports'])
          .whereType<Map>()
          .map((item) => RecentReport.fromJson(Map<String, dynamic>.from(item)))
          .toList(),
      projectDeadlines: _list(upcoming['projectDeadlines'])
          .whereType<Map>()
          .map((item) => ProjectDeadline.fromJson(Map<String, dynamic>.from(item)))
          .toList(),
      taskDeadlines: _list(upcoming['taskDeadlines'])
          .whereType<Map>()
          .map((item) => TaskDeadline.fromJson(Map<String, dynamic>.from(item)))
          .toList(),
      eventCount: _int(upcoming['eventCount']),
      weekly: _list(json['weekly'])
          .whereType<Map>()
          .map((item) => WeeklyPoint.fromJson(Map<String, dynamic>.from(item)))
          .toList(),
    );
  }
}

class Paged<T> {
  const Paged({required this.items, required this.total});

  final List<T> items;
  final int total;
}
