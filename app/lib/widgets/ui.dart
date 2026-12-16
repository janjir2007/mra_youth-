import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../api.dart';
import '../state.dart';
import '../theme.dart';

/// Нэрийн эхний үсгүүд (аватар): "Б. Тэмүүлэн" → "БТ"
String initials(String name) {
  final parts = name.split(RegExp(r'[\s.]+')).where((p) => p.isNotEmpty).toList();
  if (parts.isEmpty) return 'ЗЗ';
  final picked = parts.length == 1 ? parts : parts.sublist(parts.length - 2);
  return picked.map((p) => p.characters.first).join().toUpperCase();
}

/// Текст + сум. Noto Sans-д "→" тэмдэгт байхгүй тул дүрсээр зурна.
Widget arrowText(String text, TextStyle style, {TextAlign? align}) => Text.rich(
  TextSpan(
    children: [
      TextSpan(text: '$text '),
      WidgetSpan(
        alignment: PlaceholderAlignment.middle,
        child: Icon(Icons.arrow_forward_rounded, size: (style.fontSize ?? 12) + 2, color: style.color),
      ),
    ],
  ),
  style: style,
  textAlign: align,
);

/// .header: лого, холбооны нэр, баруун талд гишүүний дугаар эсвэл RY
class AppHeader extends StatelessWidget {
  const AppHeader({super.key});

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final badge = app.member?.memberNo?.toString() ?? 'RY';
    final narrow = MediaQuery.sizeOf(context).width <= 390;
    final logoSize = narrow ? 46.0 : 50.0;
    return Padding(
      padding: const EdgeInsets.fromLTRB(1, 8, 1, 8),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 54),
        child: Row(
          children: [
            Semantics(
              label: 'Монголын автозамчин залуучуудын холбооны лого',
              image: true,
              child: Container(
                width: logoSize,
                height: logoSize,
                padding: const EdgeInsets.all(2),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(15),
                  border: Border.all(color: const Color(0xFFE8E8E8)),
                  boxShadow: const [BoxShadow(color: Color(0x12102B33), blurRadius: 9, offset: Offset(0, 2))],
                ),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(12),
                  child: Image.asset('assets/images/logo.webp', fit: BoxFit.contain, excludeFromSemantics: true),
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                'Монголын автозамчин\nзалуучуудын холбоо',
                style: TextStyle(fontSize: narrow ? 11 : 11.7, height: 1.25, fontWeight: FontWeight.w900),
              ),
            ),
            const SizedBox(width: 10),
            Semantics(
              label: app.member?.memberNo != null ? 'Гишүүний дугаар $badge' : null,
              child: Container(
                constraints: const BoxConstraints(minWidth: 35, minHeight: 35),
                padding: const EdgeInsets.symmetric(horizontal: 4),
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: Colors.white,
                  border: Border.all(color: C.line),
                  borderRadius: BorderRadius.circular(13),
                ),
                child: Text(
                  badge,
                  style: const TextStyle(fontWeight: FontWeight.w900, color: Color(0xFF576D78), fontSize: 10),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Нэг хуудас: дээр нь header, доош гүйлгэнэ, татаж шинэчилнэ (pull to refresh).
class AppPage extends StatelessWidget {
  final List<Widget> children;
  final Future<void> Function()? onRefresh;
  final String? backLabel;
  final ScrollController? controller;

  const AppPage({super.key, required this.children, this.onRefresh, this.backLabel, this.controller});

  @override
  Widget build(BuildContext context) {
    final list = ListView(
      controller: controller,
      physics: const AlwaysScrollableScrollPhysics(),
      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 30),
      children: [
        const AppHeader(),
        const SizedBox(height: 12),
        if (backLabel != null) BackLink(label: backLabel!),
        ...children,
      ],
    );
    return Material(
      color: C.body,
      child: onRefresh == null ? list : RefreshIndicator(onRefresh: onRefresh!, color: const Color(0xFF8B6400), child: list),
    );
  }
}

/// ‹ Буцах
class BackLink extends StatelessWidget {
  final String label;
  const BackLink({super.key, this.label = 'Буцах'});

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: Alignment.centerLeft,
      child: Padding(
        padding: const EdgeInsets.only(bottom: 9),
        child: TextButton(
          onPressed: () => Navigator.of(context).maybePop(),
          style: TextButton.styleFrom(
            foregroundColor: C.back,
            padding: const EdgeInsets.symmetric(horizontal: 2, vertical: 4),
            minimumSize: const Size(44, 40),
            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
          ),
          child: Text('‹ $label', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800)),
        ),
      ),
    );
  }
}

