import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../api.dart';
import '../dates.dart';
import '../labels.dart';
import '../models.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/activity_widgets.dart';
import '../widgets/ui.dart';
import 'auth_screen.dart';
import 'shell.dart';

/// Үйл ажиллагааны дэлгэрэнгүй: мэдээлэл, хөтөлбөр, сул суудал, өөрийн бүртгэл, бүртгүүлэх / цуцлах.
class ActivityScreen extends StatefulWidget {
  final int id;

  /// Жагсаалтаас ирсэн товч мэдээлэл: ачаалах зуур гарчгийг харуулна
  final Activity? preview;
  const ActivityScreen({super.key, required this.id, this.preview});

  @override
  State<ActivityScreen> createState() => _ActivityScreenState();
}

class _ActivityScreenState extends State<ActivityScreen> with Loadable<ActivityScreen, Activity> {
  bool _busy = false;
  String? _actionError;

  @override
  Future<Activity> fetch() async {
    final app = AppScope.read(context);
    final a = Activity.fromJson(await app.api.get('/activities/${widget.id}'));
    // Token илгээсэн ч myRegistration ирээгүй = token хүчингүй. /me 401 өгч гаргана.
    if (app.loggedIn && !a.hasMyRegistrationField) unawaited(app.refreshMe());
    return a;
  }

