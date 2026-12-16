import 'dart:async';
import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:road_youth/api.dart';
import 'package:road_youth/main.dart';
import 'package:road_youth/state.dart';

String ymd(int days) {
  final d = DateTime.now().toUtc().add(Duration(hours: 8, days: days));
  return '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
}

Map<String, dynamic> activityJson({
  int id = 1,
  String kind = 'workshop',
  String title = 'Road Design Sprint',
  String category = 'Зураг төсөл',
  int days = 10,
  int capacity = 16,
  int freeSeats = 16,
  bool open = true,
  int? teamSize,
  String image = '',
  Map<String, dynamic>? myRegistration,
  bool withMine = false,
}) => {
  'id': id,
  'kind': kind,
  'title': title,
  'category': category,
  'description': 'Тайлбар',
  'host': 'Б. Энхтөр',
  'company': 'МЗЗХ',
  'date': ymd(days),
  'deadline': null,
  'time': '18:30',
  'days': null,
  'place': 'Холбооны байр',
  'capacity': capacity,
  'topics': ['Кейс', 'Баг'],
  'image': image,
  'teamSize': teamSize,
  'usedSeats': capacity - freeSeats,
  'freeSeats': freeSeats,
  'registrationOpen': open,
  if (withMine || myRegistration != null) 'myRegistration': myRegistration,
};

Map<String, dynamic> memberJson({int id = 7, String status = 'approved', String tier = 'gold', int? no = 12, String name = 'Б. Тэмүүлэн'}) => {
  'id': id,
  'name': name,
  'phone': '99112233',
  'role': 'Замын инженер',
  'company': 'МЗЗХ',
  'city': 'Улаанбаатар',
  'memberNo': no,
  'tier': tier,
  'status': status,
};

Map<String, dynamic> page(List<Object?> items) => {'items': items, 'total': items.length, 'page': 1, 'limit': 100, 'pages': 1};

/// Хуурамч API: замаар хариу өгнө, ирсэн хүсэлтүүдийг бичнэ
class FakeApi {
  final requests = <http.Request>[];
  final routes = <String, FutureOr<Object?> Function(http.Request req)>{};

  /// "GET /activities" гэх мэт түлхүүр. Хариу нь JSON эсвэл [Reply].
  void on(String key, FutureOr<Object?> Function(http.Request req) handler) => routes[key] = handler;

  Iterable<http.Request> sent(String method, String path) => requests.where((r) => r.method == method && r.url.path == '/api/app$path');

  MockClient get client => MockClient((req) async {
    requests.add(req);
    final key = '${req.method} ${req.url.path.replaceFirst('/api/app', '')}';
    final handler = routes[key];
    if (handler == null) {
      // Анхдагч: хоосон жагсаалт
      if (req.method == 'GET') return _json(page([]), 200);
      return _json({'message': 'Not mocked: $key'}, 500);
    }
    final out = await handler(req);
    if (out is Reply) return _json(out.body, out.status);
    return _json(out, 200);
  });

  static http.Response _json(Object? body, int status) =>
      http.Response.bytes(utf8.encode(jsonEncode(body)), status, headers: {'content-type': 'application/json; charset=utf-8'});
}

class Reply {
  final int status;
  final Object? body;
  const Reply(this.status, this.body);
  Reply.message(this.status, String message) : body = {'message': message};
}

/// Аппыг асаана. Анхдагч нь өндөр дэлгэц: ListView доод хэсгээ ч зурна (бодит хэмжээг layout тест шалгана).
Future<AppState> pumpApp(WidgetTester tester, FakeApi api, {String? token, Size size = const Size(412, 2400), double textScale = 1}) async {
  FlutterSecureStorage.setMockInitialValues({ApiClient.tokenKey: ?token});
  tester.view.physicalSize = size * 2;
  tester.view.devicePixelRatio = 2;
  tester.platformDispatcher.textScaleFactorTestValue = textScale;
  addTearDown(tester.view.reset);
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
  final state = AppState(ApiClient(baseUrl: 'http://api.test', client: api.client));
  await tester.runAsync(state.init);
  await tester.pumpWidget(RoadYouthApp(state: state));
  await tester.pumpAndSettle();
  return state;
}

/// Харагдаж буй (Offstage биш) widget-ийг хайна
Finder visible(Finder f) => find.descendant(of: find.byWidgetPredicate((w) => w is Offstage && !w.offstage), matching: f);

Future<void> tapText(WidgetTester tester, String text) async {
  final f = visible(find.text(text)).first;
  await tester.ensureVisible(f);
  await tester.pumpAndSettle();
  await tester.tap(f);
  await tester.pumpAndSettle();
}

/// Шошгоор (AppField-ийн label) TextField-ийг олно
Finder field(String label) => visible(find.byWidgetPredicate((w) => w is Semantics && w.properties.label == label && w.child is TextField)).first;

Future<void> enter(WidgetTester tester, String label, String text) async {
  final f = find.descendant(of: field(label), matching: find.byType(TextField));
  await tester.ensureVisible(f);
  await tester.enterText(f, text);
  await tester.pump();
}

Future<void> tapTab(WidgetTester tester, String label) async {
  await tester.tap(find.bySemanticsLabel(label).last);
  await tester.pumpAndSettle();
}

/// Товчийг харагдуулаад дарна
Future<void> tapButton(WidgetTester tester, String label) async {
  final f = visible(find.widgetWithText(FilledButton, label)).first;
  await tester.ensureVisible(f);
  await tester.pumpAndSettle();
  await tester.tap(f);
  await tester.pumpAndSettle();
}
