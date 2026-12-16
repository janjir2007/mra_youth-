import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../api.dart';
import '../models.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';

final _digits = FilteringTextInputFormatter.digitsOnly;

/// Нэвтрэх / Бүртгүүлэх. "Миний" таб дээр, эсвэл арга хэмжээнээс нээгдэнэ ([fromActivity]):
/// амжилттай бол тэр арга хэмжээ рүү буцна (pop(true)).
class AuthScreen extends StatefulWidget {
  final bool fromActivity;
  const AuthScreen({super.key, this.fromActivity = false});

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  bool _signup = false;
  final _scroll = ScrollController();

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  void _setMode(bool signup) {
    setState(() => _signup = signup);
    if (_scroll.hasClients) _scroll.jumpTo(0);
  }

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    // Арга хэмжээнээс ирээд бүртгүүлсэн: баталгаажуулалтын мэдээг энд харуулна
    if (widget.fromActivity && app.loggedIn && app.member != null && app.welcome) {
      return AppPage(
        children: [
          SignupSuccess(
            member: app.member!,
            buttonLabel: 'Арга хэмжээ рүү буцах',
            onDone: () {
              app.welcome = false;
              Navigator.of(context).pop(true);
            },
          ),
        ],
      );
    }
    return AppPage(
      controller: _scroll,
      backLabel: widget.fromActivity ? 'Буцах' : null,
      children: [
        if (_signup)
          _SignupForm(onLogin: () => _setMode(false), scroll: _scroll)
        else ...[
          if (widget.fromActivity) StatusBox.text('Бүртгүүлэхийн тулд нэвтэрнэ үү. Нэвтэрсний дараа арга хэмжээ рүү тань буцаана.'),
          const _LoginHero(),
          _AuthSwitch(signup: false, onChanged: _setMode),
          _LoginForm(
            onDone: () {
              if (widget.fromActivity) Navigator.of(context).pop(true);
            },
          ),
          _ViewLogin(question: 'Шинэ хэрэглэгч үү?', action: 'Бүртгүүлэх', onTap: () => _setMode(true)),
        ],
      ],
    );
  }
}

class _LoginHero extends StatelessWidget {
  const _LoginHero();

  @override
  Widget build(BuildContext context) => _HeroBox(
    colors: const [Color(0xFF0C2932), Color(0xFF235A5C)],
    children: const [
      Eyebrow('ROAD YOUTH · ГИШҮҮНИЙ ХЭСЭГ'),
      SizedBox(height: 12),
      Text(
        'Сайн байна уу,\nзамчин залуу?',
        style: TextStyle(fontSize: 27, height: 1.1, fontWeight: FontWeight.w900, color: Colors.white),
      ),
      SizedBox(height: 8),
      Text(
        'Нэвтэрч гишүүний карт, практик хөтөлбөрийн бүртгэл, хөнгөлөлтөө удирдаарай.',
        style: TextStyle(fontSize: 12, height: 1.65, color: Color(0xFFCFDEE0)),
      ),
    ],
  );
}

/// .login-hero / .reg-hero: бараан градиент, баруун дээд буланд цагираг
class _HeroBox extends StatelessWidget {
  final List<Color> colors;
  final List<Widget> children;
  const _HeroBox({required this.colors, required this.children});

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    margin: const EdgeInsets.only(bottom: 16),
    decoration: BoxDecoration(
      borderRadius: BorderRadius.circular(23),
      gradient: LinearGradient(colors: colors, begin: Alignment.topLeft, end: Alignment.bottomRight),
    ),
    clipBehavior: Clip.antiAlias,
    child: Stack(
      children: [
        Positioned(
          right: -70,
          top: -75,
          child: Container(
            width: 200,
            height: 200,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              border: Border.all(color: const Color(0x13FFFFFF), width: 24),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.all(21),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: children),
        ),
      ],
    ),
  );
}

class _AuthSwitch extends StatelessWidget {
  final bool signup;
  final ValueChanged<bool> onChanged;
  const _AuthSwitch({required this.signup, required this.onChanged});

