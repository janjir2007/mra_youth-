import 'dart:async';
import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:road_youth/api.dart';
import 'package:road_youth/screens/activity_screen.dart';
import 'package:road_youth/screens/info_screens.dart';
import 'package:road_youth/screens/shell.dart';
import 'package:road_youth/state.dart';

import 'helpers.dart';

/// Нээлттэй табын Navigator дээр хуудас нээнэ
Future<void> open(WidgetTester tester, AppState app, Widget page) async {
  final ctx = app.navigatorKeys[app.tab].currentContext!;
  unawaited(openPage<void>(ctx, page));
  await tester.pumpAndSettle();
}

void main() {
  group('guest', () {
    testWidgets('home shows upcoming events, shortcuts, courses and the discount banner', (tester) async {
      final api = FakeApi()
        ..on('GET /activities', (req) {
          final kind = req.url.queryParameters['kind'];
          expect(req.url.queryParameters['when'], 'upcoming');
          if (kind == 'event') return page([activityJson(id: 1, kind: 'event', title: 'MOBILE LEGENDS CUP', category: 'E-sport', teamSize: 5)]);
          if (kind == 'course') return page([activityJson(id: 2, kind: 'course', title: 'IndorCAD сургалт', image: 'cad')]);
          return page([]);
        })
        ..on(
          'GET /partners',
          (_) => page([
            {'id': 1, 'name': 'ROUTE Coffee', 'kind': 'Coffee', 'discount': 15},
            {'id': 2, 'name': 'LEVEL UP PC', 'kind': 'PC', 'discount': 30},
          ]),
        );
      await pumpApp(tester, api);
      expect(find.text('Удахгүй болох арга хэмжээнүүд'), findsOneWidget);
      expect(find.text('MOBILE LEGENDS CUP'), findsOneWidget);
      expect(find.text('МЗЗХ-ийн түүх'), findsOneWidget);
      expect(find.text('МЗЗХ гишүүд'), findsOneWidget);
      expect(find.text('Оюутны булан'), findsOneWidget);
      // Each partner has its own discount: no fixed 20%
      expect(find.text('Гишүүдэд 30% хүртэл'), findsOneWidget);
      await tester.scrollUntilVisible(find.text('IndorCAD сургалт'), 300, scrollable: visible(find.byType(Scrollable)).first);
      expect(find.text('Coffee & PC хөнгөлөлт'), findsOneWidget);
      expect(find.textContaining('20%'), findsNothing);
      expect(find.textContaining('демо'), findsNothing);
    });

    testWidgets('events filter asks the API for upcoming, past and all', (tester) async {
      final whens = <String?>[];
      final api = FakeApi()
        ..on('GET /activities', (req) {
          if (req.url.queryParameters['kind'] == 'event') whens.add(req.url.queryParameters['when']);
          return page([]);
        });
      await pumpApp(tester, api);
      await tapTab(tester, 'Арга хэмжээ');
      expect(find.text('Энэ ангилалд арга хэмжээ байхгүй байна.'), findsOneWidget);
      await tapText(tester, 'Өнгөрсөн');
      await tapText(tester, 'Бүгд');
      expect(whens.skip(1), ['upcoming', 'past', null]);
    });

    testWidgets('workshops filter by category on the client', (tester) async {
      final api = FakeApi()
        ..on(
          'GET /activities',
          (req) => req.url.queryParameters['kind'] == 'workshop'
              ? page([
                  activityJson(id: 1, title: 'Road Design Sprint', category: 'Зураг төсөл'),
                  activityJson(id: 2, title: 'CV Clinic', category: 'Карьер'),
                ])
              : page([]),
        );
      await pumpApp(tester, api);
      await tapTab(tester, 'Практик');
      expect(find.text('CV Clinic'), findsWidgets);
      await tapText(tester, 'Зураг төсөл');
      expect(visible(find.text('CV Clinic')), findsNothing);
      expect(visible(find.text('Road Design Sprint')), findsWidgets);
    });

    testWidgets('no internet shows a retry that works', (tester) async {
      var fail = true;
      final api = FakeApi()
        ..on('GET /activities', (req) {
          if (fail) throw Exception('offline');
          return page([activityJson(kind: 'course', title: 'IndorCAD')]);
        });
      // A thrown handler error reaches the client as a connection error
      await pumpApp(tester, api);
      await tapTab(tester, 'Сургалт');
      expect(visible(find.textContaining('Интернэт холболт алга')), findsOneWidget);
      fail = false;
      await tapText(tester, 'Дахин оролдох');
      expect(visible(find.text('IndorCAD')), findsOneWidget);
    });

    testWidgets('register asks a guest to log in and returns to the same activity', (tester) async {
      var loggedIn = false;
      final api = FakeApi()
        ..on('GET /activities/5', (req) => activityJson(id: 5, title: 'Road Sprint', withMine: req.headers['Authorization'] != null))
        ..on('POST /auth/login', (req) {
          expect(jsonDecode(req.body), {'phone': '99112233', 'pin': '123456'});
          loggedIn = true;
          return {'token': 'tok', 'member': memberJson()};
        })
        ..on('POST /registrations', (req) => Reply(201, {'id': 1, 'activityId': 5, 'status': 'pending'}));
      final app = await pumpApp(tester, api);
      await open(tester, app, const ActivityScreen(id: 5));
      expect(find.textContaining('эхлээд нэвтэрнэ үү'), findsOneWidget);
      await tapText(tester, 'Оролцох хүсэлт илгээх');
      expect(find.text('Сайн байна уу,\nзамчин залуу?'), findsOneWidget);
      await enter(tester, 'Утасны дугаар', '99112233');
      await enter(tester, '6 оронтой PIN', '123456');
      await tapButton(tester, 'Нэвтрэх');
      expect(loggedIn, isTrue);
      // Back on the activity, now as a member
      expect(find.text('Road Sprint'), findsWidgets);
      expect(find.textContaining('эхлээд нэвтэрнэ үү'), findsNothing);
      await tapText(tester, 'Оролцох хүсэлт илгээх');
      expect(api.sent('POST', '/registrations'), hasLength(1));
      expect(jsonDecode(api.sent('POST', '/registrations').single.body), {'activityId': 5});
    });

    testWidgets('members list is only for approved members', (tester) async {
      final api = FakeApi();
      final app = await pumpApp(tester, api);
      await open(tester, app, const MembersScreen());
      expect(find.textContaining('зөвхөн батлагдсан гишүүд'), findsOneWidget);
      expect(api.sent('GET', '/members'), isEmpty);
    });
  });

  group('login and signup', () {
    testWidgets('login shows the API message, 429 in warning style, and keeps the form', (tester) async {
      var attempts = 0;
      final api = FakeApi()
        ..on(
          'POST /auth/login',
          (_) => ++attempts == 1
              ? Reply.message(401, 'Утас эсвэл PIN буруу байна.')
              : Reply.message(429, 'Нэвтрэх оролдлого хэт олон байна. 15 минутын дараа дахин оролдоно уу.'),
        );
      await pumpApp(tester, api);
      await tapTab(tester, 'Миний');
      await tapButton(tester, 'Нэвтрэх');
      expect(find.text('Утасны дугаар 8 оронтой байх ёстой.'), findsOneWidget);
      expect(attempts, 0);
      await enter(tester, 'Утасны дугаар', '99112233');
      await enter(tester, '6 оронтой PIN', '000000');
      await tapButton(tester, 'Нэвтрэх');
      expect(find.text('Утас эсвэл PIN буруу байна.'), findsOneWidget);
      await tapButton(tester, 'Нэвтрэх');
      expect(find.textContaining('хэт олон'), findsOneWidget);
      expect(find.byIcon(Icons.schedule_rounded), findsWidgets);
      expect(find.text('99112233'), findsOneWidget);
    });

    testWidgets('forgot PIN explains that the admin resets it', (tester) async {
      await pumpApp(tester, FakeApi());
      await tapTab(tester, 'Миний');
      await tapText(tester, 'PIN мартсан уу?');
      expect(find.textContaining('МЗЗХ-ийн админ'), findsOneWidget);
      expect(find.textContaining(RegExp(r'\d{8}')), findsNothing);
    });

    testWidgets('3-step signup validates like the HTML and creates a pending member', (tester) async {
      final api = FakeApi()
        ..on('POST /auth/signup', (req) {
          final body = jsonDecode(req.body) as Map;
          if (body['phone'] == '88001122') return Reply.message(409, 'Энэ утас аль хэдийн бүртгэгдсэн байна. Нэвтрэх хэсгийг ашиглаарай.');
          return Reply(201, {'token': 't1', 'member': memberJson(status: 'pending', tier: 'basic', no: null, name: 'Г. Сараа')});
        });
      final app = await pumpApp(tester, api);
      await tapTab(tester, 'Миний');
      await tapText(tester, 'Бүртгүүлэх');
      await tapButton(tester, 'Үргэлжлүүлэх');
      expect(find.text('Овог, нэрээ 3-аас доошгүй тэмдэгтээр бичээрэй.'), findsOneWidget);
      await enter(tester, 'Овог, нэр', 'Г. Сараа');
      await enter(tester, 'Утасны дугаар', '88001122');
      await tapButton(tester, 'Үргэлжлүүлэх');
      await tapButton(tester, 'Үргэлжлүүлэх');
      expect(find.text('Мэргэжил эсвэл чиглэлээ оруулна уу.'), findsOneWidget);
      await tapText(tester, 'Оюутан');
      await enter(tester, 'Хот / аймаг', 'Дархан');
      await tapButton(tester, 'Үргэлжлүүлэх');
      await enter(tester, '6 оронтой PIN', '135790');
      await enter(tester, 'PIN код давтах', '135791');
      await tapButton(tester, 'Бүртгэл үүсгэх');
      expect(find.text('Хоёр PIN код хоорондоо таарахгүй байна.'), findsOneWidget);
      await enter(tester, 'PIN код давтах', '135790');
      await tapButton(tester, 'Бүртгэл үүсгэх');
      expect(find.text('Мэдээллээ үнэн зөв гэдгийг баталгаажуулна уу.'), findsOneWidget);
      expect(find.text('Миний оруулсан мэдээлэл үнэн зөв болно.'), findsOneWidget);
      await tester.tap(find.byType(Checkbox));
      await tester.pump();
      await tapButton(tester, 'Бүртгэл үүсгэх');
      // Taken phone: back to step 1 with the API message; the form keeps its contents
      expect(find.textContaining('аль хэдийн бүртгэгдсэн'), findsOneWidget);
      expect(find.text('Г. Сараа'), findsOneWidget);
      await enter(tester, 'Утасны дугаар', '88001123');
      await tapButton(tester, 'Үргэлжлүүлэх');
      await tapButton(tester, 'Үргэлжлүүлэх');
      expect(find.byType(Checkbox), findsOneWidget);
      await tapButton(tester, 'Бүртгэл үүсгэх');
      expect(find.text('Тавтай морил,\nГ. Сараа!'), findsOneWidget);
      final sent = jsonDecode(api.sent('POST', '/auth/signup').last.body) as Map;
      expect(sent, {'name': 'Г. Сараа', 'phone': '88001123', 'role': 'Оюутан', 'company': '', 'city': 'Дархан', 'pin': '135790'});
      expect(await const FlutterSecureStorage().read(key: ApiClient.tokenKey), 't1');
      await tapText(tester, 'Миний профайл руу орох');
      expect(find.text('Админ батална'), findsOneWidget);
      expect(find.textContaining('хянаж байна'), findsOneWidget);
      expect(app.member!.pending, isTrue);
    });
  });

  group('member', () {
    FakeApi memberApi({String status = 'approved', String tier = 'gold'}) => FakeApi()..on('GET /me', (_) => memberJson(status: status, tier: tier));

    testWidgets('pending member sees why they cannot register', (tester) async {
      final api = memberApi(status: 'pending')..on('GET /activities/1', (_) => activityJson(withMine: true));
      final app = await pumpApp(tester, api, token: 't');
      await open(tester, app, const ActivityScreen(id: 1));
      expect(find.textContaining('батлагдсаны дараа бүртгүүлэх'), findsOneWidget);
      final button = tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Оролцох хүсэлт илгээх'));
      expect(button.onPressed, isNull);
    });

    testWidgets('rejected member is told clearly', (tester) async {
      final api = memberApi(status: 'rejected')..on('GET /activities/1', (_) => activityJson(withMine: true));
      final app = await pumpApp(tester, api, token: 't');
      await open(tester, app, const ActivityScreen(id: 1));
      expect(find.textContaining('татгалзсан тул бүртгүүлэх боломжгүй'), findsOneWidget);
    });

    testWidgets('full and closed activities cannot be joined', (tester) async {
      final api = memberApi()
        ..on('GET /activities/1', (_) => activityJson(id: 1, freeSeats: 0, withMine: true))
        ..on('GET /activities/2', (_) => activityJson(id: 2, open: false, withMine: true))
        ..on('GET /activities/3', (_) => activityJson(id: 3, teamSize: 5, freeSeats: 4, kind: 'event', withMine: true));
      final app = await pumpApp(tester, api, token: 't');
      for (final (id, label) in [(1, 'Суудал дүүрсэн'), (2, 'Бүртгэл хаагдсан'), (3, 'Суудал дүүрсэн')]) {
        await open(tester, app, ActivityScreen(id: id));
        final button = tester.widget<FilledButton>(find.widgetWithText(FilledButton, label));
        expect(button.onPressed, isNull, reason: 'activity $id');
        app.navigatorKeys[app.tab].currentState!.pop();
        await tester.pumpAndSettle();
      }
    });

    testWidgets('rejected registration shows the admin note and allows a new request', (tester) async {
      final api = memberApi()
        ..on(
          'GET /activities/1',
          (_) => activityJson(myRegistration: {'id': 4, 'activityId': 1, 'status': 'rejected', 'adminNote': 'Суудал дүүрсэн тул.'}),
        )
        ..on('POST /registrations', (_) => Reply(201, {'id': 5, 'status': 'pending'}));
      final app = await pumpApp(tester, api, token: 't');
      await open(tester, app, const ActivityScreen(id: 1));
      expect(find.text('Админы тайлбар: Суудал дүүрсэн тул.'), findsOneWidget);
      await tapText(tester, 'Дахин хүсэлт илгээх');
      expect(api.sent('POST', '/registrations'), hasLength(1));
    });

    testWidgets('admin note stays hidden unless the registration is rejected', (tester) async {
      final api = memberApi()
        ..on(
          'GET /activities/1',
          (_) => activityJson(myRegistration: {'id': 4, 'activityId': 1, 'status': 'approved', 'adminNote': 'дотоод тэмдэглэл'}),
        );
      final app = await pumpApp(tester, api, token: 't');
      await open(tester, app, const ActivityScreen(id: 1));
      expect(find.textContaining('Баталгаажсан', findRichText: true), findsOneWidget);
      expect(find.textContaining('дотоод тэмдэглэл'), findsNothing);
    });

    testWidgets('cancel asks first, then deletes', (tester) async {
      var cancelled = false;
      final api = memberApi()
        ..on(
          'GET /activities/1',
          (_) => activityJson(withMine: true, myRegistration: cancelled ? null : {'id': 4, 'activityId': 1, 'status': 'pending'}),
        )
        ..on('DELETE /registrations/4', (_) {
          cancelled = true;
          return {'message': 'Бүртгэл цуцлагдлаа.'};
        });
      final app = await pumpApp(tester, api, token: 't');
      await open(tester, app, const ActivityScreen(id: 1));
      expect(find.textContaining('Хүлээгдэж байна', findRichText: true), findsOneWidget);
      await tapText(tester, 'Бүртгэл цуцлах');
      expect(find.text('Бүртгэл цуцлах уу?'), findsOneWidget);
      await tester.tap(find.text('Үгүй'));
      await tester.pumpAndSettle();
      expect(cancelled, isFalse);
      await tapText(tester, 'Бүртгэл цуцлах');
      await tester.tap(find.text('Цуцлах'));
      await tester.pumpAndSettle();
      expect(cancelled, isTrue);
      expect(find.text('Оролцох хүсэлт илгээх'), findsOneWidget);
    });

    testWidgets('team form: captain is the member, exactly teamSize players, form kept after an error', (tester) async {
      var tries = 0;
      final api = memberApi()
        ..on('GET /activities/1', (_) => activityJson(kind: 'event', teamSize: 3, capacity: 30, freeSeats: 30, withMine: true))
        ..on(
          'POST /registrations',
          (_) => ++tries == 1
              ? Reply.message(409, 'Ийм нэртэй баг энэ арга хэмжээнд аль хэдийн бүртгэгдсэн байна.')
              : Reply(201, {'id': 1, 'status': 'pending'}),
        );
      final app = await pumpApp(tester, api, token: 't');
      await open(tester, app, const ActivityScreen(id: 1));
      await tapText(tester, 'Багаа бүртгүүлэх');
      expect(find.text('Ахлагч'), findsOneWidget);
      expect(find.text('3-р тоглогч'), findsOneWidget);
      expect(find.text('4-р тоглогч'), findsNothing);
      final names = find.descendant(of: visible(find.byType(TeamFormScreen)), matching: find.byType(TextField));
      // team name, then name + game id per player
      expect(names, findsNWidgets(1 + 3 * 2));
      expect(tester.widget<TextField>(names.at(1)).controller!.text, 'Б. Тэмүүлэн');
      expect(tester.widget<TextField>(names.at(1)).readOnly, isTrue);
      await tapButton(tester, 'Хүсэлт илгээх');
      expect(find.text('Багийн нэрээ оруулна уу.'), findsOneWidget);
      await tester.enterText(names.at(0), 'Замчид');
      await tester.enterText(names.at(2), '77');
      await tester.enterText(names.at(3), 'Тоглогч 2');
      await tapButton(tester, 'Хүсэлт илгээх');
      expect(find.text('3-р тоглогчийн нэрийг оруулна уу.'), findsOneWidget);
      await tester.enterText(names.at(5), 'Тоглогч 3');
      await tapButton(tester, 'Хүсэлт илгээх');
      expect(find.textContaining('аль хэдийн бүртгэгдсэн'), findsOneWidget);
      expect(tester.widget<TextField>(names.at(0)).controller!.text, 'Замчид');
      await tester.enterText(names.at(0), 'Замчид 2');
      await tapButton(tester, 'Хүсэлт илгээх');
      final body = jsonDecode(api.sent('POST', '/registrations').last.body);
      expect(body, {
        'activityId': 1,
        'teamName': 'Замчид 2',
        'players': [
          {'name': 'Б. Тэмүүлэн', 'gameId': '77'},
          {'name': 'Тоглогч 2'},
          {'name': 'Тоглогч 3'},
        ],
      });
      expect(find.byType(TeamFormScreen), findsNothing);
    });

    testWidgets('discounts by tier: gold shows the card, basic and pending see what they need', (tester) async {
      Future<void> check(String status, String tier, String expected, {required bool card}) async {
        final api = memberApi(status: status, tier: tier)
          ..on(
            'GET /partners',
            (_) => page([
              {'id': 1, 'name': 'ROUTE Coffee', 'kind': 'Coffee', 'discount': 15, 'description': 'Кофе'},
            ]),
          );
        final app = await pumpApp(tester, api, token: 't');
        await open(tester, app, const DiscountScreen());
        expect(find.text('−15%'), findsOneWidget);
        expect(find.textContaining(expected), findsOneWidget, reason: '$status $tier');
        expect(find.text('Картаа үзүүлэх'), card ? findsOneWidget : findsNothing);
        if (card) {
          await tapText(tester, 'Картаа үзүүлэх');
          expect(find.text('ROAD YOUTH ${tier.toUpperCase()}'), findsOneWidget);
          expect(find.textContaining('Өнөөдөр:'), findsOneWidget);
        }
        await tester.pumpWidget(const SizedBox());
      }

      await check('approved', 'gold', 'GOLD картаар', card: true);
      await check('approved', 'plus', 'PLUS картаар', card: true);
      await check('approved', 'basic', 'BASIC байна', card: false);
      await check('pending', 'gold', 'батлагдаж', card: false);
    });

    testWidgets('approved member sees members with a tier filter', (tester) async {
      final tiers = <String?>[];
      final api = memberApi()
        ..on('GET /members', (req) {
          tiers.add(req.url.queryParameters['tier']);
          return page([
            {'id': 1, 'name': 'Б. Тэмүүлэн', 'role': 'ТУЗ', 'company': 'МЗЗХ', 'memberNo': 1, 'tier': 'gold'},
          ]);
        });
      final app = await pumpApp(tester, api, token: 't');
      await open(tester, app, const MembersScreen());
      expect(find.text('№ 1 · GOLD'), findsOneWidget);
      await tapText(tester, 'PLUS');
      expect(tiers, [null, 'plus']);
    });

    testWidgets('an expired token logs out with a message', (tester) async {
      var valid = true;
      final api = FakeApi()..on('GET /me', (_) => valid ? memberJson() : Reply.message(401, 'Гишүүний эрхээр нэвтэрнэ үү.'));
      final app = await pumpApp(tester, api, token: 't');
      await tapTab(tester, 'Миний');
      expect(find.text('ROAD YOUTH GOLD'), findsOneWidget);
      valid = false;
      app.onResumed();
      await tester.pumpAndSettle();
      expect(app.loggedIn, isFalse);
      expect(find.text('Нэвтрэлтийн хугацаа дууссан. Дахин нэвтэрнэ үү.'), findsOneWidget);
      expect(find.text('Сайн байна уу,\nзамчин залуу?'), findsOneWidget);
    });

    testWidgets('coming back to the app shows a new approval', (tester) async {
      var status = 'pending';
      final api = FakeApi()..on('GET /me', (_) => memberJson(status: status, tier: 'basic', no: status == 'approved' ? 31 : null));
      final app = await pumpApp(tester, api, token: 't');
      await tapTab(tester, 'Миний');
      expect(find.text('Админ батална'), findsOneWidget);
      status = 'approved';
      app.onResumed();
      await tester.pumpAndSettle();
      expect(find.text('Батлагдсан'), findsOneWidget);
      expect(find.text('31'), findsWidgets);
    });

    testWidgets('PIN change saves the new token', (tester) async {
      final api = memberApi()
        ..on('PUT /me/pin', (req) {
          final b = jsonDecode(req.body) as Map;
          if (b['currentPin'] != '123456') return Reply.message(400, 'Одоогийн PIN буруу байна.');
          return {'message': 'PIN солигдлоо.', 'token': 'new-token'};
        });
      await pumpApp(tester, api, token: 'old-token');
      await tapTab(tester, 'Миний');
      await tapText(tester, 'PIN солих');
      await enter(tester, 'Одоогийн PIN', '111111');
      await enter(tester, 'Шинэ PIN', '654321');
      await enter(tester, 'Шинэ PIN давтах', '654321');
      await tapButton(tester, 'PIN солих');
      expect(find.text('Одоогийн PIN буруу байна.'), findsOneWidget);
      expect(await const FlutterSecureStorage().read(key: ApiClient.tokenKey), 'old-token');
      await enter(tester, 'Одоогийн PIN', '123456');
      await tapButton(tester, 'PIN солих');
      expect(await const FlutterSecureStorage().read(key: ApiClient.tokenKey), 'new-token');
      expect(find.textContaining('PIN солигдлоо.'), findsOneWidget);
    });

    testWidgets('account deletion asks for the PIN and warns about registrations', (tester) async {
      final api = memberApi()..on('DELETE /me', (req) => {'message': 'Бүртгэл устгагдлаа.'});
      final app = await pumpApp(tester, api, token: 't');
      await tapTab(tester, 'Миний');
      await tapText(tester, 'Бүртгэл устгах');
      expect(find.textContaining('бүх сургалт, арга хэмжээний бүртгэл'), findsOneWidget);
      await enter(tester, 'Баталгаажуулах PIN', '123456');
      await tapText(tester, 'Бүртгэлээ устгах');
      expect(find.text('Бүртгэлээ устгах уу?'), findsOneWidget);
      await tester.tap(find.text('Устгах'));
      await tester.pumpAndSettle();
      expect(jsonDecode(api.sent('DELETE', '/me').single.body), {'pin': '123456'});
      expect(app.loggedIn, isFalse);
      expect(find.text('Бүртгэл устгагдлаа.'), findsOneWidget);
    });
  });

  group('layout', () {
    for (final (size, scale) in [(const Size(360, 800), 1.0), (const Size(360, 800), 1.6), (const Size(412, 915), 2.0)]) {
      testWidgets('no overflow at ${size.width.toInt()}px with text x$scale', (tester) async {
        final api = FakeApi()
          ..on('GET /me', (_) => memberJson())
          ..on(
            'GET /activities',
            (req) => switch (req.url.queryParameters['kind']) {
              'event' => page([activityJson(id: 1, kind: 'event', title: 'MOBILE LEGENDS — ЗАМЧИН CUP 2026', category: 'E-sport', teamSize: 5)]),
              'course' => page([
                activityJson(id: 2, kind: 'course', title: 'IndorCAD — Авто замын зураг төслийн сургалт', image: 'cad'),
                activityJson(id: 3, kind: 'course', title: 'Тендерт бэлтгэх', image: 'tender'),
              ]),
              'workshop' => page([activityJson(id: 4, title: 'Талбайн инженерийн нэг өдөр', category: 'Талбайн кейс')]),
              _ => page([]),
            },
          )
          ..on('GET /activities/1', (_) => activityJson(id: 1, kind: 'event', teamSize: 5, withMine: true));
        final app = await pumpApp(tester, api, token: 't', size: size, textScale: scale);
        for (final tab in ['Сургалт', 'Арга хэмжээ', 'Практик', 'Миний', 'Нүүр']) {
          await tapTab(tester, tab);
        }
        await open(tester, app, const ActivityScreen(id: 1));
        // Any RenderFlex overflow fails the test through FlutterError
        expect(tester.takeException(), isNull);
      });
    }
  });
}
