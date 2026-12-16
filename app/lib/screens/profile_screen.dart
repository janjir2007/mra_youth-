import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../api.dart';
import '../dates.dart';
import '../labels.dart';
import '../models.dart';
import '../state.dart';
import '../widgets/activity_widgets.dart';
import '../widgets/ui.dart';
import 'activity_screen.dart';
import 'auth_screen.dart';
import 'info_screens.dart';
import 'shell.dart';

final _digits = FilteringTextInputFormatter.digitsOnly;

/// "Миний" таб: зочинд нэвтрэх / бүртгүүлэх, гишүүнд карт, төлөв, боломжууд.
class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    if (!app.loggedIn) return const AuthScreen();
    final m = app.member;
    if (m == null) {
      return AppPage(
        onRefresh: app.refreshMe,
        children: [
          if (app.meError != null) ErrorView(error: app.meError!, onRetry: app.refreshMe) else const LoadingView(),
          const SizedBox(height: 16),
          AppButton('Гарах', onPressed: () => app.logout(), style: BtnStyle.light, full: true, arrow: false),
        ],
      );
    }
    if (app.welcome) {
      return AppPage(
        children: [
          SignupSuccess(
            member: m,
            onDone: () {
              app.welcome = false;
              app.refreshMe();
            },
          ),
        ],
      );
    }
    return AppPage(
      onRefresh: app.refreshMe,
      children: [
        MemberPass(member: m),
        TapCard(
          margin: const EdgeInsets.symmetric(vertical: 13),
          radius: 19,
          shadow: true,
          child: Row(
            children: [
              Avatar(m.name),
              const SizedBox(width: 11),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(m.name, style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 13)),
                    const SizedBox(height: 2),
                    Text(
                      [m.role, m.city].where((s) => s.isNotEmpty).join(' · '),
                      style: const TextStyle(fontSize: 11, height: 1.65, color: Color(0xFF7C8C95)),
                    ),
                    const SizedBox(height: 4),
                    Pill(
                      memberStatusLabels[m.status] ?? m.status,
                      tone: m.approved ? Tone.green : (m.rejected ? Tone.red : Tone.gold),
                      icon: m.approved ? Icons.check_rounded : (m.rejected ? Icons.close_rounded : Icons.hourglass_top_rounded),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              AppButton(
                'Гарах',
                onPressed: () => app.logout(message: 'Системээс гарлаа.'),
                style: BtnStyle.light,
                small: true,
                arrow: false,
              ),
            ],
          ),
        ),
        if (m.pending)
          StatusBox.text(
            'Таны гишүүнчлэлийн хүсэлтийг МЗЗХ-ийн админ хянаж байна. Батлагдсаны дараа гишүүний дугаар олгогдож, '
            'сургалт, арга хэмжээнд бүртгүүлэх боломжтой болно. Энэ хуудсыг доош татаж шинэчилж болно.',
          ),
        if (m.rejected)
          StatusBox.text(
            'Таны гишүүнчлэлийн хүсэлтээс татгалзсан байна. Арга хэмжээнд бүртгүүлэх боломжгүй. Дэлгэрэнгүйг МЗЗХ-ийн админаас лавлана уу.',
            tone: Tone.red,
          ),
        const SectionHead('Миний боломжууд'),
        _Action('Гишүүний картуудыг үзэх', () => openPage(context, const TiersScreen())),
        _Action('Миний бүртгэлүүд', () => openPage(context, const MyRegistrationsScreen())),
        _Action('Миний хөнгөлөлт', () => openPage(context, const DiscountScreen())),
        _Action('МЗЗХ гишүүд', () => openPage(context, const MembersScreen())),
        const SectionHead('Тохиргоо'),
        _Action('Мэдээлэл засах', () => openPage(context, const EditProfileScreen()), icon: Icons.edit_outlined),
        _Action('PIN солих', () => openPage(context, const ChangePinScreen()), icon: Icons.lock_outline_rounded),
        _Action('Бүртгэл устгах', () => openPage(context, const DeleteAccountScreen()), icon: Icons.delete_outline_rounded, danger: true),
      ],
    );
  }
}

/// .profile-actions button
class _Action extends StatelessWidget {
  final String label;
  final VoidCallback onTap;
  final IconData? icon;
  final bool danger;
  const _Action(this.label, this.onTap, {this.icon, this.danger = false});