  @override
  Widget build(BuildContext context) {
    Widget item(String label, bool value) => Expanded(
      child: Semantics(
        selected: signup == value,
        button: true,
        child: Material(
          color: signup == value ? Colors.white : Colors.transparent,
          borderRadius: BorderRadius.circular(11),
          elevation: 0,
          shadowColor: Colors.transparent,
          child: InkWell(
            borderRadius: BorderRadius.circular(11),
            onTap: () => onChanged(value),
            child: Container(
              constraints: const BoxConstraints(minHeight: 42),
              alignment: Alignment.center,
              decoration: signup == value
                  ? BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(11),
                      boxShadow: const [BoxShadow(color: Color(0x1A152A30), blurRadius: 9, offset: Offset(0, 2))],
                    )
                  : null,
              child: Text(
                label,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w900,
                  color: signup == value ? const Color(0xFF283B45) : const Color(0xFF93A1A5),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(color: const Color(0xFFEAF0F1), borderRadius: BorderRadius.circular(14)),
      child: Row(children: [item('Нэвтрэх', false), const SizedBox(width: 4), item('Бүртгүүлэх', true)]),
    );
  }
}

class _ViewLogin extends StatelessWidget {
  final String question;
  final String action;
  final VoidCallback onTap;
  const _ViewLogin({required this.question, required this.action, required this.onTap});

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 12),
    child: Wrap(
      alignment: WrapAlignment.center,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        Text(question, style: const TextStyle(fontSize: 11, color: Color(0xFF8C9BA2))),
        TextButton(
          onPressed: onTap,
          style: TextButton.styleFrom(foregroundColor: const Color(0xFF9B6F10), minimumSize: const Size(44, 40)),
          child: arrowText(action, const TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: Color(0xFF9B6F10))),
        ),
      ],
    ),
  );
}

class _LoginForm extends StatefulWidget {
  final VoidCallback onDone;
  const _LoginForm({required this.onDone});

  @override
  State<_LoginForm> createState() => _LoginFormState();
}

class _LoginFormState extends State<_LoginForm> {
  final _phone = TextEditingController();
  final _pin = TextEditingController();
  final _pinFocus = FocusNode();
  bool _busy = false;
  bool _showPin = false;
  String? _error;
  bool _warn = false;

