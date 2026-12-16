import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:road_youth/api.dart';
import 'package:road_youth/config.dart';
import 'package:road_youth/dates.dart';
import 'package:road_youth/models.dart';

void main() {
  setUp(() => FlutterSecureStorage.setMockInitialValues({}));

  group('dates are plain calendar dates', () {
    test('formats in Mongolian without any timezone shift', () {
      expect(dateLong('2026-12-20'), '2026 оны 12-р сарын 20');
      expect(dateShort('2027-01-03'), '1-р сарын 3');
      expect(dateWithWeekday('2026-12-20'), '12-р сарын 20, Ням');
      expect(dateWithWeekday('2026-12-21'), '12-р сарын 21, Даваа');
      expect(dateBox('2026-12-05'), ('05', '12 САР'));
    });

    test('bad values are shown as they are', () {
      expect(dateLong('soon'), 'soon');
      expect(dateLong(null), '');
      expect(dateBox(''), ('—', ''));
    });

    test('Ulaanbaatar today is UTC+8 whatever the phone says', () {
      // 2026-12-20 17:30 UTC is already 2026-12-21 in Ulaanbaatar
      expect(ubToday(DateTime.utc(2026, 12, 20, 17, 30)), '2026-12-21');
      expect(ubToday(DateTime.utc(2026, 12, 20, 15, 59)), '2026-12-20');
      // A New York time of the same moment gives the same answer
      expect(ubToday(DateTime.utc(2026, 12, 20, 17, 30).toLocal()), '2026-12-21');
    });
  });

  group('API address', () {
    test('API_URL wins and loses its trailing slash', () {
      expect(resolveApiUrl(defined: 'https://api.example.mn/', release: true), 'https://api.example.mn');
    });
    test('a release build without API_URL has no address', () {
      expect(resolveApiUrl(defined: '', release: true), isNull);
    });
    test('debug defaults: Android emulator host, localhost elsewhere', () {
      expect(resolveApiUrl(defined: '', release: false, web: false, platform: TargetPlatform.android), 'http://10.0.2.2:4200');
      expect(resolveApiUrl(defined: '', release: false, web: false, platform: TargetPlatform.iOS), 'http://localhost:4200');
      expect(resolveApiUrl(defined: '', release: false, web: true, platform: TargetPlatform.android), 'http://localhost:4200');
    });
  });

  group('models', () {
    test('activity with seats, team and my registration', () {
      final a = Activity.fromJson({
        'id': 3,
        'kind': 'event',
        'title': 'ML',
        'date': '2026-12-30',
        'deadline': '2026-12-28',
        'capacity': 60,
        'teamSize': 5,
        'freeSeats': 4,
        'registrationOpen': true,
        'topics': ['A', '', 'B'],
        'myRegistration': {
          'id': 9,
          'activityId': 3,
          'status': 'rejected',
          'adminNote': 'Дүүрсэн',
          'teamName': 'Замчид',
          'players': [
            {'name': 'А', 'gameId': '1'},
            {'name': 'Б'},
          ],
        },
      });
      expect(a.isTeam, isTrue);
      expect(a.isFull, isTrue, reason: '4 free seats < team of 5');
      expect(a.topics, ['A', 'B']);
      expect(a.hasMyRegistrationField, isTrue);
      expect(a.myRegistration!.active, isFalse);
      expect(a.myRegistration!.players.last.gameId, '');
    });

    test('guest response has no myRegistration field', () {
      final a = Activity.fromJson({'id': 1, 'kind': 'course', 'title': 'x', 'date': '2026-12-30'});
      expect(a.hasMyRegistrationField, isFalse);
      expect(a.deadline, isNull);
    });

    test('member: only approved PLUS and GOLD get the partner card', () {
      Member m(String status, String tier) => Member.fromJson({'id': 1, 'name': 'x', 'status': status, 'tier': tier});
      expect(m('approved', 'gold').hasPartnerCard, isTrue);
      expect(m('approved', 'plus').hasPartnerCard, isTrue);
      expect(m('approved', 'basic').hasPartnerCard, isFalse);
      expect(m('pending', 'gold').hasPartnerCard, isFalse);
      expect(m('rejected', 'plus').hasPartnerCard, isFalse);
    });

    test('player json leaves out an empty game id', () {
      expect(const Player('А').toJson(), {'name': 'А'});
      expect(const Player('А', '77').toJson(), {'name': 'А', 'gameId': '77'});
    });
  });

  group('ApiClient', () {
    http.Response json(Object body, [int status = 200]) => http.Response.bytes(utf8.encode(jsonEncode(body)), status);

    test('getAll loads every page, 100 at a time', () async {
      final pages = <String>[];
      final api = ApiClient(
        baseUrl: 'http://x/',
        client: MockClient((req) async {
          pages.add('${req.url.queryParameters['page']}/${req.url.queryParameters['limit']}');
          final p = int.parse(req.url.queryParameters['page']!);
          return json({
            'items': List.generate(p < 3 ? 100 : 5, (i) => {'id': (p - 1) * 100 + i}),
            'pages': 3,
          });
        }),
      );
      final all = await api.getAll('/members', query: {'tier': 'gold'});
      expect(all, hasLength(205));
      expect(pages, ['1/100', '2/100', '3/100']);
    });

    test('shows the API message and keeps the status', () async {
      final api = ApiClient(baseUrl: 'http://x', client: MockClient((_) async => json({'message': 'Суудал хүрэлцэхгүй байна.'}, 409)));
      await expectLater(
        api.post('/registrations', {'activityId': 1}),
        throwsA(isA<ApiException>().having((e) => e.message, 'message', 'Суудал хүрэлцэхгүй байна.').having((e) => e.status, 'status', 409)),
      );
    });

    test('a 401 for the saved token clears it and calls onUnauthorized', () async {
      FlutterSecureStorage.setMockInitialValues({ApiClient.tokenKey: 'old'});
      var called = 0;
      String? auth;
      final api = ApiClient(
        baseUrl: 'http://x',
        client: MockClient((req) async {
          auth = req.headers['Authorization'];
          return json({'message': 'Гишүүний эрхээр нэвтэрнэ үү.'}, 401);
        }),
      )..onUnauthorized = () => called++;
      await api.loadToken();
      await expectLater(api.get('/me'), throwsA(isA<ApiException>()));
      expect(auth, 'Bearer old');
      expect(api.hasToken, isFalse);
      expect(await const FlutterSecureStorage().read(key: ApiClient.tokenKey), isNull);
      expect(called, 1);
    });

    test('a 401 without a token (wrong login) does not log anyone out', () async {
      var called = 0;
      final api = ApiClient(baseUrl: 'http://x', client: MockClient((_) async => json({'message': 'Утас эсвэл PIN буруу байна.'}, 401)))
        ..onUnauthorized = () => called++;
      await expectLater(api.post('/auth/login', {}), throwsA(isA<ApiException>().having((e) => e.message, 'm', 'Утас эсвэл PIN буруу байна.')));
      expect(called, 0);
    });

    test('no connection is reported as offline; GET is retried once, POST never', () async {
      var calls = 0;
      final api = ApiClient(
        baseUrl: 'http://x',
        client: MockClient((_) async {
          calls++;
          throw http.ClientException('Connection refused');
        }),
      );
      await expectLater(api.get('/partners'), throwsA(isA<ApiException>().having((e) => e.offline, 'offline', isTrue)));
      expect(calls, 2);
      calls = 0;
      await expectLater(api.post('/registrations', {}), throwsA(isA<ApiException>()));
      expect(calls, 1);
    });

    test('DELETE sends a JSON body (account deletion needs the PIN)', () async {
      late http.Request seen;
      final api = ApiClient(
        baseUrl: 'http://x',
        client: MockClient((req) async {
          seen = req;
          return json({'message': 'Бүртгэл устгагдлаа.'});
        }),
      );
      await api.delete('/me', {'pin': '123456'});
      expect(seen.method, 'DELETE');
      expect(jsonDecode(seen.body), {'pin': '123456'});
    });
  });
}