  @override
  Widget build(BuildContext context) {
    final color = danger ? const Color(0xFFB64C50) : const Color(0xFF1E3039);
    return TapCard(
      onTap: onTap,
      radius: 15,
      margin: const EdgeInsets.only(bottom: 9),
      child: Row(
        children: [
          if (icon != null) ...[Icon(icon, size: 18, color: color), const SizedBox(width: 10)],
          Expanded(
            child: Text(
              label,
              style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: color),
            ),
          ),
          const Icon(Icons.chevron_right_rounded, color: Color(0xFF8DA0AB)),
        ],
      ),
    );
  }
}

/// Гишүүний картын түвшнүүд
class TiersScreen extends StatelessWidget {
  const TiersScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final m = AppScope.of(context).member;
    const tiers = [
      (Tier.basic, 'BASIC', 'Үндсэн мэдээлэл, сургалт, арга хэмжээ, практикт бүртгүүлэх боломж.'),
      (Tier.plus, 'PLUS', 'Хамтрагч байгууллагуудын хөнгөлөлт, дижитал гишүүний карт болон нэмэлт боломж.'),
      (Tier.gold, 'GOLD / ТУЗ', 'ТУЗ, VIP гишүүдийн тусгай карт. Хамтрагчдын хөнгөлөлт, дижитал карт.'),
    ];
    return AppPage(
      backLabel: 'Миний рүү буцах',
      children: [
        const PageTitle('Гишүүний картууд'),
        for (final (tier, name, text) in tiers)
          Container(
            width: double.infinity,
            margin: const EdgeInsets.symmetric(vertical: 6),
            padding: const EdgeInsets.all(15),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(17),
              border: Border.all(color: m?.approved == true && m!.tier == tier ? const Color(0xFFF0C95A) : const Color(0xFFE5E9EE), width: 1.5),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(name, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900)),
                    ),
                    if (m?.approved == true && m!.tier == tier) const Pill('Таны карт', tone: Tone.gold),
                  ],
                ),
                const SizedBox(height: 6),
                Text(text, style: const TextStyle(fontSize: 11, height: 1.6, color: Color(0xFF7D8A90))),
              ],
            ),
          ),
        const SizedBox(height: 6),
        const Text('Картын түвшнийг МЗЗХ-ийн админ олгоно.', style: TextStyle(fontSize: 11, height: 1.6, color: Color(0xFF7C8C95))),
      ],
    );
  }
}

/// Миний бүртгэлүүд (бүх хуудсыг ачаална)
class MyRegistrationsScreen extends StatefulWidget {
  const MyRegistrationsScreen({super.key});
  @override
  State<MyRegistrationsScreen> createState() => _MyRegistrationsScreenState();
}

class _MyRegistrationsScreenState extends State<MyRegistrationsScreen> with Loadable<MyRegistrationsScreen, List<Registration>> {
  @override
  Future<List<Registration>> fetch() async {
    final app = AppScope.read(context);
    if (!app.loggedIn) return const [];
    return (await app.api.getAll('/registrations')).map(Registration.fromJson).toList();
  }

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final list = data;
    return AppPage(
      onRefresh: reload,
      backLabel: 'Миний рүү буцах',
      children: [
        const PageTitle('Миний бүртгэлүүд'),
        if (!app.loggedIn)
          const Blank('Нэвтэрсний дараа бүртгэлүүдээ харна.')
        else if (list == null)
          statusView()!
        else if (list.isEmpty)
          const Blank('Одоогоор бүртгэл байхгүй.')
        else
          for (final r in list)
            Panel(
              margin: const EdgeInsets.only(bottom: 10),
              title: r.activity?.title ?? 'Арга хэмжээ',
              children: [
                Wrap(
                  spacing: 7,
                  runSpacing: 7,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Pill(kindLabel(r.activity?.kind ?? '')),
                    Pill(regStatusLabel(r.status), tone: r.status == 'approved' ? Tone.green : (r.status == 'rejected' ? Tone.red : Tone.gold)),
                  ],
                ),
                if (r.activity != null) ...[
                  const SizedBox(height: 9),
                  PanelText(
                    [
                      dateWithWeekday(r.activity!.date),
                      if (r.activity!.time.isNotEmpty) r.activity!.time,
                      if (r.activity!.place.isNotEmpty) r.activity!.place,
                    ].join(' · '),
                  ),
                ],
                if (r.teamName.isNotEmpty) PanelText('Баг: ${r.teamName} · ${r.players.length} тоглогч'),
                if (r.status == 'rejected' && r.adminNote.isNotEmpty) StatusBox.text('Админы тайлбар: ${r.adminNote}', tone: Tone.red),
                const SizedBox(height: 10),
                AppButton(
                  'Дэлгэрэнгүй',
                  onPressed: () async {
                    await openPage(context, ActivityScreen(id: r.activityId, preview: r.activity));
                    if (mounted) await reload();
                  },
                  style: BtnStyle.light,
                  small: true,
                ),
              ],
            ),
      ],
    );
  }
}