enum BtnStyle { yellow, dark, light, outline }

/// .btn — шар (үндсэн), бараан, цайвар. [busy] үед давхар дарахыг хориглоно.
class AppButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final BtnStyle style;
  final bool small;
  final bool full;
  final bool busy;
  final bool arrow;
  final IconData? icon;

  const AppButton(
    this.label, {
    super.key,
    required this.onPressed,
    this.style = BtnStyle.yellow,
    this.small = false,
    this.full = false,
    this.busy = false,
    this.arrow = true,
    this.icon,
  });

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (style) {
      BtnStyle.yellow => (C.yellow, const Color(0xFF18262D)),
      BtnStyle.dark => (C.navy, Colors.white),
      BtnStyle.light => (C.light, C.lightText),
      BtnStyle.outline => (Colors.white, const Color(0xFF1E3039)),
    };
    final fontSize = small ? 11.0 : 12.0;
    final button = FilledButton(
      onPressed: busy ? null : onPressed,
      style: FilledButton.styleFrom(
        backgroundColor: bg,
        foregroundColor: fg,
        disabledBackgroundColor: bg.withValues(alpha: .46),
        disabledForegroundColor: fg.withValues(alpha: .6),
        minimumSize: Size(small ? 44 : 64, small ? 36 : 44),
        padding: EdgeInsets.symmetric(horizontal: small ? 11 : 14, vertical: small ? 8 : 11),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: style == BtnStyle.outline ? const BorderSide(color: C.line) : BorderSide.none,
        ),
        textStyle: TextStyle(fontFamily: fontFamily, fontWeight: FontWeight.w900, fontSize: fontSize),
        elevation: 0,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (busy) ...[
            SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2, color: fg)),
            const SizedBox(width: 8),
          ] else if (icon != null) ...[
            Icon(icon, size: fontSize + 4),
            const SizedBox(width: 7),
          ],
          Flexible(child: Text(label, textAlign: TextAlign.center)),
          if (arrow && !busy) ...[const SizedBox(width: 6), Icon(Icons.arrow_forward_rounded, size: fontSize + 3)],
        ],
      ),
    );
    return full ? SizedBox(width: double.infinity, child: button) : button;
  }
}

enum Tone { grey, gold, green, blue, red }

/// .pill
class Pill extends StatelessWidget {
  final String text;
  final Tone tone;
  final IconData? icon;
  const Pill(this.text, {super.key, this.tone = Tone.grey, this.icon});

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (tone) {
      Tone.grey => (const Color(0xFFF2F5F6), const Color(0xFF657B87)),
      Tone.gold => (const Color(0xFFFFEFBE), const Color(0xFF906A0B)),
      Tone.green => (const Color(0xFFE4F5EE), const Color(0xFF267656)),
      Tone.blue => (const Color(0xFFEAF0FF), const Color(0xFF4D6AB9)),
      Tone.red => (const Color(0xFFFFECED), const Color(0xFFB64C50)),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[Icon(icon, size: 12, color: fg), const SizedBox(width: 4)],
          Flexible(
            child: Text(
              text,
              style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: fg),
            ),
          ),
        ],
      ),
    );
  }
}

