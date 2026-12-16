// End-to-end: the real app UI against the real backend on port 4202 (database mra_youth_app_e2e).
// Run with `node test_e2e/run.cjs`: it starts that backend with a fresh database and a random
// admin password (environment only), then runs these tests. Admin steps use /api/admin, as the
// admin panel does.
import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';
import 'package:road_youth/api.dart';
import 'package:road_youth/main.dart';
import 'package:road_youth/screens/activity_screen.dart';
import 'package:road_youth/screens/info_screens.dart';
import 'package:road_youth/screens/shell.dart';
import 'package:road_youth/state.dart';
import 'package:road_youth/widgets/activity_widgets.dart';

final api = Platform.environment['E2E_API'] ?? 'http://localhost:4202';
final adminPassword = Platform.environment['E2E_ADMIN_PASSWORD'] ?? '';

final _rand = Random();
String newPhone() => '6${List.generate(7, (_) => _rand.nextInt(10)).join()}';

String ubDate(int days) {
  final d = DateTime.now().toUtc().add(Duration(hours: 8, days: days));
  return '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
}

/// Direct API calls (outside the app) for setup and checks
class Backend {
  final client = http.Client();
  String? _admin;

  Future<(int, dynamic)> call(String method, String path, {String? token, Object? body}) async {
    final req = http.Request(method, Uri.parse('$api$path'));
    if (token != null) req.headers['Authorization'] = 'Bearer $token';
    if (body != null) {
      req.headers['Content-Type'] = 'application/json';
      req.body = jsonEncode(body);
    }
    final res = await http.Response.fromStream(await client.send(req));
    final text = utf8.decode(res.bodyBytes);
    return (res.statusCode, text.isEmpty ? null : jsonDecode(text));
  }

  Future<dynamic> ok(String method, String path, {String? token, Object? body}) async {
    final (status, data) = await call(method, path, token: token, body: body);
    if (status >= 300) throw StateError('$method $path → $status $data');
    return data;
  }

  Future<String> admin() async =>
      _admin ??= (await ok('POST', '/api/admin/login', body: {'username': 'e2e-admin', 'password': adminPassword}))['token'] as String;

  Future<dynamic> adminCall(String method, String path, [Object? body]) async => ok(method, path, token: await admin(), body: body);

  /// Signs a member up through the API: (token, member, phone)
  Future<(String, Map<String, dynamic>, String)> member(String name, {bool approve = true, String? tier}) async {
    final phone = newPhone();
    final res = await ok(
      'POST',
      '/api/app/auth/signup',
      body: {'name': name, 'phone': phone, 'role': 'Замын инженер', 'city': 'Дархан', 'pin': '123456'},
    );
    final id = res['member']['id'];
    if (approve) await adminCall('POST', '/api/admin/members/$id/approve');
    if (tier != null) await adminCall('PUT', '/api/admin/members/$id/tier', {'tier': tier});
    return (res['token'] as String, Map<String, dynamic>.from(res['member'] as Map), phone);
  }

  Future<Map<String, dynamic>> activity(Map<String, dynamic> fields) async => Map<String, dynamic>.from(
    await adminCall('POST', '/api/admin/activities', {
      'kind': 'workshop',
      'date': ubDate(9),
      'time': '18:00',
      'capacity': 10,
      'place': 'МЗЗХ',
      ...fields,
    }) as Map,
  );

  Future<List<dynamic>> registrations(int activityId) async =>
      (await adminCall('GET', '/api/admin/registrations?activityId=$activityId&limit=100'))['items'] as List<dynamic>;
}

final backend = Backend();

// ---- UI helpers: real network, so no pumpAndSettle (spinners never settle) ----

/// `.first` on an empty finder throws: count that as "not there yet"
bool _found(Finder finder) {
  try {
    return finder.evaluate().isNotEmpty;
  } on StateError {
    return false;
  }
}