  Future<void> _run(Future<void> Function() action) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _actionError = null;
    });
    try {
      await action();
    } on ApiException catch (e) {
      if (mounted) setState(() => _actionError = e.message);
      // Суудал, хаагдсан эсэх өөрчлөгдсөн байж болно
      if (e.status == 409 || e.status == 404) await reload();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _login() async {
    final ok = await openPage<bool>(context, const AuthScreen(fromActivity: true));
    if (ok == true && mounted) await reload();
  }

  Future<void> _register(Activity a) async {
    final app = AppScope.read(context);
    if (a.isTeam) {
      final sent = await openPage<bool>(context, TeamFormScreen(activity: a));
      if (sent == true && mounted) {
        app.showMessage('Багийн хүсэлт илгээгдлээ. Админы шийдвэрийг хүлээнэ үү.');
        await reload();
      }
      return;
    }
    await _run(() async {
      await app.api.post('/registrations', {'activityId': a.id});
      app.showMessage('Хүсэлт илгээгдлээ. Админы шийдвэрийг хүлээнэ үү.');
      await reload();
    });
  }

  Future<void> _cancel(Registration r) async {
    final yes = await confirm(
      context,
      title: 'Бүртгэл цуцлах уу?',
      message: r.teamName.isNotEmpty ? '«${r.teamName}» багийн бүртгэл бүхэлдээ цуцлагдана.' : 'Таны оролцох хүсэлт цуцлагдана.',
      yes: 'Цуцлах',
      no: 'Үгүй',
      danger: true,
    );
    if (!yes || !mounted) return;
    final app = AppScope.read(context);
    await _run(() async {
      final res = await app.api.delete('/registrations/${r.id}');
      app.showMessage(res is Map && res['message'] is String ? res['message'] as String : 'Бүртгэл цуцлагдлаа.');
      await reload();
    });
  }

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final a = data;
    final backLabel = 'Буцах';
    if (a == null) {
      return AppPage(
        onRefresh: reload,
        backLabel: backLabel,
        children: [
          if (widget.preview != null) ...[BannerImage(activity: widget.preview!), const SizedBox(height: 12)],
          statusView()!,
        ],
      );
    }
    final facts = [
      (dateWithWeekday(a.date), 'Огноо'),
      if (a.time.isNotEmpty) (a.time, 'Цаг') else if (a.days != null) ('${a.days} өдөр', 'Хугацаа') else ('—', 'Цаг'),
      (a.host.isNotEmpty ? a.host : (a.category.isNotEmpty ? a.category : kindLabel(a.kind)), a.host.isNotEmpty ? 'Удирдах хүн' : 'Төрөл'),
      (a.place.isNotEmpty ? a.place : 'Удахгүй зарлана', 'Байршил'),
      if (a.time.isNotEmpty && a.days != null) ('${a.days} өдөр', 'Хугацаа'),
      if (a.company.isNotEmpty) (a.company, 'Байгууллага'),
      if (a.deadline != null) (dateWithWeekday(a.deadline), 'Бүртгэл хаагдах өдөр'),
      if (a.isTeam) ('${a.teamSize} хүн', 'Багийн хэмжээ'),
    ];
    return AppPage(
      onRefresh: reload,
      backLabel: backLabel,
      children: [
        BannerImage(activity: a),
        Padding(
          padding: const EdgeInsets.only(top: 13, bottom: 10),
          child: Semantics(
            header: true,
            child: Text(a.title, style: const TextStyle(fontSize: 25, height: 1.15, letterSpacing: -.5, fontWeight: FontWeight.w900)),
          ),
        ),
        Wrap(
          spacing: 7,
          runSpacing: 7,
          children: [
            Pill(kindLabel(a.kind), tone: Tone.blue),
            if (a.category.isNotEmpty && a.category != kindLabel(a.kind)) Pill(a.category, tone: Tone.gold),
            if (a.isTeam) Pill('Багаар · ${a.teamSize} хүн', tone: Tone.gold, icon: Icons.groups_outlined),
          ],
        ),
        if (a.description.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 12, bottom: 4),
            child: Text(a.description, style: const TextStyle(fontSize: 12, height: 1.75, color: Color(0xFF75868E))),
          ),
        const SizedBox(height: 9),
        _FactsGrid(facts: facts),
        if (a.topics.isNotEmpty)
          Panel(
            title: 'Хөтөлбөр',
            children: [
              for (final t in a.topics)
                Padding(
                  padding: const EdgeInsets.only(bottom: 4),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Padding(
                        padding: EdgeInsets.only(top: 8, right: 9, left: 4),
                        child: CircleAvatar(radius: 2.5, backgroundColor: Color(0xFF4B6571)),
                      ),
                      Expanded(
                        child: Text(t, style: const TextStyle(fontSize: 12, height: 1.9, color: Color(0xFF4B6571))),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        _participation(app, a),
      ],
    );
  }

  Widget _participation(AppState app, Activity a) {
    final member = app.member;
    final reg = a.myRegistration;
    final seats = a.isTeam
        ? '${a.capacity} суудал · ${a.freeSeats} сул. Баг бүр ${a.teamSize} суудал эзэлнэ (${a.freeSeats ~/ a.teamSize!} баг багтана).'
        : '${a.capacity} суудал · ${a.freeSeats} сул.';
    final children = <Widget>[
      PanelText('$seats Бүртгэл админаар баталгаажна.'),
      if (_actionError != null) ...[const SizedBox(height: 12), FormAlert(_actionError!)],
    ];

    // Идэвхтэй бүртгэл (хүлээгдэж буй, баталгаажсан)
    if (reg != null && reg.active) {
      final canCancel = a.date.compareTo(ubToday()) >= 0;
      children.addAll([
        StatusBox(
          tone: reg.status == 'approved' ? Tone.green : Tone.gold,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text.rich(
                TextSpan(
                  children: [
                    const TextSpan(text: 'Таны бүртгэл: '),
                    TextSpan(
                      text: regStatusLabel(reg.status),
                      style: const TextStyle(fontWeight: FontWeight.w900),
                    ),
                  ],
                ),
              ),
              if (reg.status == 'pending') const Text('Админ хянаж баталсны дараа энд мэдэгдэнэ.'),
              if (reg.teamName.isNotEmpty) ...[const SizedBox(height: 6), _TeamSummary(reg: reg)],
            ],
          ),
        ),
        if (canCancel) AppButton('Бүртгэл цуцлах', onPressed: () => _cancel(reg), style: BtnStyle.light, full: true, busy: _busy, arrow: false),
      ]);
      return Panel(title: 'Оролцох', children: children);
    }

    if (reg != null && reg.status == 'rejected') {
      children.add(
        StatusBox(
          tone: Tone.red,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text.rich(
                TextSpan(
                  children: [
                    TextSpan(text: 'Таны бүртгэл: '),
                    TextSpan(
                      text: 'Татгалзсан',
                      style: TextStyle(fontWeight: FontWeight.w900),
                    ),
                  ],
                ),
              ),
              if (reg.adminNote.isNotEmpty) Text('Админы тайлбар: ${reg.adminNote}'),
              if (a.registrationOpen) const Text('Та дахин хүсэлт илгээж болно.'),
            ],
          ),
        ),
      );
    }

    final again = reg != null && reg.status == 'rejected';
    String label = again ? 'Дахин хүсэлт илгээх' : (a.isTeam ? 'Багаа бүртгүүлэх' : 'Оролцох хүсэлт илгээх');
    VoidCallback? onPressed;
    if (!a.registrationOpen) {
      label = 'Бүртгэл хаагдсан';
    } else if (a.isFull) {
      label = 'Суудал дүүрсэн';
    } else if (!app.loggedIn) {
      onPressed = _login;
    } else if (member == null) {
      // /me ачаалж байна эсвэл алдаа: товчийг түр хаана
    } else if (!member.approved) {
      children.add(StatusBox.text(memberBlockedReason(member), tone: member.rejected ? Tone.red : Tone.gold));
    } else {
      onPressed = () => _register(a);
    }
    if (!app.loggedIn && a.registrationOpen && !a.isFull) {
      children.add(const StatusBox(child: Text('Бүртгүүлэхийн тулд эхлээд нэвтэрнэ үү. Нэвтэрсний дараа энэ хуудас руу буцаж ирнэ.')));
    }
    children.add(AppButton(label, onPressed: onPressed, full: true, busy: _busy, arrow: onPressed != null));
    return Panel(title: 'Оролцох', children: children);
  }
}

