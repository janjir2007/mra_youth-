import 'dart:async';

import 'package:material_ui/material_ui.dart';

import 'api.dart';
import 'labels.dart';
import 'models.dart';

/// Аппын нийтлэг төлөв: нэвтэрсэн гишүүн, идэвхтэй таб, хуудсуудыг дахин ачаалах дохио.
class AppState extends ChangeNotifier {
  final ApiClient api;

  AppState(this.api) {
    api.onUnauthorized = _onUnauthorized;
  }

  /// Нэвтэрсэн гишүүн. Token байгаа ч /me ачаалагдаагүй үед null байж болно.
  Member? member;
  ApiException? meError;
  bool meLoading = false;

  /// Дөнгөж бүртгүүлсэн: "Тавтай морил" мэдээг нэг удаа харуулна
  bool welcome = false;

  /// Нэвтрэх, гарах бүрт нэмэгдэнэ: бүх нээлттэй хуудас дахин ачаална.
  final session = ValueNotifier<int>(0);

  /// Апп урд талд гарах бүрт нэмэгдэнэ: харагдаж буй хуудас дахин ачаална.
  final resumed = ValueNotifier<int>(0);

  final messengerKey = GlobalKey<ScaffoldMessengerState>();
  final navigatorKeys = List.generate(5, (_) => GlobalKey<NavigatorState>());

  static const homeTab = 0, trainingTab = 1, eventsTab = 2, workshopsTab = 3, profileTab = 4;
  int tab = homeTab;

  bool get loggedIn => api.hasToken;

  int _meSeq = 0;
  Future<void>? _meLoad;

  /// Апп асахад: зөвхөн хадгалсан token-г уншина (хурдан, сүлжээгүй). /me-г ард нь ачаална,
  /// тиймээс удаан холболттой ч апп шууд нээгдэж, профайл өөрийн ачаалж байна / алдааны төлөвийг харуулна.
  Future<void> start() async {
    await api.loadToken();
    if (loggedIn) _meLoad = refreshMe();
  }

  /// [start] + /me дуустал хүлээнэ (тестэд)
  Future<void> init() async {
    await start();
    await _meLoad;
  }

  /// /me-г дахин ачаална. Хүлээх зуур token солигдсон (гарсан, өөр гишүүн нэвтэрсэн, PIN солигдсон)
  /// эсвэл шинэ ачаалал эхэлсэн бол хариу, алдааг үл тооно.
  Future<void> refreshMe() async {
    if (!loggedIn) return;
    final sent = api.token;
    final seq = ++_meSeq;
    bool current() => seq == _meSeq && api.token == sent;
    meLoading = true;
    meError = null;
    notifyListeners();
    try {
      final me = Member.fromJson(await api.get('/me'));
      if (!current()) return;
      member = me;
      meError = null;
    } on ApiException catch (e) {
      if (!current()) return;
      // 401 бол _onUnauthorized аль хэдийн гаргасан
      meError = loggedIn ? e : null;
    } finally {
      if (seq == _meSeq) {
        meLoading = false;
        notifyListeners();
      }
    }
  }

  Future<void> _startSession(dynamic data) async {
    final token = data is Map ? data['token'] : null;
    if (token is! String || token.isEmpty) throw const ApiException('Серверийн хариу буруу байна.');
    await api.setToken(token);
    _meSeq++; // хуучин token-ий /me хариуг үл тооно
    member = Member.fromJson(data['member']);
    meError = null;
    meLoading = false;
    session.value++;
    notifyListeners();
  }

  Future<void> login(String phone, String pin) async {
    await _startSession(await api.post('/auth/login', {'phone': phone, 'pin': pin}));
  }

  Future<void> signup(Map<String, String> fields) async {
    await _startSession(await api.post('/auth/signup', fields));
  }

  Future<void> logout({String? message}) async {
    await api.setToken(null);
    _clear();
    if (message != null) showMessage(message);
  }

  void _clear() {
    _meSeq++;
    meLoading = false;
    member = null;
    welcome = false;
    meError = null;
    session.value++;
    notifyListeners();
  }

  void _onUnauthorized() {
    _clear();
    showMessage(
      sessionExpiredMessage,
      action: SnackBarAction(label: 'Нэвтрэх', onPressed: () => goTab(profileTab, toRoot: true)),
    );
  }

  Future<void> updateProfile(Map<String, String> fields) async {
    member = Member.fromJson(await api.put('/me', fields));
    notifyListeners();
  }

  /// Шинэ token буцаана: хадгалаад энэ төхөөрөмж нэвтэрсэн хэвээр үлдэнэ.
  /// Хүлээх зуур хуучин token-оор явсан өөр хүсэлт (жишээ нь /me) 401 авсан ч гаргахгүй.
  Future<String> changePin(String currentPin, String newPin) async {
    final data = await api.rotatingToken(() => api.put('/me/pin', {'currentPin': currentPin, 'newPin': newPin}));
    final token = data is Map ? data['token'] : null;
    if (token is String && token.isNotEmpty) {
      await api.setToken(token);
      // Хуучин token-оор эхэлсэн /me хаягдсан тул шинээр ачаална
      unawaited(refreshMe());
    }
    return data is Map && data['message'] is String ? data['message'] as String : 'PIN солигдлоо.';
  }

  Future<String> deleteAccount(String pin) async {
    final data = await api.delete('/me', {'pin': pin});
    await api.setToken(null);
    _clear();
    return data is Map && data['message'] is String ? data['message'] as String : 'Бүртгэл устгагдлаа.';
  }

  /// Апп дахин урд талд гарав: гишүүний төлөв (жишээ нь батлагдсан эсэх) болон нээлттэй хуудсыг шинэчилнэ.
  void onResumed() {
    if (loggedIn) unawaited(refreshMe());
    resumed.value++;
  }

  void goTab(int index, {bool toRoot = false}) {
    if (toRoot) navigatorKeys[index].currentState?.popUntil((r) => r.isFirst);
    if (tab != index) {
      tab = index;
      notifyListeners();
    }
  }

  void showMessage(String text, {SnackBarAction? action}) {
    final messenger = messengerKey.currentState;
    if (messenger == null) return;
    messenger
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text), action: action, duration: const Duration(seconds: 4)));
  }

  @override
  void dispose() {
    session.dispose();
    resumed.dispose();
    super.dispose();
  }
}

class AppScope extends InheritedNotifier<AppState> {
  const AppScope({super.key, required AppState super.notifier, required super.child});

  /// Өөрчлөлтийг сонсоно (дахин зурна)
  static AppState of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<AppScope>()!.notifier!;

  /// Сонсохгүйгээр уншина (товчны үйлдэл, initState)
  static AppState read(BuildContext context) => context.getInheritedWidgetOfExactType<AppScope>()!.notifier!;
}

/// Таб идэвхтэй эсэх: нуугдсан табын хуудас апп сэргэхэд дахин ачаалахгүй.
class TabActive extends InheritedWidget {
  final bool active;
  const TabActive({super.key, required this.active, required super.child});

  static bool of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<TabActive>()?.active ?? true;

  @override
  bool updateShouldNotify(TabActive oldWidget) => active != oldWidget.active;
}