/// .eyebrow
class Eyebrow extends StatelessWidget {
  final String text;
  final Color color;
  final double size;
  const Eyebrow(this.text, {super.key, this.color = C.eyebrow, this.size = 10});

  @override
  Widget build(BuildContext context) => Text(
    text.toUpperCase(),
    style: TextStyle(fontSize: size, fontWeight: FontWeight.w900, letterSpacing: 1.2, color: color),
  );
}

/// .section-head
class SectionHead extends StatelessWidget {
  final String title;
  final String? action;
  final VoidCallback? onAction;
  final double top;
  const SectionHead(this.title, {super.key, this.action, this.onAction, this.top = 20});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(top: top, bottom: 11),
      child: Row(
        children: [
          Expanded(
            child: Semantics(
              header: true,
              child: Text(title, style: const TextStyle(fontSize: 18, letterSpacing: -.45, fontWeight: FontWeight.w900)),
            ),
          ),
          if (action != null)
            TextButton(
              onPressed: onAction,
              style: TextButton.styleFrom(
                foregroundColor: C.link,
                padding: const EdgeInsets.symmetric(horizontal: 5),
                minimumSize: const Size(44, 40),
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
              ),
              child: arrowText(action!, const TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: C.link)),
            ),
        ],
      ),
    );
  }
}

/// Хуудасны том гарчиг (h2)
class PageTitle extends StatelessWidget {
  final String text;
  const PageTitle(this.text, {super.key});

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 4, bottom: 12),
    child: Semantics(
      header: true,
      child: Text(text, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w900, letterSpacing: -.5)),
    ),
  );
}

/// .panel
class Panel extends StatelessWidget {
  final String? title;
  final Widget? trailing;
  final List<Widget> children;
  final EdgeInsets margin;
  const Panel({super.key, this.title, this.trailing, required this.children, this.margin = const EdgeInsets.symmetric(vertical: 14)});

  @override
  Widget build(BuildContext context) {
    // Material: доторх ListTile, InkWell-ийн долгион харагдана
    return Padding(
      padding: margin,
      child: Material(
        color: Colors.white,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(17),
          side: const BorderSide(color: C.line),
        ),
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (title != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 11),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: Text(title!, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900)),
                      ),
                      ?trailing,
                    ],
                  ),
                ),
              ...children,
            ],
          ),
        ),
      ),
    );
  }
}

/// .panel p
class PanelText extends StatelessWidget {
  final String text;
  const PanelText(this.text, {super.key});
  @override
  Widget build(BuildContext context) => Text(text, style: const TextStyle(fontSize: 11, color: Color(0xFF7B8B93), height: 1.7));
}

/// .status-box — шар (мэдээлэл), ногоон, улаан
class StatusBox extends StatelessWidget {
  final Widget child;
  final Tone tone;
  const StatusBox({super.key, required this.child, this.tone = Tone.gold});

  static StatusBox text(String text, {Tone tone = Tone.gold}) => StatusBox(tone: tone, child: Text(text));

  @override
  Widget build(BuildContext context) {
    final (bg, border, fg) = switch (tone) {
      Tone.green => (const Color(0xFFEAF7F1), const Color(0xFFBFE3D3), const Color(0xFF256B52)),
      Tone.red => (const Color(0xFFFFF1F1), const Color(0xFFF4D9DD), const Color(0xFFA3444A)),
      _ => (const Color(0xFFFFF8DF), const Color(0xFFF0DAA1), const Color(0xFF7F692D)),
    };
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.symmetric(vertical: 12),
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: bg,
        border: Border.all(color: border),
        borderRadius: BorderRadius.circular(14),
      ),
      child: DefaultTextStyle.merge(
        style: TextStyle(fontSize: 11, color: fg, height: 1.65),
        child: child,
      ),
    );
  }
}

