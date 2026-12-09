import 'package:flutter/widgets.dart';

import 'core/api_client.dart';
import 'core/session.dart';

/// Makes the API client and the signed-in session available to every widget.
class AppScope extends InheritedNotifier<Session> {
  const AppScope({
    super.key,
    required this.api,
    required Session session,
    required super.child,
  }) : super(notifier: session);

  final ApiClient api;

  static AppScope of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<AppScope>();
    assert(scope != null, 'AppScope is missing above this widget');
    return scope!;
  }

  static Session session(BuildContext context) => of(context).notifier!;

  /// The client never changes, so this lookup does not register a dependency.
  /// That keeps it safe to call from `initState`.
  static ApiClient client(BuildContext context) {
    final scope = context.getInheritedWidgetOfExactType<AppScope>();
    assert(scope != null, 'AppScope is missing above this widget');
    return scope!.api;
  }

  /// Reads the session without registering a dependency, which is safe in
  /// `initState`. Use [session] where rebuilds on sign-in/out are needed.
  static Session peekSession(BuildContext context) {
    final scope = context.getInheritedWidgetOfExactType<AppScope>();
    assert(scope != null, 'AppScope is missing above this widget');
    return scope!.notifier!;
  }
}
