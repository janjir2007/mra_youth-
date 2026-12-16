import 'package:material_ui/material_ui.dart';

import 'api.dart';
import 'config.dart';
import 'screens/shell.dart';
import 'state.dart';
import 'theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final url = resolveApiUrl();
  if (url == null) {
    // Release build-ийг API_URL-гүй хийсэн: хаяг зохиохгүй, тодорхой алдаа харуулна
    FlutterError.reportError(
      FlutterErrorDetails(exception: StateError('API_URL is not set. Build with --dart-define=API_URL=https://...'), library: 'road_youth config'),
    );
    runApp(const ConfigErrorApp());
    return;
  }
  final app = AppState(ApiClient(baseUrl: url));
  // Зөвхөн хадгалсан token-г уншаад шууд асна; /me ард нь ачаалагдана
  await app.start();
  runApp(RoadYouthApp(state: app));
}

class RoadYouthApp extends StatelessWidget {
  final AppState state;
  const RoadYouthApp({super.key, required this.state});

  @override
  Widget build(BuildContext context) {
    return AppScope(
      notifier: state,
      child: MaterialApp(
        title: 'ROAD YOUTH',
        debugShowCheckedModeBanner: false,
        theme: buildTheme(),
        locale: const Locale('mn'),
        supportedLocales: const [Locale('mn'), Locale('en')],
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        scaffoldMessengerKey: state.messengerKey,
        home: const Shell(),
      ),
    );
  }
}

/// API_URL-гүй release build
class ConfigErrorApp extends StatelessWidget {
  const ConfigErrorApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      theme: buildTheme(),
      home: const Scaffold(
        body: SafeArea(
          child: Padding(
            padding: EdgeInsets.all(24),
            child: Center(
              child: Text(
                'Тохиргооны алдаа: энэ хувилбарыг API_URL-гүйгээр build хийсэн байна.\n\n'
                'This build has no API_URL. Rebuild with --dart-define=API_URL=https://…',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 14, height: 1.6),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
