@Tags(['integration'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:sadr_mobile/core/api_client.dart';
import 'package:sadr_mobile/core/models.dart';

/// Read-only smoke test against a running Sadr API.
///
/// Run with: flutter test test/api_smoke_test.dart \
///   --dart-define=API_BASE_URL=http://localhost:4000
void main() {
  const baseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: 'http://localhost:4000');
  final api = ApiClient(baseUrl: baseUrl);

  setUpAll(() async {
    final data = await api.apiMap(
      '/api/auth/login',
      method: 'POST',
      auth: false,
      body: {'identifier': 'admin', 'password': 'Admin@123456'},
    );
    api.tokens = Tokens.fromJson(Map<String, dynamic>.from(data['tokens'] as Map));
  });

  tearDownAll(() => api.close());

  test('loads the dashboard', () async {
    final data = DashboardData.fromJson(await api.apiMap('/api/dashboard'));
    expect(data.taskTotal, greaterThanOrEqualTo(0));
    expect(data.weekly, hasLength(7));
  });

  test('loads the Jalali month', () async {
    final data = MonthData.fromJson(await api.apiMap('/api/calendar/month/1405/9'));
    expect(data.year, 1405);
    expect(data.month, 9);
    expect(data.days, hasLength(30));
    expect(data.days.first.jalaliDate, '1405-09-01');
  });

  test('parses project, report, task and user lists', () async {
    final projects = await api.apiList('/api/projects', Project.fromJson, query: {'pageSize': 5});
    final reports = await api.apiList('/api/reports', Report.fromJson, query: {'pageSize': 5});
    final tasks = await api.apiList('/api/tasks', Task.fromJson, query: {'pageSize': 5});
    final users = await api.apiList('/api/users', User.fromJson, query: {'pageSize': 5});

    expect(projects.total, greaterThan(0));
    expect(projects.items.first.name, isNotEmpty);
    expect(reports.items, isA<List<Report>>());
    expect(tasks.items, isA<List<Task>>());
    expect(users.items, isA<List<User>>());
  });

  test('rejects a wrong password with the API message', () async {
    expect(
      () => api.apiMap(
        '/api/auth/login',
        method: 'POST',
        auth: false,
        body: {'identifier': 'admin', 'password': 'wrong-password'},
      ),
      throwsA(isA<ApiException>()),
    );
  });
}