/// .reg-alert: маягтын алдаа (API-ийн мессеж). 429 бол шар өнгөөр.
class FormAlert extends StatelessWidget {
  final String message;
  final bool warn;
  const FormAlert(this.message, {super.key, this.warn = false});

  @override
  Widget build(BuildContext context) {
    final fg = warn ? const Color(0xFF7F5A0C) : const Color(0xFFA3444A);
    return Semantics(
      liveRegion: true,
      child: Container(
        width: double.infinity,
        margin: const EdgeInsets.only(bottom: 15),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
        decoration: BoxDecoration(
          color: warn ? const Color(0xFFFFF6DD) : const Color(0xFFFFF1F1),
          border: Border.all(color: warn ? const Color(0xFFF0D89A) : const Color(0xFFF4D9DD)),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(warn ? Icons.schedule_rounded : Icons.error_outline_rounded, size: 16, color: fg),
            const SizedBox(width: 8),
            Expanded(
              child: Text(message, style: TextStyle(fontSize: 11, height: 1.55, color: fg)),
            ),
          ],
        ),
      ),
    );
  }
}

/// .blank: хоосон төлөв
class Blank extends StatelessWidget {
  final String text;
  final Widget? action;
  final IconData? icon;
  const Blank(this.text, {super.key, this.action, this.icon});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 17),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(18)),
      child: Column(
        children: [
          if (icon != null) ...[Icon(icon, size: 30, color: const Color(0xFFB0BCC3)), const SizedBox(height: 10)],
          Text(
            text,
            textAlign: TextAlign.center,
            style: const TextStyle(color: Color(0xFF98A5AD), fontSize: 12, height: 1.6),
          ),
          if (action != null) ...[const SizedBox(height: 14), action!],
        ],
      ),
    );
  }
}

/// Ачаалж байна / алдаа / интернэтгүй төлөв
class LoadingView extends StatelessWidget {
  const LoadingView({super.key});
  @override
  Widget build(BuildContext context) => const Padding(
    padding: EdgeInsets.symmetric(vertical: 48),
    child: Center(child: CircularProgressIndicator(semanticsLabel: 'Ачаалж байна')),
  );
}

class ErrorView extends StatelessWidget {
  final ApiException error;
  final VoidCallback onRetry;
  const ErrorView({super.key, required this.error, required this.onRetry});

  @override
  Widget build(BuildContext context) {
    return Blank(
      error.offline ? 'Интернэт холболт алга эсвэл сервер хариу өгөхгүй байна.\n${error.message}' : error.message,
      icon: error.offline ? Icons.wifi_off_rounded : Icons.error_outline_rounded,
      action: AppButton('Дахин оролдох', onPressed: onRetry, style: BtnStyle.light, small: true, arrow: false, icon: Icons.refresh_rounded),
    );
  }
}