class _FactsGrid extends StatelessWidget {
  final List<(String, String)> facts;
  const _FactsGrid({required this.facts});

  @override
  Widget build(BuildContext context) {
    Widget fact((String, String) f) => Container(
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: C.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(f.$1, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w900, height: 1.35)),
          const SizedBox(height: 7),
          Text(f.$2, style: const TextStyle(fontSize: 10, color: Color(0xFF9AA8B0))),
        ],
      ),
    );
    return Column(
      children: [
        for (var i = 0; i < facts.length; i += 2)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Expanded(child: fact(facts[i])),
                  const SizedBox(width: 8),
                  Expanded(child: i + 1 < facts.length ? fact(facts[i + 1]) : const SizedBox()),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

class _TeamSummary extends StatelessWidget {
  final Registration reg;
  const _TeamSummary({required this.reg});

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text('Баг: ${reg.teamName}', style: const TextStyle(fontWeight: FontWeight.w900)),
      for (final (i, p) in reg.players.indexed)
        Text('${i + 1}. ${p.name}${i == 0 ? ' (ахлагч)' : ''}${p.gameId.isNotEmpty ? ' · ID ${p.gameId}' : ''}'),
    ],
  );
}

/// Багийн бүртгэл: багийн нэр, яг teamSize тоглогч. 1-р тоглогч үргэлж ахлагч = гишүүн өөрөө.
class TeamFormScreen extends StatefulWidget {
  final Activity activity;
  const TeamFormScreen({super.key, required this.activity});

  @override
  State<TeamFormScreen> createState() => _TeamFormScreenState();
}

class _TeamFormScreenState extends State<TeamFormScreen> {
  final _team = TextEditingController();
  late final List<TextEditingController> _names;
  late final List<TextEditingController> _ids;
  bool _busy = false;
  String? _error;

  int get _size => widget.activity.teamSize ?? 2;

  @override
  void initState() {
    super.initState();
    _names = List.generate(_size, (_) => TextEditingController());
    _ids = List.generate(_size, (_) => TextEditingController());
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final me = AppScope.read(context).member;
    if (me != null && _names.first.text.isEmpty) _names.first.text = me.name;
  }

  @override
  void dispose() {
    for (final c in [_team, ..._names, ..._ids]) {
      c.dispose();
    }
    super.dispose();
  }

  String? _validate() {
    if (_team.text.trim().isEmpty) return 'Багийн нэрээ оруулна уу.';
    for (var i = 0; i < _size; i++) {
      if (_names[i].text.trim().isEmpty) return '${i + 1}-р тоглогчийн нэрийг оруулна уу.';
    }
    return null;
  }

  Future<void> _submit() async {
    if (_busy) return;
    final problem = _validate();
    if (problem != null) return setState(() => _error = problem);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await AppScope.read(context).api.post('/registrations', {
        'activityId': widget.activity.id,
        'teamName': _team.text.trim(),
        'players': [for (var i = 0; i < _size; i++) Player(_names[i].text.trim(), _ids[i].text.trim()).toJson()],
      });
      if (mounted) Navigator.of(context).pop(true);
    } on ApiException catch (e) {
      // Маягтын агуулга хэвээр үлдэнэ
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final a = widget.activity;
    return AppPage(
      backLabel: 'Буцах',
      children: [
        const Eyebrow('Багаар бүртгүүлэх'),
        const SizedBox(height: 6),
        PageTitle(a.title),
        StatusBox.text('Ахлагчийг оруулаад яг $_size тоглогч бүртгэнэ. 1-р тоглогч нь ахлагч буюу та өөрөө байна. Тоглоомын ID заавал биш.'),
        Panel(
          margin: const EdgeInsets.only(top: 4, bottom: 14),
          children: [
            if (_error != null) FormAlert(_error!),
            AppField(label: 'Багийн нэр', controller: _team, required: true, maxLength: 100, hint: 'Жишээ: Замчид', action: TextInputAction.next),
            for (var i = 0; i < _size; i++) ...[
              Padding(
                padding: const EdgeInsets.only(top: 4, bottom: 10),
                child: Row(
                  children: [
                    Text('${i + 1}-р тоглогч', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900)),
                    if (i == 0) ...[const SizedBox(width: 8), const Pill('Ахлагч', tone: Tone.gold)],
                  ],
                ),
              ),
              AppField(
                label: 'Нэр',
                controller: _names[i],
                required: true,
                maxLength: 100,
                readOnly: i == 0,
                help: i == 0 ? 'Ахлагч нь таны гишүүний нэр.' : null,
                action: TextInputAction.next,
              ),
              AppField(
                label: 'Тоглоомын ID',
                optionalNote: 'заавал биш',
                controller: _ids[i],
                maxLength: 100,
                action: i == _size - 1 ? TextInputAction.done : TextInputAction.next,
              ),
            ],
            AppButton('Хүсэлт илгээх', onPressed: _submit, full: true, busy: _busy),
          ],
        ),
      ],
    );
  }
}
