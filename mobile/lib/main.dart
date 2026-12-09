import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

import 'app_scope.dart';
import 'core/api_client.dart';
import 'core/session.dart';
import 'core/theme.dart';
import 'pages/login_page.dart';
import 'widgets/app_shell.dart';
import 'widgets/ui.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final api = ApiClient();
  final session = Session(api);
  await session.restore();
  runApp(SadrApp(api: api, session: session));
}

class SadrApp extends StatelessWidget {
  const SadrApp({super.key, required this.api, required this.session});

  final ApiClient api;
  final Session session;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'سامانه گزارش پروژه',
      debugShowCheckedModeBanner: false,
      theme: buildAppTheme(),
      locale: const Locale('fa'),
      supportedLocales: const [Locale('fa'), Locale('en')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      builder: (context, child) => Directionality(
        textDirection: TextDirection.rtl,
        child: child ?? const SizedBox.shrink(),
      ),
      home: AppScope(
        api: api,
        session: session,
        child: const _AuthGate(),
      ),
    );
  }
}

class _AuthGate extends StatelessWidget {
  const _AuthGate();

  @override
  Widget build(BuildContext context) {
    final session = AppScope.session(context);
    if (session.loading) {
      return const Scaffold(
        body: LoadingView(label: 'در حال بررسی نشست…'),
      );
    }
    if (!session.isSignedIn) return const LoginPage();
    return const HomeShell();
  }
}