/// Хувийн мэдээлэл засах. Утасны дугаар өөрчлөгдөхгүй (нэвтрэх нэр).
class EditProfileScreen extends StatefulWidget {
  const EditProfileScreen({super.key});
  @override
  State<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends State<EditProfileScreen> {
  final _name = TextEditingController();
  final _role = TextEditingController();
  final _company = TextEditingController();
  final _city = TextEditingController();
  bool _busy = false;
  bool _filled = false;
  String? _error;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final m = AppScope.read(context).member;
    if (!_filled && m != null) {
      _filled = true;
      _name.text = m.name;
      _role.text = m.role;
      _company.text = m.company;
      _city.text = m.city;
    }
  }

  @override
  void dispose() {
    for (final c in [_name, _role, _company, _city]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    if (_busy) return;
    String? problem;
    if (_name.text.trim().length < 3) problem = 'Овог, нэрээ 3-аас доошгүй тэмдэгтээр бичээрэй.';
    if (problem == null && _role.text.trim().isEmpty) problem = 'Мэргэжил эсвэл чиглэлээ оруулна уу.';
    if (problem == null && _city.text.trim().isEmpty) problem = 'Хот эсвэл аймгаа оруулна уу.';
    if (problem != null) return setState(() => _error = problem);
    setState(() {
      _busy = true;
      _error = null;
    });
    final app = AppScope.read(context);
    try {
      await app.updateProfile({'name': _name.text.trim(), 'role': _role.text.trim(), 'company': _company.text.trim(), 'city': _city.text.trim()});
      app.showMessage('Мэдээлэл хадгалагдлаа.');
      if (mounted) Navigator.of(context).pop();
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final m = AppScope.of(context).member;
    return AppPage(
      backLabel: 'Миний рүү буцах',
      children: [
        const PageTitle('Мэдээлэл засах'),
        Panel(
          margin: EdgeInsets.zero,
          children: [
            if (_error != null) FormAlert(_error!),
            AppField(label: 'Овог, нэр', controller: _name, required: true, maxLength: 60, action: TextInputAction.next),
            AppField(label: 'Мэргэжил / чиглэл', controller: _role, required: true, maxLength: 70, action: TextInputAction.next),
            AppField(label: 'Байгууллага', optionalNote: 'заавал биш', controller: _company, maxLength: 80, action: TextInputAction.next),
            AppField(
              label: 'Хот / аймаг',
              controller: _city,
              required: true,
              maxLength: 60,
              action: TextInputAction.done,
              onSubmitted: (_) => _save(),
            ),
            if (m != null) PanelText('Утасны дугаар (+976 ${m.phone}) нь нэвтрэх нэр тул өөрчлөгдөхгүй. Солих бол МЗЗХ-ийн админд хандана уу.'),
            const SizedBox(height: 14),
            AppButton('Хадгалах', onPressed: _save, full: true, busy: _busy, arrow: false, icon: Icons.check_rounded),
          ],
        ),
      ],
    );
  }
}

/// PIN солих. API шинэ token буцаана: хадгална, бусад төхөөрөмж гарна.
class ChangePinScreen extends StatefulWidget {
  const ChangePinScreen({super.key});
  @override
  State<ChangePinScreen> createState() => _ChangePinScreenState();
}

class _ChangePinScreenState extends State<ChangePinScreen> {
  final _current = TextEditingController();
  final _new = TextEditingController();
  final _repeat = TextEditingController();
  bool _busy = false;
  bool _show = false;
  String? _error;

  @override
  void dispose() {
    for (final c in [_current, _new, _repeat]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    if (_busy) return;
    String? problem;
    if (!RegExp(r'^\d{6}$').hasMatch(_current.text)) {
      problem = 'Одоогийн PIN-ээ оруулна уу (6 цифр).';
    } else if (!RegExp(r'^\d{6}$').hasMatch(_new.text)) {
      problem = 'Шинэ PIN код яг 6 цифртэй байна.';
    } else if (_new.text != _repeat.text) {
      problem = 'Хоёр PIN код хоорондоо таарахгүй байна.';
    }
    if (problem != null) return setState(() => _error = problem);
    setState(() {
      _busy = true;
      _error = null;
    });
    final app = AppScope.read(context);
    try {
      final message = await app.changePin(_current.text, _new.text);
      app.showMessage('$message Бусад төхөөрөмж системээс гарлаа.');
      if (mounted) Navigator.of(context).pop();
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    Widget pin(String label, TextEditingController c, TextInputAction action) => AppField(
      label: label,
      controller: c,
      required: true,
      hint: '••••••',
      keyboardType: TextInputType.number,
      formatters: [_digits],
      maxLength: 6,
      obscure: !_show,
      letterSpaced: true,
      action: action,
      onSubmitted: action == TextInputAction.done ? (_) => _save() : null,
    );
    return AppPage(
      backLabel: 'Миний рүү буцах',
      children: [
        const PageTitle('PIN солих'),
        Panel(
          margin: EdgeInsets.zero,
          children: [
            if (_error != null) FormAlert(_error!),
            pin('Одоогийн PIN', _current, TextInputAction.next),
            pin('Шинэ PIN', _new, TextInputAction.next),
            pin('Шинэ PIN давтах', _repeat, TextInputAction.done),
            CheckboxListTile(
              value: _show,
              onChanged: (v) => setState(() => _show = v ?? false),
              title: const Text('PIN харуулах', style: TextStyle(fontSize: 12)),
              controlAffinity: ListTileControlAffinity.leading,
              contentPadding: EdgeInsets.zero,
              dense: true,
            ),
            const PanelText('PIN солигдмогц бусад төхөөрөмж дээрх нэвтрэлт хаагдана. Энэ төхөөрөмж нэвтэрсэн хэвээр үлдэнэ.'),
            const SizedBox(height: 14),
            AppButton('PIN солих', onPressed: _save, full: true, busy: _busy, arrow: false, icon: Icons.lock_outline_rounded),
          ],
        ),
      ],
    );
  }
}

/// Бүртгэл устгах: PIN асууна, бүртгэлүүд хамт устна гэж анхааруулна.
class DeleteAccountScreen extends StatefulWidget {
  const DeleteAccountScreen({super.key});
  @override
  State<DeleteAccountScreen> createState() => _DeleteAccountScreenState();
}

class _DeleteAccountScreenState extends State<DeleteAccountScreen> {
  final _pin = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _pin.dispose();
    super.dispose();
  }

  Future<void> _delete() async {
    if (_busy) return;
    if (!RegExp(r'^\d{6}$').hasMatch(_pin.text)) return setState(() => _error = 'PIN-ээ оруулна уу (6 цифр).');
    final yes = await confirm(
      context,
      title: 'Бүртгэлээ устгах уу?',
      message: 'Таны гишүүнчлэл болон бүх арга хэмжээний бүртгэл бүрмөсөн устна. Буцаах боломжгүй.',
      yes: 'Устгах',
      danger: true,
    );
    if (!yes || !mounted) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    final app = AppScope.read(context);
    try {
      final message = await app.deleteAccount(_pin.text);
      app.showMessage(message);
      app.goTab(AppState.profileTab, toRoot: true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AppPage(
      backLabel: 'Миний рүү буцах',
      children: [
        const PageTitle('Бүртгэл устгах'),
        StatusBox.text(
          'Бүртгэлээ устгавал гишүүний карт, дугаар болон бүх сургалт, арга хэмжээний бүртгэл тань (хүлээгдэж буй, баталгаажсан) бүрмөсөн устна. '
          'Гишүүний дугаар дахин олгогдохгүй.',
          tone: Tone.red,
        ),
        Panel(
          margin: EdgeInsets.zero,
          children: [
            if (_error != null) FormAlert(_error!),
            AppField(
              label: 'Баталгаажуулах PIN',
              controller: _pin,
              required: true,
              hint: '••••••',
              keyboardType: TextInputType.number,
              formatters: [_digits],
              maxLength: 6,
              obscure: true,
              letterSpaced: true,
              action: TextInputAction.done,
              onSubmitted: (_) => _delete(),
            ),
            AppButton(
              'Бүртгэлээ устгах',
              onPressed: _delete,
              full: true,
              busy: _busy,
              style: BtnStyle.dark,
              arrow: false,
              icon: Icons.delete_outline_rounded,
            ),
          ],
        ),
      ],
    );
  }
}