/// .chip шүүлтүүр
class FilterBar extends StatelessWidget {
  final List<(String, String)> options;
  final String value;
  final ValueChanged<String> onChanged;
  const FilterBar({super.key, required this.options, required this.value, required this.onChanged});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          children: [
            for (final (key, label) in options)
              Padding(
                padding: const EdgeInsets.only(right: 7),
                child: Semantics(
                  selected: key == value,
                  button: true,
                  child: Material(
                    color: key == value ? C.navy : Colors.white,
                    shape: StadiumBorder(side: BorderSide(color: key == value ? C.navy : C.line)),
                    child: InkWell(
                      customBorder: const StadiumBorder(),
                      onTap: () => onChanged(key),
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(minHeight: 36),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 8),
                          child: Text(
                            label,
                            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: key == value ? Colors.white : const Color(0xFF798B95)),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// Цагаан хүрээтэй дарагддаг карт (.row-card, .work-card, .course-card ...)
class TapCard extends StatelessWidget {
  final Widget child;
  final VoidCallback? onTap;
  final double radius;
  final EdgeInsets padding;
  final EdgeInsets margin;
  final bool shadow;
  final String? semanticLabel;

  const TapCard({
    super.key,
    required this.child,
    this.onTap,
    this.radius = 17,
    this.padding = const EdgeInsets.all(14),
    this.margin = const EdgeInsets.only(bottom: 10),
    this.shadow = false,
    this.semanticLabel,
  });

  @override
  Widget build(BuildContext context) {
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(radius),
      side: const BorderSide(color: C.line),
    );
    return Padding(
      padding: margin,
      child: DecoratedBox(
        decoration: BoxDecoration(borderRadius: BorderRadius.circular(radius), boxShadow: shadow ? cardShadow : null),
        child: Material(
          color: Colors.white,
          shape: shape,
          clipBehavior: Clip.antiAlias,
          child: Semantics(
            label: semanticLabel,
            button: onTap != null,
            child: InkWell(
              onTap: onTap,
              child: Padding(padding: padding, child: child),
            ),
          ),
        ),
      ),
    );
  }
}

/// .field: шошго + оролт
class AppField extends StatelessWidget {
  final String label;
  final TextEditingController controller;
  final String? hint;
  final bool required;
  final String? optionalNote;
  final TextInputType? keyboardType;
  final List<TextInputFormatter>? formatters;
  final bool obscure;
  final Widget? suffix;
  final Widget? prefix;
  final int? maxLength;
  final String? help;
  final bool readOnly;
  final TextInputAction? action;
  final ValueChanged<String>? onSubmitted;
  final Iterable<String>? autofill;
  final FocusNode? focusNode;
  final bool letterSpaced;

  const AppField({
    super.key,
    required this.label,
    required this.controller,
    this.hint,
    this.required = false,
    this.optionalNote,
    this.keyboardType,
    this.formatters,
    this.obscure = false,
    this.suffix,
    this.prefix,
    this.maxLength,
    this.help,
    this.readOnly = false,
    this.action,
    this.onSubmitted,
    this.autofill,
    this.focusNode,
    this.letterSpaced = false,
  });

  @override
  Widget build(BuildContext context) {
    final border = OutlineInputBorder(
      borderRadius: BorderRadius.circular(15),
      borderSide: const BorderSide(color: Color(0xFFE4E9ED), width: 1.5),
    );
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ExcludeSemantics(
            child: Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Text.rich(
                TextSpan(
                  children: [
                    TextSpan(text: label),
                    if (required)
                      const TextSpan(
                        text: ' *',
                        style: TextStyle(color: Color(0xFFCF9826)),
                      ),
                    if (optionalNote != null)
                      TextSpan(
                        text: ' ($optionalNote)',
                        style: const TextStyle(color: C.muted, fontSize: 10, fontWeight: FontWeight.w700),
                      ),
                  ],
                ),
                style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: Color(0xFF344B54)),
              ),
            ),
          ),
          Semantics(
            label: label,
            child: TextField(
              controller: controller,
              focusNode: focusNode,
              keyboardType: keyboardType,
              inputFormatters: [...?formatters, if (maxLength != null) LengthLimitingTextInputFormatter(maxLength)],
              obscureText: obscure,
              readOnly: readOnly,
              textInputAction: action,
              onSubmitted: onSubmitted,
              autofillHints: autofill,
              style: TextStyle(
                fontSize: 13,
                color: const Color(0xFF20343F),
                letterSpacing: letterSpaced && obscure ? 4 : null,
                fontWeight: letterSpaced ? FontWeight.w900 : FontWeight.w400,
              ),
              decoration: InputDecoration(
                semanticCounterText: '',
                hintText: hint,
                hintStyle: const TextStyle(color: Color(0xFFADBAC0), letterSpacing: 0, fontWeight: FontWeight.w400),
                filled: true,
                fillColor: readOnly ? const Color(0xFFF2F5F6) : const Color(0xFFFCFDFD),
                isDense: true,
                contentPadding: const EdgeInsets.symmetric(horizontal: 13, vertical: 16),
                border: border,
                enabledBorder: border,
                focusedBorder: border.copyWith(borderSide: const BorderSide(color: Color(0xFFD5A22D), width: 1.5)),
                suffixIcon: suffix,
                prefixIcon: prefix,
                prefixIconConstraints: const BoxConstraints(minWidth: 0, minHeight: 0),
              ),
            ),
          ),
          if (help != null)
            Padding(
              padding: const EdgeInsets.only(top: 7),
              child: Text(help!, style: const TextStyle(fontSize: 10, color: Color(0xFF8D9DA5), height: 1.55)),
            ),
        ],
      ),
    );
  }
}