Future<void> waitFor(WidgetTester tester, Finder finder, {Duration timeout = const Duration(seconds: 20)}) async {
  final end = DateTime.now().add(timeout);
  while (DateTime.now().isBefore(end)) {
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
    await tester.pump(const Duration(milliseconds: 50));
    if (_found(finder)) {
      await tester.pump(const Duration(milliseconds: 400));
      return;
    }
  }
  throw TestFailure('Timed out waiting for $finder');
}

Future<void> waitGone(WidgetTester tester, Finder finder) async {
  for (var i = 0; i < 300 && finder.evaluate().isNotEmpty; i++) {
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
    await tester.pump(const Duration(milliseconds: 50));
  }
  expect(finder, findsNothing);
}

/// Waits until the network work started by a tap is done
Future<void> idle(WidgetTester tester, [int rounds = 12]) async {
  for (var i = 0; i < rounds; i++) {
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 60)));
    await tester.pump(const Duration(milliseconds: 60));
  }
  await tester.pump(const Duration(milliseconds: 400));
}

/// Real network work inside a widget test
Future<T> net<T>(WidgetTester tester, Future<T> Function() work) async => (await tester.runAsync(work)) as T;

Finder onScreen(Finder f) => find.descendant(of: find.byWidgetPredicate((w) => w is Offstage && !w.offstage), matching: f);

Future<void> tap(WidgetTester tester, Finder f) async {
  await waitFor(tester, f);
  await tester.ensureVisible(f.first);
  await tester.pump(const Duration(milliseconds: 300));
  await tester.tap(f.first);
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 400));
}

Finder button(String label) => onScreen(find.widgetWithText(FilledButton, label));
Finder text(String t) => onScreen(find.text(t));
Finder has(String t) => onScreen(find.textContaining(t, findRichText: true));

Finder input(String label) => find.descendant(
  of: onScreen(find.byWidgetPredicate((w) => w is Semantics && w.properties.label == label && w.child is TextField)),
  matching: find.byType(TextField),
);

Future<void> type(WidgetTester tester, String label, String value) async {
  final f = input(label).first;
  await waitFor(tester, f);
  await tester.ensureVisible(f);
  await tester.enterText(f, value);
  await tester.pump();
}

Future<void> tab(WidgetTester tester, String label) async {
  await tester.tap(find.bySemanticsLabel(label).last);
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 400));
}

Future<AppState> startApp(WidgetTester tester, {String? token}) async {
  // ignore: invalid_use_of_visible_for_testing_member
  FlutterSecureStorage.setMockInitialValues({ApiClient.tokenKey: ?token});
  tester.view.physicalSize = const Size(412, 2400) * 2;
  tester.view.devicePixelRatio = 2;
  addTearDown(tester.view.reset);
  final state = AppState(ApiClient(baseUrl: api));
  await tester.runAsync(state.init);
  await tester.pumpWidget(RoadYouthApp(state: state));
  await idle(tester);
  return state;
}

Future<void> openOn(WidgetTester tester, AppState app, Widget page) async {
  unawaited(openPage<void>(app.navigatorKeys[app.tab].currentContext!, page));
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 400));
}

Future<String?> savedToken() => const FlutterSecureStorage().read(key: ApiClient.tokenKey);

/// A widget test against the real backend. Afterwards the app is removed and fake time moves past
/// the HTTP keep-alive idle timeout, so no connection timer is left pending.
void e2e(String name, Future<void> Function(WidgetTester tester) body) {
  testWidgets(name, (tester) async {
    await body(tester);
    await tester.pumpWidget(const SizedBox());
    // Let requests still in flight (e.g. reloads after a logout) finish, then expire their idle timers
    for (var i = 0; i < 2; i++) {
      await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 500)));
      await tester.pump(const Duration(seconds: 20));
    }
  }, timeout: const Timeout(Duration(minutes: 3)));
}

