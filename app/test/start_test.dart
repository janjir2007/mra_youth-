import 'dart:async';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:road_youth/api.dart';
import 'package:road_youth/main.dart';
import 'package:road_youth/state.dart';

import 'helpers.dart';

/// /me answers only when the test releases it, one gate per request, in order
class SlowMe {
  final gates = <Completer<Object?>>[];
  final tokens = <String?>[];

  void attach(FakeApi api) => api.on('GET /me', (req) {
    final gate = Completer<Object?>();
    gates.add(gate);
    tokens.add(req.headers['Authorization']);
    return gate.future;
  });

  /// Waits for request [i] to reach the fake server, then answers it
  Future<void> answer(int i, Object? body) async {
    for (var n = 0; gates.length <= i && n < 50; n++) {
      await pumpEventQueue();
    }
    gates[i].complete(body);
    await pumpEventQueue();
  }
}

AppState makeState(FakeApi api, {String? token}) {
  FlutterSecureStorage.setMockInitialValues({ApiClient.tokenKey: ?token});
  return AppState(ApiClient(baseUrl: 'http://api.test', client: api.client));
}

void main() {
  group('start does not wait for /me', () {
    test('start() returns with the saved token while /me is still loading', () async {
      final api = FakeApi();
      final me = SlowMe()..attach(api);
      final state = makeState(api, token: 'tok');
      await state.start().timeout(const Duration(seconds: 2));
      expect(state.loggedIn, isTrue);
      expect(state.member, isNull);
      expect(state.meLoading, isTrue);
      await pumpEventQueue();
      expect(me.tokens, ['Bearer tok']);
      await me.answer(0, memberJson());
      expect(state.member!.name, 'Б. Тэмүүлэн');
      expect(state.meLoading, isFalse);
    });

    test('a guest start makes no request', () async {
      final api = FakeApi();
      final state = makeState(api);
      await state.start();
      expect(state.loggedIn, isFalse);
      expect(api.requests, isEmpty);
    });

    testWidgets('the app opens at once; the profile shows loading, then an error with retry, then the card', (tester) async {
      final api = FakeApi();
      final me = SlowMe()..attach(api);
      final state = makeState(api, token: 'tok');
      await tester.runAsync(state.start);
      tester.view.physicalSize = const Size(412, 2400) * 2;
      tester.view.devicePixelRatio = 2;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(RoadYouthApp(state: state));
      await tester.pump(const Duration(milliseconds: 300));
      // The home page is up although /me has not answered
      expect(find.text('Удахгүй болох арга хэмжээнүүд'), findsOneWidget);
      await tester.tap(find.bySemanticsLabel('Миний').last);
      await tester.pump(const Duration(milliseconds: 300));
      expect(find.bySemanticsLabel('Ачаалж байна'), findsWidgets);

      await tester.runAsync(() => me.answer(0, const Reply(500, {'message': 'Серверийн алдаа гарлаа. Дахин оролдоно уу.'})));
      await tester.pump(const Duration(milliseconds: 300));
      expect(find.text('Серверийн алдаа гарлаа. Дахин оролдоно уу.'), findsOneWidget);

      await tester.tap(find.text('Дахин оролдох'));
      await tester.pump(const Duration(milliseconds: 300));
      expect(find.bySemanticsLabel('Ачаалж байна'), findsWidgets);
      await tester.runAsync(() => me.answer(1, memberJson()));
      await tester.pump(const Duration(milliseconds: 300));
      expect(find.text('ROAD YOUTH GOLD'), findsOneWidget);
      await tester.pumpWidget(const SizedBox());
    });
  });

  group('refreshMe ignores answers for a token that is no longer current', () {
    test('logout while /me loads: the answer is dropped', () async {
      final api = FakeApi();
      final me = SlowMe()..attach(api);
      final state = makeState(api, token: 'tok');
      await state.start();
      await state.logout();
      await me.answer(0, memberJson());
      expect(state.loggedIn, isFalse);
      expect(state.member, isNull);
      expect(state.meLoading, isFalse);
    });

    test('logout while /me loads: an error is dropped too', () async {
      final api = FakeApi();
      final me = SlowMe()..attach(api);
      final state = makeState(api, token: 'tok');
      await state.start();
      await state.logout();
      await me.answer(0, const Reply(500, {'message': 'Серверийн алдаа'}));
      expect(state.meError, isNull);
    });

    test('another member logs in while the old /me loads: the new member stays', () async {
      final api = FakeApi()..on('POST /auth/login', (_) => {'token': 'tok-b', 'member': memberJson(id: 2, name: 'Д. Наран')});
      final me = SlowMe()..attach(api);
      final state = makeState(api, token: 'tok-a');
      await state.start();
      await state.login('88001122', '123456');
      await me.answer(0, memberJson(id: 1, name: 'Б. Тэмүүлэн'));
      expect(state.member!.name, 'Д. Наран');
      expect(state.api.token, 'tok-b');
    });

    test('two loads at once: the newer one wins even if the older answers last', () async {
      final api = FakeApi();
      final me = SlowMe()..attach(api);
      final state = makeState(api, token: 'tok');
      await state.start();
      unawaited(state.refreshMe());
      await pumpEventQueue();
      await me.answer(1, memberJson(status: 'approved', no: 5));
      await me.answer(0, memberJson(status: 'pending', no: null));
      expect(state.member!.status, 'approved');
      expect(state.meLoading, isFalse);
    });
  });

  group('PIN change while /me loads', () {
    FakeApi pinApi(Completer<Object?> pinGate) => FakeApi()..on('PUT /me/pin', (_) => pinGate.future);

    test('the old /me answers 401 after the new token is saved: still logged in', () async {
      final pinGate = Completer<Object?>();
      final api = pinApi(pinGate);
      final me = SlowMe()..attach(api);
      final state = makeState(api, token: 'old');
      await state.init().timeout(const Duration(milliseconds: 50), onTimeout: () {});
      final change = state.changePin('123456', '654321');
      pinGate.complete({'message': 'PIN солигдлоо.', 'token': 'new'});
      expect(await change, 'PIN солигдлоо.');
      await pumpEventQueue();
      // Old token was revoked by the PIN change
      await me.answer(0, Reply.message(401, 'Гишүүний эрхээр нэвтэрнэ үү.'));
      expect(state.loggedIn, isTrue);
      expect(state.api.token, 'new');
      expect(await const FlutterSecureStorage().read(key: ApiClient.tokenKey), 'new');
      // The app reloads /me with the new token
      expect(me.tokens.last, 'Bearer new');
      await me.answer(me.gates.length - 1, memberJson());
      expect(state.member, isNotNull);
    });

    test('the old /me answers 401 before the PIN change answers: still logged in', () async {
      final pinGate = Completer<Object?>();
      final api = pinApi(pinGate);
      final me = SlowMe()..attach(api);
      final state = makeState(api, token: 'old');
      await state.start();
      final change = state.changePin('123456', '654321');
      await pumpEventQueue();
      await me.answer(0, Reply.message(401, 'Гишүүний эрхээр нэвтэрнэ үү.'));
      expect(state.loggedIn, isTrue, reason: 'the old token is about to be replaced');
      pinGate.complete({'message': 'PIN солигдлоо.', 'token': 'new'});
      await change;
      expect(state.api.token, 'new');
      expect(state.loggedIn, isTrue);
    });

    test('a wrong current PIN keeps the old token', () async {
      final api = FakeApi()
        ..on('GET /me', (_) => memberJson())
        ..on('PUT /me/pin', (_) => Reply.message(400, 'Одоогийн PIN буруу байна.'));
      final state = makeState(api, token: 'old');
      await state.init();
      await expectLater(state.changePin('000000', '654321'), throwsA(isA<ApiException>()));
      expect(state.api.token, 'old');
      expect(state.member, isNotNull);
    });

    test('an expired token on the PIN change itself still logs out', () async {
      final api = FakeApi()
        ..on('GET /me', (_) => memberJson())
        ..on('PUT /me/pin', (_) => Reply.message(401, 'Гишүүний эрхээр нэвтэрнэ үү.'));
      final state = makeState(api, token: 'old');
      await state.init();
      await expectLater(state.changePin('123456', '654321'), throwsA(isA<ApiException>()));
      expect(state.loggedIn, isFalse);
      expect(state.member, isNull);
    });
  });
}