/// PIN харах / нуух товч (.reg-show-pin)
class ShowPinButton extends StatelessWidget {
  final bool shown;
  final VoidCallback onTap;
  const ShowPinButton({super.key, required this.shown, required this.onTap});

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(right: 7),
    child: TextButton(
      onPressed: onTap,
      style: TextButton.styleFrom(
        backgroundColor: C.light,
        foregroundColor: const Color(0xFF5D7079),
        minimumSize: const Size(48, 37),
        padding: const EdgeInsets.symmetric(horizontal: 9),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
      child: Text(shown ? 'Нуух' : 'Харах', style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w900)),
    ),
  );
}

/// Тийм / үгүй асуулт. Тийм бол true.
Future<bool> confirm(
  BuildContext context, {
  required String title,
  required String message,
  required String yes,
  String no = 'Болих',
  bool danger = false,
}) async {
  final result = await showDialog<bool>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(title),
      content: Text(message),
      actions: [
        TextButton(onPressed: () => Navigator.pop(ctx, false), child: Text(no)),
        FilledButton(
          onPressed: () => Navigator.pop(ctx, true),
          style: FilledButton.styleFrom(backgroundColor: danger ? const Color(0xFFB64C50) : C.navy),
          child: Text(yes),
        ),
      ],
    ),
  );
  return result ?? false;
}

/// Хуудсанд өгөгдөл ачаалах нийтлэг логик: ачаалж байна / алдаа / интернэтгүй,
/// нэвтрэх-гарах болон апп сэргэхэд дахин ачаална. Хуучин өгөгдлөө шинэчлэх үед хадгална.
mixin Loadable<W extends StatefulWidget, T> on State<W> {
  T? data;
  ApiException? error;
  bool loading = false;
  int _seq = 0;
  AppState? _app;

  Future<T> fetch();

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_app == null) {
      _app = AppScope.read(context);
      _app!.session.addListener(_onSession);
      _app!.resumed.addListener(_onResumed);
      reload();
    }
  }

  void _onSession() => reload();

  void _onResumed() {
    final current = ModalRoute.of(context)?.isCurrent ?? true;
    if (current && TabActive.of(context)) reload();
  }

  Future<void> reload() async {
    final seq = ++_seq;
    setState(() => loading = true);
    try {
      final result = await fetch();
      if (!mounted || seq != _seq) return;
      setState(() {
        data = result;
        error = null;
      });
    } on ApiException catch (e) {
      if (!mounted || seq != _seq) return;
      setState(() => error = e);
      // Өгөгдөл байсаар байвал алдааг мэдэгдлээр харуулна
      if (data != null) _app?.showMessage(e.message);
    } finally {
      if (mounted && seq == _seq) setState(() => loading = false);
    }
  }

  /// Ачаалж байгаа эсвэл алдааны харагдац; өгөгдөл бэлэн бол null.
  Widget? statusView() {
    if (data != null) return null;
    if (error != null) return ErrorView(error: error!, onRetry: reload);
    return const LoadingView();
  }

  @override
  void dispose() {
    _app?.session.removeListener(_onSession);
    _app?.resumed.removeListener(_onResumed);
    super.dispose();
  }
}