void main() {
  setUpAll(() async {
    // flutter_test fakes HTTP; these tests talk to the real backend
    HttpOverrides.global = null;
    final uri = Uri.parse(api);
    if (uri.port != 4202 || uri.host != 'localhost') throw StateError('E2E tests only run against localhost:4202 (mra_youth_app_e2e)');
    if (adminPassword.isEmpty) throw StateError('Run through `node test_e2e/run.cjs` (it sets E2E_ADMIN_PASSWORD)');
    await backend.admin();
  });

  e2e('guest browses everything public, and every list page is loaded', (tester) async {
    final app = await startApp(tester);
    await waitFor(tester, has('MOBILE LEGENDS'));
    expect(text('МЗЗХ-ийн түүх'), findsOneWidget);
    // 4 prototype workshops + 22 more: more than one API page of 20
    await tab(tester, 'Практик');
    await waitFor(tester, text('Хуудас практик 01').first);
    final last = onScreen(find.byWidgetPredicate((w) => w is WorkCard && w.activity.title == 'Хуудас практик 22'));
    await tester.scrollUntilVisible(last, 600, scrollable: onScreen(find.byType(Scrollable)).first);
    expect(last, findsOneWidget);
    await tab(tester, 'Арга хэмжээ');
    await tap(tester, text('Өнгөрсөн'));
    await waitFor(tester, has('эрдэм шинжилгээний хурал'));
    await tab(tester, 'Нүүр');
    await openOn(tester, app, const HistoryScreen());
    await waitFor(tester, has('Эхлэл'));
    await openOn(tester, app, const DiscountScreen());
    await waitFor(tester, text('ROUTE Coffee'));
    expect(text('Картаа үзүүлэх'), findsNothing);
    await openOn(tester, app, const MembersScreen());
    await waitFor(tester, has('зөвхөн батлагдсан гишүүд'));
  });

  e2e('signup in the app, pending, then approved when the app comes back', (tester) async {
    final phone = newPhone();
    final app = await startApp(tester);
    await tab(tester, 'Миний');
    await tap(tester, text('Бүртгүүлэх'));
    await type(tester, 'Овог, нэр', 'Э2Э Сараа');
    await type(tester, 'Утасны дугаар', phone);
    await tap(tester, button('Үргэлжлүүлэх'));
    await type(tester, 'Мэргэжил / чиглэл', 'Оюутан');
    await type(tester, 'Хот / аймаг', 'Дархан');
    await tap(tester, button('Үргэлжлүүлэх'));
    await type(tester, '6 оронтой PIN', '135790');
    await type(tester, 'PIN код давтах', '135790');
    await tap(tester, find.byType(Checkbox));
    await tap(tester, button('Бүртгэл үүсгэх'));
    await waitFor(tester, has('Тавтай морил'));
    await tap(tester, button('Миний профайл руу орох'));
    await waitFor(tester, text('Админ батална'));
    expect(app.member!.status, 'pending');

    // Pending: cannot register
    final a = await net(tester, () => backend.activity({'title': 'E2E хүлээгдэж ${_rand.nextInt(99999)}'}));
    await openOn(tester, app, ActivityScreen(id: a['id'] as int));
    await waitFor(tester, has('батлагдсаны дараа бүртгүүлэх'));
    expect(tester.widget<FilledButton>(button('Оролцох хүсэлт илгээх')).onPressed, isNull);

    await net(tester, () => backend.adminCall('POST', '/api/admin/members/${app.member!.id}/approve'));
    app.onResumed();
    await waitFor(tester, onScreen(find.widgetWithText(FilledButton, 'Оролцох хүсэлт илгээх')).hitTestable());
    await waitGone(tester, has('батлагдсаны дараа бүртгүүлэх'));
    expect(app.member!.status, 'approved');
    expect(app.member!.memberNo, isNotNull);
  });

  e2e('login errors show the API message, then the 429 limit', (tester) async {
    final (_, _, phone) = await net(tester, () => backend.member('Э2Э Нэвтрэх'));
    await startApp(tester);
    await tab(tester, 'Миний');
    await type(tester, 'Утасны дугаар', phone);
    await type(tester, '6 оронтой PIN', '000000');
    await tap(tester, button('Нэвтрэх').last);
    await waitFor(tester, text('Утас эсвэл PIN буруу байна.'));
    // 9 more failures for this phone from this IP fill the 10 per 15 minutes
    for (var i = 0; i < 9; i++) {
      await net(tester, () => backend.call('POST', '/api/app/auth/login', body: {'phone': phone, 'pin': '000000'}));
    }
    await tap(tester, button('Нэвтрэх').last);
    await waitFor(tester, has('хэт олон'));
    // The right PIN is refused too while the limit holds
    await type(tester, '6 оронтой PIN', '123456');
    await tap(tester, button('Нэвтрэх').last);
    await idle(tester);
    expect(has('хэт олон'), findsOneWidget);
    expect(await net(tester, savedToken), isNull);
  });

  e2e('individual registration: register, approved by admin, cancel', (tester) async {
    final (token, _, _) = await net(tester, () => backend.member('Э2Э Ганц'));
    final a = await net(tester, () => backend.activity({'title': 'E2E ганц ${_rand.nextInt(99999)}', 'capacity': 5}));
    final app = await startApp(tester, token: token);
    await openOn(tester, app, ActivityScreen(id: a['id'] as int));
    await waitFor(tester, has('5 суудал · 5 сул'));
    await tap(tester, button('Оролцох хүсэлт илгээх'));
    await waitFor(tester, has('Хүлээгдэж байна'));
    expect(has('4 сул'), findsOneWidget);
    final regs = (await net(tester, () => backend.registrations(a['id'] as int)));
    expect(regs, hasLength(1));
    await net(tester, () => backend.adminCall('POST', '/api/admin/registrations/${regs.single['id']}/approve'));
    app.onResumed();
    await waitFor(tester, has('Баталгаажсан'));

    await tap(tester, button('Бүртгэл цуцлах'));
    await waitFor(tester, text('Бүртгэл цуцлах уу?'));
    await tap(tester, find.text('Цуцлах'));
    await waitFor(tester, button('Оролцох хүсэлт илгээх'));
    expect(await net(tester, () => backend.registrations(a['id'] as int)), isEmpty);
  });

  e2e('team registration: the captain is the member, exactly teamSize players', (tester) async {
    final (token, member, _) = await net(tester, () => backend.member('Э2Э Ахлагч'));
    final a = await net(
      tester,
      () => backend.activity({'kind': 'event', 'title': 'E2E баг ${_rand.nextInt(99999)}', 'capacity': 9, 'teamSize': 3, 'category': 'E-sport'}),
    );
    final app = await startApp(tester, token: token);
    await openOn(tester, app, ActivityScreen(id: a['id'] as int));
    await tap(tester, button('Багаа бүртгүүлэх'));
    await waitFor(tester, text('3-р тоглогч'));
    final fields = onScreen(find.descendant(of: find.byType(TeamFormScreen), matching: find.byType(TextField)));
    expect(tester.widget<TextField>(fields.at(1)).controller!.text, member['name']);
    await tester.enterText(fields.at(0), 'Замчид');
    await tester.enterText(fields.at(2), '9001');
    await tester.enterText(fields.at(3), 'Тоглогч 2');
    await tester.enterText(fields.at(5), 'Тоглогч 3');
    await tester.pump();
    await tap(tester, button('Хүсэлт илгээх'));
    await waitFor(tester, has('Баг: Замчид'));
    expect(has('9 суудал · 6 сул'), findsOneWidget);
    final reg = (await net(tester, () => backend.registrations(a['id'] as int))).single as Map;
    expect(reg['teamName'], 'Замчид');
    expect(reg['players'], [
      {'name': member['name'], 'gameId': '9001'},
      {'name': 'Тоглогч 2', 'gameId': ''},
      {'name': 'Тоглогч 3', 'gameId': ''},
    ]);
  });

  e2e('full and closed activities, and the API refusal when seats run out meanwhile', (tester) async {
    final (token, _, _) = await net(tester, () => backend.member('Э2Э Дүүрсэн'));
    final (other, _, _) = await net(tester, () => backend.member('Э2Э Өөр'));
    final full = await net(tester, () => backend.activity({'title': 'E2E дүүрсэн ${_rand.nextInt(99999)}', 'capacity': 1}));
    await net(tester, () => backend.ok('POST', '/api/app/registrations', token: other, body: {'activityId': full['id']}));
    final closed = await net(
      tester,
      () => backend.activity({'title': 'E2E хаагдсан ${_rand.nextInt(99999)}', 'deadline': ubDate(-1), 'date': ubDate(3)}),
    );
    final race = await net(tester, () => backend.activity({'title': 'E2E өрсөлдөөн ${_rand.nextInt(99999)}', 'capacity': 1}));

    final app = await startApp(tester, token: token);
    await openOn(tester, app, ActivityScreen(id: full['id'] as int));
    await waitFor(tester, button('Суудал дүүрсэн'));
    expect(tester.widget<FilledButton>(button('Суудал дүүрсэн')).onPressed, isNull);
    await openOn(tester, app, ActivityScreen(id: closed['id'] as int));
    await waitFor(tester, button('Бүртгэл хаагдсан'));
    expect(tester.widget<FilledButton>(button('Бүртгэл хаагдсан')).onPressed, isNull);

    await openOn(tester, app, ActivityScreen(id: race['id'] as int));
    await waitFor(tester, button('Оролцох хүсэлт илгээх'));
    await net(tester, () => backend.ok('POST', '/api/app/registrations', token: other, body: {'activityId': race['id']}));
    await tap(tester, button('Оролцох хүсэлт илгээх'));
    await waitFor(tester, text('Суудал хүрэлцэхгүй байна.'));
    await waitFor(tester, button('Суудал дүүрсэн'));
  });

  e2e('reapplying after a rejection, with the admin note', (tester) async {
    final (token, _, _) = await net(tester, () => backend.member('Э2Э Дахин'));
    final a = await net(tester, () => backend.activity({'title': 'E2E дахин ${_rand.nextInt(99999)}'}));
    final reg = await net(tester, () => backend.ok('POST', '/api/app/registrations', token: token, body: {'activityId': a['id']}));
    await net(tester, () => backend.adminCall('POST', '/api/admin/registrations/${reg['id']}/reject', {'adminNote': 'Мэдээлэл дутуу.'}));
    final app = await startApp(tester, token: token);
    await openOn(tester, app, ActivityScreen(id: a['id'] as int));
    await waitFor(tester, text('Админы тайлбар: Мэдээлэл дутуу.'));
    await tap(tester, button('Дахин хүсэлт илгээх'));
    await waitFor(tester, has('Хүлээгдэж байна'));
    expect(has('Мэдээлэл дутуу'), findsNothing);
    final regs = (await net(tester, () => backend.registrations(a['id'] as int)));
    expect(regs.map((r) => r['status']).toSet(), {'rejected', 'pending'});
  });

  e2e('an expired token (admin reset the PIN) logs out with a message', (tester) async {
    final (token, member, _) = await net(tester, () => backend.member('Э2Э Хугацаа'));
    final app = await startApp(tester, token: token);
    await tab(tester, 'Миний');
    await waitFor(tester, text('ROAD YOUTH BASIC'));
    await net(tester, () => backend.adminCall('POST', '/api/admin/members/${member['id']}/reset-pin', {'pin': '999999'}));
    app.onResumed();
    await waitFor(tester, text('Нэвтрэлтийн хугацаа дууссан. Дахин нэвтэрнэ үү.'));
    await waitFor(tester, has('Сайн байна уу'));
    expect(app.loggedIn, isFalse);
    expect(await net(tester, savedToken), isNull);
  });

  e2e('PIN change keeps this device logged in with the new token', (tester) async {
    final (token, _, phone) = await net(tester, () => backend.member('Э2Э PIN'));
    await startApp(tester, token: token);
    await tab(tester, 'Миний');
    await tap(tester, text('PIN солих'));
    await type(tester, 'Одоогийн PIN', '111111');
    await type(tester, 'Шинэ PIN', '654321');
    await type(tester, 'Шинэ PIN давтах', '654321');
    await tap(tester, button('PIN солих'));
    await waitFor(tester, text('Одоогийн PIN буруу байна.'));
    await type(tester, 'Одоогийн PIN', '123456');
    await tap(tester, button('PIN солих'));
    await waitFor(tester, has('PIN солигдлоо.'));
    final saved = await net(tester, savedToken);
    expect(saved, isNot(token));
    expect((await net(tester, () => backend.call('GET', '/api/app/me', token: saved))).$1, 200);
    expect((await net(tester, () => backend.call('GET', '/api/app/me', token: token))).$1, 401);
    expect((await net(tester, () => backend.call('POST', '/api/app/auth/login', body: {'phone': phone, 'pin': '654321'}))).$1, 200);
  });

  e2e('account deletion asks for the PIN and removes the registrations', (tester) async {
    final (token, _, phone) = await net(tester, () => backend.member('Э2Э Устгах'));
    final a = await net(tester, () => backend.activity({'title': 'E2E устгах ${_rand.nextInt(99999)}'}));
    await net(tester, () => backend.ok('POST', '/api/app/registrations', token: token, body: {'activityId': a['id']}));
    final app = await startApp(tester, token: token);
    await tab(tester, 'Миний');
    await tap(tester, text('Бүртгэл устгах'));
    await type(tester, 'Баталгаажуулах PIN', '000000');
    await tap(tester, button('Бүртгэлээ устгах'));
    await tap(tester, find.text('Устгах'));
    await waitFor(tester, text('PIN буруу байна.'));
    expect(app.loggedIn, isTrue);
    await type(tester, 'Баталгаажуулах PIN', '123456');
    await tap(tester, button('Бүртгэлээ устгах'));
    await tap(tester, find.text('Устгах'));
    await waitFor(tester, has('Сайн байна уу'));
    expect(app.loggedIn, isFalse);
    expect(await net(tester, () => backend.registrations(a['id'] as int)), isEmpty);
    expect((await net(tester, () => backend.call('POST', '/api/app/auth/login', body: {'phone': phone, 'pin': '123456'}))).$1, 401);
  });

  e2e('discounts by tier, and members list for approved members', (tester) async {
    final (token, member, _) = await net(tester, () => backend.member('Э2Э Карт', tier: 'basic'));
    final app = await startApp(tester, token: token);
    await openOn(tester, app, const DiscountScreen());
    await waitFor(tester, has('BASIC байна'));
    expect(text('Картаа үзүүлэх'), findsNothing);
    await net(tester, () => backend.adminCall('PUT', '/api/admin/members/${member['id']}/tier', {'tier': 'gold'}));
    app.onResumed();
    await waitFor(tester, has('GOLD картаар'));
    await tap(tester, button('Картаа үзүүлэх').first);
    await waitFor(tester, text('ROAD YOUTH GOLD'));
    expect(has('Өнөөдөр:'), findsOneWidget);

    await openOn(tester, app, const MembersScreen());
    await waitFor(tester, has(member['name'] as String));
    await tap(tester, text('PLUS'));
    await waitGone(tester, has(member['name'] as String));
  });
}
