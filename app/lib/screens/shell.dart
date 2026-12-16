import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../state.dart';
import '../theme.dart';
import 'home_screen.dart';
import 'lists_screen.dart';
import 'profile_screen.dart';

/// 5 таб, таб бүр өөрийн Navigator-тэй (дэлгэрэнгүй хуудас доод цэсийг нуухгүй).
/// Android-ийн буцах товч: эхлээд табын хуудсыг хаана, дараа нь Нүүр таб руу, тэгээд аппаас гарна.
class Shell extends StatefulWidget {
  const Shell({super.key});

  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> {
  late final AppLifecycleListener _lifecycle;
  final _visited = <int>{AppState.homeTab};

  static const _tabs = [
    (Icons.home_outlined, 'Нүүр'),
    (Icons.receipt_long_outlined, 'Сургалт'),
    (Icons.calendar_month_outlined, 'Арга хэмжээ'),
    (Icons.settings_outlined, 'Практик'),
    (Icons.person_outline_rounded, 'Миний'),
  ];

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(onResume: () => AppScope.read(context).onResumed());
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    super.dispose();
  }

  Widget _root(int index) => switch (index) {
    AppState.homeTab => const HomeScreen(),
    AppState.trainingTab => const TrainingScreen(),
    AppState.eventsTab => const EventsScreen(),
    AppState.workshopsTab => const WorkshopsScreen(),
    _ => const ProfileScreen(),
  };

  void _onBack(AppState app) {
    final nav = app.navigatorKeys[app.tab].currentState;
    if (nav != null && nav.canPop()) {
      nav.maybePop();
    } else if (app.tab != AppState.homeTab) {
      app.goTab(AppState.homeTab);
    } else {
      SystemNavigator.pop();
    }
  }

  void _select(AppState app, int index) {
    if (index == app.tab) {
      // Идэвхтэй табыг дахин дарвал эхний хуудас руу нь буцна
      app.navigatorKeys[index].currentState?.popUntil((r) => r.isFirst);
    } else {
      app.goTab(index);
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    _visited.add(app.tab);
    final keyboardOpen = MediaQuery.viewInsetsOf(context).bottom > 0;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: overlayStyle,
      child: PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) _onBack(app);
        },
        child: Scaffold(
          backgroundColor: C.body,
          body: SafeArea(
            bottom: false,
            child: Stack(
              children: [
                for (var i = 0; i < _tabs.length; i++)
                  if (_visited.contains(i))
                    Offstage(
                      offstage: app.tab != i,
                      child: TickerMode(
                        enabled: app.tab == i,
                        child: TabActive(
                          active: app.tab == i,
                          child: HeroControllerScope.none(
                            child: Navigator(
                              key: app.navigatorKeys[i],
                              onGenerateRoute: (settings) => MaterialPageRoute(settings: settings, builder: (_) => _root(i)),
                            ),
                          ),
                        ),
                      ),
                    ),
              ],
            ),
          ),
          bottomNavigationBar: keyboardOpen ? null : _BottomNav(tabs: _tabs, current: app.tab, onTap: (i) => _select(app, i)),
        ),
      ),
    );
  }
}

/// .bottom: доод цэс
class _BottomNav extends StatelessWidget {
  final List<(IconData, String)> tabs;
  final int current;
  final ValueChanged<int> onTap;
  const _BottomNav({required this.tabs, required this.current, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final narrow = MediaQuery.sizeOf(context).width <= 360;
    // Том системийн текстэд шошго 2 мөр болж болно, хэт томрохгүй
    return MediaQuery.withClampedTextScaling(
      maxScaleFactor: 1.3,
      child: Container(
        decoration: const BoxDecoration(
          color: Color(0xFAFFFFFF),
          border: Border(top: BorderSide(color: Color(0xFFE7EBEE))),
        ),
        padding: EdgeInsets.fromLTRB(5, 9, 5, 9 + MediaQuery.paddingOf(context).bottom),
        child: Semantics(
          container: true,
          label: 'Үндсэн цэс',
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (var i = 0; i < tabs.length; i++)
                Expanded(
                  child: Semantics(
                    selected: i == current,
                    button: true,
                    label: tabs[i].$2,
                    excludeSemantics: true,
                    child: InkResponse(
                      onTap: () => onTap(i),
                      radius: 36,
                      child: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 3),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            AnimatedContainer(
                              duration: const Duration(milliseconds: 180),
                              width: narrow ? 45 : 48,
                              height: narrow ? 43 : 44,
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(15),
                                gradient: i == current
                                    ? const LinearGradient(
                                        begin: Alignment.topCenter,
                                        end: Alignment.bottomCenter,
                                        colors: [Color(0xFFFFE9AF), Color(0xFFFFDC8A)],
                                      )
                                    : null,
                                boxShadow: i == current ? const [BoxShadow(color: Color(0x47FFC84B), blurRadius: 18, offset: Offset(0, 6))] : null,
                              ),
                              child: Icon(
                                tabs[i].$1,
                                size: narrow ? 25 : 27,
                                color: i == current ? const Color(0xFF192A33) : const Color(0xFF81919B),
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              tabs[i].$2,
                              textAlign: TextAlign.center,
                              maxLines: 2,
                              style: TextStyle(
                                fontSize: narrow ? 10 : 11,
                                height: 1.15,
                                letterSpacing: narrow ? -.35 : -.25,
                                fontWeight: FontWeight.w800,
                                color: i == current ? const Color(0xFF8B6400) : const Color(0xFF81919B),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Тухайн табын Navigator дээр шинэ хуудас нээнэ
Future<T?> openPage<T>(BuildContext context, Widget page) => Navigator.of(context).push<T>(MaterialPageRoute(builder: (_) => page));