  @override
  void dispose() {
    _phone.dispose();
    _pin.dispose();
    _pinFocus.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy) return;
    final phone = _phone.text.trim(), pin = _pin.text;
    String? problem;
    if (!RegExp(r'^\d{8}$').hasMatch(phone)) {
      problem = 'Утасны дугаар 8 оронтой байх ёстой.';
    } else if (!RegExp(r'^\d{6}$').hasMatch(pin)) {
      problem = 'PIN код яг 6 цифртэй байна.';
    }
    if (problem != null) {
      return setState(() {
        _error = problem;
        _warn = false;
      });
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    final app = AppScope.read(context);
    try {
      await app.login(phone, pin);
      app.showMessage('Амжилттай нэвтэрлээ.');
      widget.onDone();
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _error = e.message;
          _warn = e.status == 429;
        });
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _forgot() {
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('PIN мартсан уу?'),
        content: const Text(
          'PIN-г SMS-ээр сэргээх боломжгүй. МЗЗХ-ийн админ таны бүртгэлийг шалгаад шинэ PIN тохируулж өгнө. '
          'Холбооны админд биечлэн эсвэл албан ёсны сувгаар нь хандаарай.\n\nШинэ PIN авсныхаа дараа апп дотроос PIN-ээ сольж болно.',
        ),
        actions: [
          FilledButton(
            onPressed: () => Navigator.pop(ctx),
            style: FilledButton.styleFrom(backgroundColor: C.navy),
            child: const Text('Ойлголоо'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return AutofillGroup(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (_error != null) FormAlert(_error!, warn: _warn),
          AppField(
            label: 'Утасны дугаар',
            controller: _phone,
            hint: '8 оронтой утас',
            keyboardType: TextInputType.phone,
            formatters: [_digits],
            maxLength: 8,
            action: TextInputAction.next,
            autofill: const [AutofillHints.telephoneNumberNational],
            onSubmitted: (_) => _pinFocus.requestFocus(),
          ),
          AppField(
            label: '6 оронтой PIN',
            controller: _pin,
            focusNode: _pinFocus,
            hint: '••••••',
            keyboardType: TextInputType.number,
            formatters: [_digits],
            maxLength: 6,
            obscure: !_showPin,
            letterSpaced: true,
            action: TextInputAction.done,
            autofill: const [AutofillHints.password],
            onSubmitted: (_) => _submit(),
            suffix: ShowPinButton(shown: _showPin, onTap: () => setState(() => _showPin = !_showPin)),
          ),
          AppButton('Нэвтрэх', onPressed: _submit, full: true, busy: _busy),
          Align(
            child: TextButton(
              onPressed: _forgot,
              style: TextButton.styleFrom(foregroundColor: C.muted, minimumSize: const Size(44, 40)),
              child: const Text('PIN мартсан уу?', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
            ),
          ),
        ],
      ),
    );
  }
}

/// 3 алхамтай бүртгэл (HTML-ийн шалгалттай ижил)
class _SignupForm extends StatefulWidget {
  final VoidCallback onLogin;
  final ScrollController scroll;
  const _SignupForm({required this.onLogin, required this.scroll});

  @override
  State<_SignupForm> createState() => _SignupFormState();
}

class _SignupFormState extends State<_SignupForm> {
  int _step = 0;
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _role = TextEditingController();
  final _company = TextEditingController();
  final _city = TextEditingController();
  final _pin = TextEditingController();
  final _pin2 = TextEditingController();
  final _cityFocus = FocusNode();
  bool _agree = false;
  bool _show1 = false, _show2 = false;
  bool _busy = false;
  String? _error;
  bool _warn = false;

  static const _titles = ['Таны тухай', 'Таны мэргэжил', 'PIN ба баталгаажуулалт'];
  static const _subtitles = ['Бид таныг таньж мэдье', 'Мэргэжлийн хүрээллээ холбоё', 'Бүртгэлээ дуусгах сүүлийн алхам'];
  static const _icons = [Icons.edit_outlined, Icons.work_outline_rounded, Icons.lock_outline_rounded];
  static const _roles = ['Замын инженер', 'Замчин', 'Оператор', 'Оюутан'];
  static const _cities = ['Улаанбаатар', 'Эрдэнэт', 'Дархан', 'Өмнөговь', 'Хөвсгөл'];

  @override
  void dispose() {
    for (final c in [_name, _phone, _role, _company, _city, _pin, _pin2]) {
      c.dispose();
    }
    _cityFocus.dispose();
    super.dispose();
  }

  String? _validate(int step) {
    if (step == 0) {
      if (_name.text.trim().length < 3) return 'Овог, нэрээ 3-аас доошгүй тэмдэгтээр бичээрэй.';
      if (!RegExp(r'^\d{8}$').hasMatch(_phone.text)) return 'Утасны дугаар 8 оронтой байх ёстой.';
    }
    if (step == 1) {
      if (_role.text.trim().isEmpty) return 'Мэргэжил эсвэл чиглэлээ оруулна уу.';
      if (_city.text.trim().isEmpty) return 'Хот эсвэл аймгаа оруулна уу.';
    }
    if (step == 2) {
      if (!RegExp(r'^\d{6}$').hasMatch(_pin.text)) return 'PIN код яг 6 цифртэй байна.';
      if (_pin.text != _pin2.text) return 'Хоёр PIN код хоорондоо таарахгүй байна.';
      if (!_agree) return 'Мэдээллээ үнэн зөв гэдгийг баталгаажуулна уу.';
    }
    return null;
  }

  void _top() {
    if (widget.scroll.hasClients) widget.scroll.animateTo(0, duration: const Duration(milliseconds: 200), curve: Curves.easeOut);
  }

  void _next() {
    final problem = _validate(_step);
    setState(() {
      _error = problem;
      _warn = false;
      if (problem == null) _step++;
    });
    _top();
  }

  void _back() {
    setState(() {
      _error = null;
      _step--;
    });
    _top();
  }

  Future<void> _submit() async {
    if (_busy) return;
    final problem = _validate(2);
    if (problem != null) {
      setState(() => _error = problem);
      return _top();
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    final app = AppScope.read(context);
    try {
      await app.signup({
        'name': _name.text.trim(),
        'phone': _phone.text,
        'role': _role.text.trim(),
        'company': _company.text.trim(),
        'city': _city.text.trim(),
        'pin': _pin.text,
      });
      app.welcome = true;
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _warn = e.status == 429;
        // Утас давхардсан бол утасны алхам руу буцна
        if (e.status == 409) _step = 0;
      });
      _top();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final step = _step;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _HeroBox(
          colors: const [Color(0xFF132C36), Color(0xFF19474C), Color(0xFF316C69)],
          children: [
            Row(
              children: [
                const Expanded(child: Eyebrow('ROAD YOUTH · НЭГДЭЖ ХӨГЖЬЕ', color: Color(0xFFFFDC87), size: 9)),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 7),
                  decoration: BoxDecoration(
                    color: const Color(0x15FFFFFF),
                    border: Border.all(color: const Color(0x3BFFFFFF)),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: const Text('01 — 03', style: TextStyle(fontSize: 9, color: Color(0xFFECF6F2), letterSpacing: .4)),
                ),
              ],
            ),
            const SizedBox(height: 17),
            Text(
              'Шинэ замнал\nэндээс эхэлнэ.',
              style: TextStyle(
                fontSize: MediaQuery.sizeOf(context).width <= 380 ? 22 : 25,
                height: 1.14,
                letterSpacing: -.9,
                fontWeight: FontWeight.w900,
                color: Colors.white,
              ),
            ),
            const SizedBox(height: 7),
            Text(
              '${step == 0 ? 'Нэг алхмаар илүү ойр.' : 'Хамтдаа хөгжих замнал эхэллээ.'} Мэргэжлийн хүмүүстэй холбогдож, хөгжих боломжоо нээгээрэй.',
              style: const TextStyle(fontSize: 11, height: 1.6, color: Color(0xFFCADEDA)),
            ),
          ],
        ),
        Semantics(
          label: 'Бүртгэлийн явц: ${step + 1}/3',
          child: Padding(
            padding: const EdgeInsets.only(bottom: 15),
            child: Row(
              children: [
                for (var i = 0; i < 3; i++) ...[
                  if (i > 0) const SizedBox(width: 7),
                  Expanded(
                    child: Row(
                      children: [
                        Text(
                          '${i + 1}/3',
                          style: TextStyle(
                            fontSize: 9,
                            fontWeight: FontWeight.w800,
                            color: i == step ? const Color(0xFFB48112) : const Color(0xFFA0AEB2),
                          ),
                        ),
                        const SizedBox(width: 7),
                        Expanded(
                          child: Container(
                            height: 5,
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(50),
                              color: const Color(0xFFE5E9E9),
                              gradient: i <= step ? const LinearGradient(colors: [Color(0xFFEAAE24), Color(0xFFFFCD52)]) : null,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
        Container(
          padding: const EdgeInsets.fromLTRB(18, 19, 18, 18),
          decoration: BoxDecoration(
            color: Colors.white,
            border: Border.all(color: const Color(0xFFE7EBED)),
            borderRadius: BorderRadius.circular(23),
            boxShadow: const [BoxShadow(color: Color(0x0B1B3433), blurRadius: 35, offset: Offset(0, 13))],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.only(bottom: 19),
                child: Row(
                  children: [
                    Container(
                      width: 48,
                      height: 48,
                      decoration: BoxDecoration(color: const Color(0xFFFFF0C8), borderRadius: BorderRadius.circular(16)),
                      child: Icon(_icons[step], color: const Color(0xFF99711B)),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Eyebrow('Алхам ${(step + 1).toString().padLeft(2, '0')} / 03'),
                          const SizedBox(height: 2),
                          Semantics(
                            header: true,
                            child: Text(
                              _titles[step],
                              style: const TextStyle(fontSize: 18, height: 1.2, letterSpacing: -.4, fontWeight: FontWeight.w900),
                            ),
                          ),
                          const SizedBox(height: 5),
                          Text(_subtitles[step], style: const TextStyle(fontSize: 11, height: 1.5, color: Color(0xFF8B9BA3))),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              if (_error != null) FormAlert(_error!, warn: _warn),
              ..._fields(step),
              Row(
                children: [
                  if (step > 0) ...[
                    SizedBox(
                      width: 93,
                      child: AppButton('Буцах', onPressed: _busy ? null : _back, style: BtnStyle.light, arrow: false, icon: Icons.arrow_back_rounded),
                    ),
                    const SizedBox(width: 9),
                  ],
                  Expanded(
                    child: step < 2
                        ? AppButton('Үргэлжлүүлэх', onPressed: _next, full: true)
                        : AppButton('Бүртгэл үүсгэх', onPressed: _submit, full: true, busy: _busy, arrow: false, icon: Icons.check_rounded),
                  ),
                ],
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.only(top: 13),
          child: Row(
            children: [
              for (final (i, (icon, label)) in const [
                (Icons.groups_outlined, 'Холболт'),
                (Icons.menu_book_outlined, 'Практик'),
                (Icons.workspace_premium_outlined, 'Гишүүнчлэл'),
              ].indexed) ...[
                if (i > 0) const SizedBox(width: 7),
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 9),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      border: Border.all(color: const Color(0xFFEDF0F1)),
                      borderRadius: BorderRadius.circular(13),
                    ),
                    child: Column(
                      children: [
                        Icon(icon, size: 17, color: const Color(0xFF2C5A5A)),
                        const SizedBox(height: 4),
                        Text(
                          label,
                          style: const TextStyle(fontSize: 9, fontWeight: FontWeight.w800, color: Color(0xFF71858A)),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
        _ViewLogin(question: 'Бүртгэлтэй юу?', action: 'Нэвтрэх', onTap: widget.onLogin),
        const Padding(
          padding: EdgeInsets.fromLTRB(20, 2, 20, 4),
          child: Text(
            'Бүртгэлийг МЗЗХ-ийн админ хянаж батална. PIN кодоо хэнд ч бүү хэлээрэй.',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 10, height: 1.65, color: Color(0xFF9BA8AC)),
          ),
        ),
      ],
    );
  }

  List<Widget> _fields(int step) {
    if (step == 0) {
      return [
        AppField(
          label: 'Овог, нэр',
          controller: _name,
          required: true,
          hint: 'Жишээ: Д. Наран',
          maxLength: 60,
          action: TextInputAction.next,
          autofill: const [AutofillHints.name],
        ),
        AppField(
          label: 'Утасны дугаар',
          controller: _phone,
          required: true,
          hint: '8 оронтой дугаар',
          keyboardType: TextInputType.phone,
          formatters: [_digits],
          maxLength: 8,
          help: 'Энэ дугаараар дараа нь нэвтрэх боломжтой.',
          action: TextInputAction.done,
          onSubmitted: (_) => _next(),
          autofill: const [AutofillHints.telephoneNumberNational],
          prefix: Container(
            margin: const EdgeInsets.only(left: 11, right: 8),
            padding: const EdgeInsets.all(9),
            decoration: BoxDecoration(color: const Color(0xFFEFF3F5), borderRadius: BorderRadius.circular(10)),
            child: const Text(
              '+976',
              style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900, color: Color(0xFF506671)),
            ),
          ),
        ),
      ];
    }
    if (step == 1) {
      return [
        AppField(
          label: 'Мэргэжил / чиглэл',
          controller: _role,
          required: true,
          hint: 'Инженер, замчин, оператор...',
          maxLength: 70,
          action: TextInputAction.next,
        ),
        Padding(
          padding: const EdgeInsets.only(bottom: 15),
          child: Wrap(
            spacing: 7,
            runSpacing: 7,
            children: [
              for (final r in _roles)
                Semantics(
                  selected: _role.text == r,
                  button: true,
                  child: Material(
                    color: _role.text == r ? const Color(0xFFFFF1C9) : const Color(0xFFF6F8F9),
                    shape: StadiumBorder(side: BorderSide(color: _role.text == r ? const Color(0xFFF5D581) : const Color(0xFFE4EAED))),
                    child: InkWell(
                      customBorder: const StadiumBorder(),
                      onTap: () => setState(() => _role.text = r),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 9),
                        child: Text(
                          r,
                          style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.w800,
                            color: _role.text == r ? const Color(0xFF785400) : const Color(0xFF586D77),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
        AppField(
          label: 'Байгууллага',
          optionalNote: 'заавал биш',
          controller: _company,
          hint: 'Ажилладаг компани, сургууль',
          maxLength: 80,
          action: TextInputAction.next,
        ),
        AppField(
          label: 'Хот / аймаг',
          controller: _city,
          focusNode: _cityFocus,
          required: true,
          hint: 'Жишээ: Улаанбаатар',
          maxLength: 60,
          action: TextInputAction.done,
          onSubmitted: (_) => _next(),
        ),
        Padding(
          padding: const EdgeInsets.only(bottom: 15),
          child: Wrap(
            spacing: 7,
            runSpacing: 7,
            children: [
              for (final c in _cities)
                ActionChip(
                  label: Text(
                    c,
                    style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: Color(0xFF586D77)),
                  ),
                  backgroundColor: const Color(0xFFF6F8F9),
                  side: const BorderSide(color: Color(0xFFE4EAED)),
                  shape: const StadiumBorder(),
                  visualDensity: VisualDensity.compact,
                  onPressed: () => setState(() => _city.text = c),
                ),
            ],
          ),
        ),
      ];
    }
    return [
      AppField(
        label: '6 оронтой PIN',
        controller: _pin,
        required: true,
        hint: '••••••',
        keyboardType: TextInputType.number,
        formatters: [_digits],
        maxLength: 6,
        obscure: !_show1,
        letterSpaced: true,
        help: 'Дахин нэвтрэхдээ ашиглах 6 оронтой код.',
        action: TextInputAction.next,
        autofill: const [AutofillHints.newPassword],
        suffix: ShowPinButton(shown: _show1, onTap: () => setState(() => _show1 = !_show1)),
      ),
      AppField(
        label: 'PIN код давтах',
        controller: _pin2,
        required: true,
        hint: '••••••',
        keyboardType: TextInputType.number,
        formatters: [_digits],
        maxLength: 6,
        obscure: !_show2,
        letterSpaced: true,
        action: TextInputAction.done,
        suffix: ShowPinButton(shown: _show2, onTap: () => setState(() => _show2 = !_show2)),
      ),
      Padding(
        padding: const EdgeInsets.only(top: 0, bottom: 16),
        child: Material(
          color: const Color(0xFFF6F8F8),
          borderRadius: BorderRadius.circular(13),
          child: CheckboxListTile(
            value: _agree,
            onChanged: (v) => setState(() => _agree = v ?? false),
            controlAffinity: ListTileControlAffinity.leading,
            activeColor: const Color(0xFFBF8A16),
            dense: true,
            contentPadding: const EdgeInsets.symmetric(horizontal: 6),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(13)),
            title: const Text('Миний оруулсан мэдээлэл үнэн зөв болно.', style: TextStyle(fontSize: 11, height: 1.5, color: Color(0xFF61747E))),
          ),
        ),
      ),
    ];
  }
}

/// .reg-success: бүртгэл үүссэний дараах мэдээ
class SignupSuccess extends StatelessWidget {
  final Member member;
  final String buttonLabel;
  final VoidCallback onDone;
  const SignupSuccess({super.key, required this.member, required this.onDone, this.buttonLabel = 'Миний профайл руу орох'});

  @override
  Widget build(BuildContext context) {
    Widget line(String k, String v, {Color? color}) => Container(
      padding: const EdgeInsets.symmetric(vertical: 9),
      decoration: const BoxDecoration(
        border: Border(bottom: BorderSide(color: Color(0xFFE8EEEF))),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(k, style: const TextStyle(fontSize: 11, color: Color(0xFF85959C))),
          const SizedBox(width: 14),
          Expanded(
            child: Text(
              v,
              textAlign: TextAlign.right,
              style: TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: color ?? const Color(0xFF354A54)),
            ),
          ),
        ],
      ),
    );
    return Container(
      margin: const EdgeInsets.only(top: 12),
      padding: const EdgeInsets.fromLTRB(18, 23, 18, 23),
      decoration: BoxDecoration(
        color: Colors.white,
        border: Border.all(color: const Color(0xFFE6EBEC)),
        borderRadius: BorderRadius.circular(25),
        boxShadow: const [BoxShadow(color: Color(0x0C1E4246), blurRadius: 40, offset: Offset(0, 14))],
      ),
      child: Column(
        children: [
          Container(
            width: 76,
            height: 76,
            margin: const EdgeInsets.only(bottom: 16),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(24),
              gradient: const LinearGradient(colors: [Color(0xFFD8F4E8), Color(0xFFE6F9EE)], begin: Alignment.topLeft, end: Alignment.bottomRight),
            ),
            child: const Icon(Icons.check_rounded, size: 39, color: Color(0xFF1D8863)),
          ),
          const Eyebrow('ROAD YOUTH · ТАВТАЙ МОРИЛ'),
          const SizedBox(height: 8),
          Semantics(
            header: true,
            child: Text(
              'Тавтай морил,\n${member.name}!',
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 23, height: 1.2, fontWeight: FontWeight.w900, color: Color(0xFF213740)),
            ),
          ),
          const SizedBox(height: 9),
          const Text(
            'Таны бүртгэл амжилттай үүслээ. Одоо МЗЗХ-ийн админ баталгаажуулалтыг хүлээж байна.',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 12, height: 1.75, color: Color(0xFF83969C)),
          ),
          const SizedBox(height: 19),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 5),
            margin: const EdgeInsets.only(bottom: 19),
            decoration: BoxDecoration(
              color: const Color(0xFFF6F9F9),
              border: Border.all(color: const Color(0xFFE8EEEF)),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Column(
              children: [
                line('Овог, нэр', member.name),
                line('Утас', '+976 ${member.phone}'),
                line('Мэргэжил', member.role),
                line('Төлөв', 'Хүлээгдэж байна', color: const Color(0xFFA0781D)),
              ],
            ),
          ),
          Container(
            width: double.infinity,
            margin: const EdgeInsets.only(bottom: 14),
            padding: const EdgeInsets.all(15),
            decoration: BoxDecoration(
              color: const Color(0xFFFFF8E5),
              border: Border.all(color: const Color(0xFFF1E2B7)),
              borderRadius: BorderRadius.circular(17),
            ),
            child: const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Дараагийн алхам', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900)),
                SizedBox(height: 5),
                Text(
                  'Админ хүсэлтийг хянаж баталсны дараа гишүүний дугаар, BASIC / PLUS / GOLD статус олгоно.',
                  style: TextStyle(fontSize: 10, height: 1.5, color: Color(0xFF9E8550)),
                ),
              ],
            ),
          ),
          AppButton(buttonLabel, onPressed: onDone, full: true),
        ],
      ),
    );
  }
}
