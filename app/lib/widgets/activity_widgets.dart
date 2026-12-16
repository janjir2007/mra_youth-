import 'package:material_ui/material_ui.dart';

import '../dates.dart';
import '../models.dart';
import '../state.dart';
import '../theme.dart';
import 'ui.dart';

const presetImages = {'mlbb', 'research', 'cad', 'tender'};

/// "" → null, preset → asset, /uploads/... → сервер дээрх файл
ImageProvider? activityImage(BuildContext context, String image) {
  if (presetImages.contains(image)) return AssetImage('assets/images/presets/$image.webp');
  if (image.startsWith('/uploads/')) return NetworkImage(AppScope.read(context).api.fileUrl(image));
  return null;
}

/// .work-visual-ийн өнгө: HTML-ийн ангиллууд, бусдыг нэрээр нь тогтвортой сонгоно
List<Color> artColors(String category) {
  const blue = [Color(0xFF234C5F), Color(0xFF10232F)];
  const gold = [Color(0xFFA27A27), Color(0xFFEFCD77)];
  const green = [Color(0xFF2A6C5A), Color(0xFF9CBFAF)];
  const purple = [Color(0xFF36375E), Color(0xFF797DB3)];
  switch (category) {
    case 'Зураг төсөл':
      return blue;
    case 'Карьер':
      return gold;
    case 'Талбайн кейс':
      return green;
    case 'Challenge':
      return purple;
  }
  const all = [blue, gold, green, purple];
  return all[category.runes.fold<int>(0, (a, b) => a + b) % all.length];
}

/// Зураг (эсвэл зураггүй бол градиент) + давхарга + агуулга
class ActivityBackdrop extends StatelessWidget {
  final Activity activity;
  final Gradient? overlay;
  final Widget child;
  final double imageOpacity;
  const ActivityBackdrop({super.key, required this.activity, required this.child, this.overlay, this.imageOpacity = 1});

  @override
  Widget build(BuildContext context) {
    final provider = activityImage(context, activity.image);
    final colors = artColors(activity.category);
    return Stack(
      fit: StackFit.passthrough,
      children: [
        Positioned.fill(
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(colors: colors, begin: const Alignment(-1, -.6), end: const Alignment(1, .6)),
            ),
          ),
        ),
        if (provider == null)
          Positioned(
            right: -45,
            top: -62,
            child: Container(
              width: 170,
              height: 170,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(color: const Color(0x17FFFFFF), width: 25),
              ),
            ),
          ),
        if (provider != null)
          Positioned.fill(
            child: Opacity(
              opacity: imageOpacity,
              child: Image(image: provider, fit: BoxFit.cover, excludeFromSemantics: true, errorBuilder: (_, _, _) => const SizedBox()),
            ),
          ),
        if (overlay != null && provider != null)
          Positioned.fill(
            child: DecoratedBox(decoration: BoxDecoration(gradient: overlay)),
          ),
        child,
      ],
    );
  }
}

/// .datebox
class DateBox extends StatelessWidget {
  final String? date;
  final IconData? icon;
  const DateBox({super.key, this.date, this.icon});

  @override
  Widget build(BuildContext context) {
    final (day, month) = dateBox(date);
    return Container(
      width: 52,
      padding: const EdgeInsets.symmetric(vertical: 9, horizontal: 2),
      decoration: BoxDecoration(color: const Color(0xFFF3F5F7), borderRadius: BorderRadius.circular(13)),
      child: icon != null
          ? Icon(icon, size: 24, color: const Color(0xFF4B6571))
          : Column(
              children: [
                Text(day, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w900, height: 1.15)),
                Text(month, style: const TextStyle(fontSize: 9, color: C.muted)),
              ],
            ),
    );
  }
}

String eventPillText(Activity a) => a.isTeam || a.category.toLowerCase().contains('sport')
    ? (a.category.isEmpty ? 'Тэмцээн' : '${a.category} тэмцээн')
    : (a.category.isEmpty ? 'Арга хэмжээ' : a.category);

/// .row-card: арга хэмжээ
class EventRowCard extends StatelessWidget {
  final Activity activity;
  final VoidCallback onTap;
  const EventRowCard({super.key, required this.activity, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final a = activity;
    final gold = a.isTeam || a.category.toLowerCase().contains('sport');
    return TapCard(
      onTap: onTap,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          DateBox(date: a.date),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Pill(eventPillText(a), tone: gold ? Tone.gold : Tone.blue),
                const SizedBox(height: 8),
                Text(a.title, style: const TextStyle(fontSize: 13, height: 1.35, fontWeight: FontWeight.w900)),
                if (a.place.isNotEmpty) _small(Icons.place_outlined, a.place),
                Padding(
                  padding: const EdgeInsets.only(top: 6),
                  child: arrowText(
                    a.registrationOpen ? 'Дэлгэрэнгүй үзэх' : 'Бүртгэл хаагдсан',
                    const TextStyle(fontSize: 10, height: 1.5, color: C.muted),
                  ),
                ),
              ],
            ),
          ),
          const Padding(
            padding: EdgeInsets.only(top: 8, left: 6),
            child: Icon(Icons.chevron_right_rounded, color: Color(0xFF8DA0AB)),
          ),
        ],
      ),
    );
  }
}

Widget _small(IconData? icon, String text) => Padding(
  padding: const EdgeInsets.only(top: 6),
  child: Row(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      if (icon != null) ...[
        Padding(
          padding: const EdgeInsets.only(top: 1),
          child: Icon(icon, size: 12, color: C.muted),
        ),
        const SizedBox(width: 4),
      ],
      Expanded(
        child: Text(text, style: const TextStyle(fontSize: 10, height: 1.5, color: C.muted)),
      ),
    ],
  ),
);

/// .hero-card: нүүрний удахгүй болох арга хэмжээ
class HeroCard extends StatelessWidget {
  final Activity activity;
  final VoidCallback onTap;
  const HeroCard({super.key, required this.activity, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final a = activity;
    final closes = a.deadline ?? a.date;
    return ConstrainedBox(
      constraints: const BoxConstraints(minHeight: 297),
      child: Material(
        color: const Color(0xFF102B36),
        borderRadius: BorderRadius.circular(23),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: ActivityBackdrop(
            activity: a,
            imageOpacity: .88,
            overlay: const LinearGradient(colors: [Color(0xE8091922), Color(0xAA0B243B), Color(0x4417283B)], stops: [0, .61, 1]),
            child: Container(
              decoration: const BoxDecoration(
                gradient: LinearGradient(begin: Alignment.bottomCenter, end: Alignment(0, -.4), colors: [Color(0xB8081620), Color(0x00081620)]),
              ),
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Pill('${(a.category.isEmpty ? 'Арга хэмжээ' : a.category).toUpperCase()} · ${dateShort(a.date)}', tone: Tone.gold),
                      const SizedBox(height: 13),
                      Text(
                        a.title,
                        maxLines: 3,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 23, height: 1.08, letterSpacing: -.7, fontWeight: FontWeight.w900, color: Colors.white),
                      ),
                      const SizedBox(height: 8),
                      if (a.description.isNotEmpty)
                        Text(
                          a.description,
                          maxLines: 3,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 11, height: 1.5, color: Color(0xFFE3EAEC)),
                        ),
                      const SizedBox(height: 10),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 10),
                        decoration: BoxDecoration(color: C.yellow, borderRadius: BorderRadius.circular(11)),
                        child: arrowText('Дэлгэрэнгүй үзэх', const TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: Color(0xFF17232C))),
                      ),
                    ],
                  ),
                  Container(
                    width: double.infinity,
                    margin: const EdgeInsets.only(top: 12),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: const Color(0xCE09212B),
                      borderRadius: BorderRadius.circular(13),
                      border: Border.all(color: const Color(0x2AFFFFFF)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            const Icon(Icons.schedule_rounded, size: 11, color: Color(0xFFE7D18B)),
                            const SizedBox(width: 4),
                            Expanded(
                              child: Text(
                                a.registrationOpen ? 'БҮРТГЭЛ ХААГДАХ ХҮРТЭЛ' : 'БҮРТГЭЛ',
                                style: const TextStyle(fontSize: 9, letterSpacing: .4, fontWeight: FontWeight.w900, color: Color(0xFFE7D18B)),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 5),
                        Text(
                          a.registrationOpen
                              ? '${dateLong(closes)}${a.deadline == null && a.time.isNotEmpty ? ', ${a.time}' : ''}'
                              : 'Бүртгэл хаагдсан',
                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w900, color: Colors.white),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// .course-card
class CourseCard extends StatelessWidget {
  final Activity activity;
  final VoidCallback onTap;
  const CourseCard({super.key, required this.activity, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final a = activity;
    return TapCard(
      onTap: onTap,
      radius: 19,
      shadow: true,
      padding: EdgeInsets.zero,
      margin: EdgeInsets.zero,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            height: 122,
            child: ActivityBackdrop(
              activity: a,
              overlay: const LinearGradient(begin: Alignment.bottomCenter, end: Alignment(0, -.48), colors: [Color(0xCC0B2232), Color(0x000B2232)]),
              child: Align(
                alignment: Alignment.topLeft,
                child: Padding(
                  padding: const EdgeInsets.all(10),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
                    decoration: BoxDecoration(color: const Color(0xFFFFF5D4), borderRadius: BorderRadius.circular(999)),
                    child: const Text(
                      'Практик сургалт',
                      style: TextStyle(fontSize: 9, fontWeight: FontWeight.w900, color: Color(0xFF9B6E15)),
                    ),
                  ),
                ),
              ),
            ),
          ),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 13),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (a.category.isNotEmpty) ...[Eyebrow(a.category, size: 9), const SizedBox(height: 7)],
                  Expanded(
                    child: Text(a.title, style: const TextStyle(fontSize: 12, height: 1.35, fontWeight: FontWeight.w900)),
                  ),
                  const SizedBox(height: 13),
                  const _FakeButton('Дэлгэрэнгүй', full: true),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Картын доторх товч шиг харагдах шошго (бүх карт дарагдана)
class _FakeButton extends StatelessWidget {
  final String text;
  final bool full;
  const _FakeButton(this.text, {this.full = false});

  @override
  Widget build(BuildContext context) => Container(
    width: full ? double.infinity : null,
    alignment: full ? Alignment.center : null,
    padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 9),
    decoration: BoxDecoration(color: C.yellow, borderRadius: BorderRadius.circular(12)),
    child: arrowText(
      text,
      const TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: Color(0xFF18262D)),
      align: full ? TextAlign.center : null,
    ),
  );
}

/// 2 баганатай сургалтын тор. Мөр бүрийн картууд ижил өндөртэй.
class CourseGrid extends StatelessWidget {
  final List<Activity> items;
  final void Function(Activity) onOpen;
  const CourseGrid({super.key, required this.items, required this.onOpen});

  @override
  Widget build(BuildContext context) {
    final rows = <Widget>[];
    for (var i = 0; i < items.length; i += 2) {
      rows.add(
        Padding(
          padding: const EdgeInsets.only(bottom: 11),
          child: IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Expanded(child: _sized(items[i])),
                const SizedBox(width: 11),
                Expanded(child: i + 1 < items.length ? _sized(items[i + 1]) : const SizedBox()),
              ],
            ),
          ),
        ),
      );
    }
    return Column(children: rows);
  }

  // Гарчгийн хэсэг дор хаяж 62px (.course-info b min-height)
  Widget _sized(Activity a) => ConstrainedBox(
    constraints: const BoxConstraints(minHeight: 122 + 26 + 62 + 13 + 36 + 16),
    child: CourseCard(activity: a, onTap: () => onOpen(a)),
  );
}

/// .work-card: практик (workshop)
class WorkCard extends StatelessWidget {
  final Activity activity;
  final VoidCallback onTap;
  const WorkCard({super.key, required this.activity, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final a = activity;
    return TapCard(
      onTap: onTap,
      radius: 20,
      shadow: true,
      padding: const EdgeInsets.all(16),
      margin: const EdgeInsets.only(bottom: 11),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          WorkVisual(activity: a, height: 116),
          const SizedBox(height: 13),
          Text(a.title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900)),
          if (a.description.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 7),
              child: Text(
                a.description,
                maxLines: 3,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 11, color: C.muted, height: 1.65),
              ),
            ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 7,
            runSpacing: 7,
            children: [
              MetaChip(Icons.calendar_today_outlined, dateShort(a.date)),
              if (a.time.isNotEmpty) MetaChip(Icons.schedule_rounded, a.time),
              MetaChip(Icons.event_seat_outlined, '${a.freeSeats} суудал'),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              if (a.host.isNotEmpty) Flexible(child: Pill(a.host)) else const Spacer(),
              const SizedBox(width: 8),
              if (a.host.isNotEmpty) const Spacer(),
              _FakeButton(a.registrationOpen ? 'Оролцох' : 'Дэлгэрэнгүй'),
            ],
          ),
        ],
      ),
    );
  }
}

class MetaChip extends StatelessWidget {
  final IconData icon;
  final String text;
  const MetaChip(this.icon, this.text, {super.key});

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
    decoration: BoxDecoration(color: const Color(0xFFF5F7F8), borderRadius: BorderRadius.circular(8)),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 11, color: const Color(0xFF7B8C94)),
        const SizedBox(width: 4),
        Flexible(
          child: Text(text, style: const TextStyle(fontSize: 10, color: Color(0xFF7B8C94))),
        ),
      ],
    ),
  );
}

/// .work-visual: зураггүй үйл ажиллагааны өнгөт баннер
class WorkVisual extends StatelessWidget {
  final Activity activity;
  final double height;
  final bool showCategory;
  const WorkVisual({super.key, required this.activity, this.height = 116, this.showCategory = true});

  @override
  Widget build(BuildContext context) {
    final a = activity;
    return ClipRRect(
      borderRadius: BorderRadius.circular(15),
      child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: height, minWidth: double.infinity),
        child: ActivityBackdrop(
          activity: a,
          overlay: const LinearGradient(begin: Alignment.bottomCenter, end: Alignment.topCenter, colors: [Color(0xE0091E2F), Color(0x00091E2F)]),
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (showCategory && a.category.isNotEmpty) Pill(a.category, tone: Tone.gold) else const SizedBox(height: 4),
                SizedBox(height: showCategory ? 14 : 30),
                Text(
                  a.title,
                  style: const TextStyle(fontSize: 18, height: 1.1, fontWeight: FontWeight.w900, color: Colors.white),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// .banner-img: дэлгэрэнгүй хуудасны том зураг
class BannerImage extends StatelessWidget {
  final Activity activity;
  const BannerImage({super.key, required this.activity});

  @override
  Widget build(BuildContext context) {
    final a = activity;
    if (activityImage(context, a.image) == null) return WorkVisual(activity: a, height: 150, showCategory: false);
    return ClipRRect(
      borderRadius: BorderRadius.circular(22),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 208),
        child: ActivityBackdrop(
          activity: a,
          overlay: const LinearGradient(begin: Alignment.bottomCenter, end: Alignment.topCenter, colors: [Color(0xE0091E2F), Color(0x00091E2F)]),
          child: Container(
            constraints: const BoxConstraints(minHeight: 208),
            alignment: Alignment.bottomLeft,
            padding: const EdgeInsets.all(17),
            child: Text(
              a.title,
              style: const TextStyle(fontSize: 23, height: 1.15, fontWeight: FontWeight.w900, color: Colors.white),
            ),
          ),
        ),
      ),
    );
  }
}

/// .member-pass: гишүүний карт
class MemberPass extends StatelessWidget {
  final Member member;
  final Widget? footer;
  const MemberPass({super.key, required this.member, this.footer});

  @override
  Widget build(BuildContext context) {
    final m = member;
    final tier = m.tier.name.toUpperCase();
    final colors = switch (m.tier) {
      Tier.gold => const [Color(0xFF4C3414), Color(0xFF95712D), Color(0xFFC49B4B)],
      Tier.plus => const [Color(0xFF173B51), Color(0xFF407F94)],
      Tier.basic => const [Color(0xFF1A3B44), Color(0xFF16303C)],
    };
    final status = switch (m.status) {
      'approved' => 'Гишүүнчлэл идэвхтэй',
      'rejected' => 'Гишүүнчлэлийн хүсэлтээс татгалзсан',
      _ => 'Баталгаажуулалт хүлээж байна',
    };
    return Semantics(
      label: 'Гишүүний карт: ${m.name}, ${m.memberNo != null ? 'дугаар ${m.memberNo}, ' : ''}$tier',
      container: true,
      child: Container(
        constraints: const BoxConstraints(minHeight: 206),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(24),
          gradient: LinearGradient(colors: colors, begin: const Alignment(-1, -.5), end: const Alignment(1, .5)),
          boxShadow: const [BoxShadow(color: Color(0x2614333E), blurRadius: 35, offset: Offset(0, 15))],
        ),
        clipBehavior: Clip.antiAlias,
        child: Stack(
          children: [
            Positioned(
              right: -117,
              top: -76,
              child: Container(
                width: 240,
                height: 240,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(color: const Color(0x12FFFFFF), width: 27),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(21),
              child: DefaultTextStyle.merge(
                style: const TextStyle(color: Colors.white),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('ROAD YOUTH $tier', style: const TextStyle(fontSize: 12, letterSpacing: 1, fontWeight: FontWeight.w900)),
                              const SizedBox(height: 5),
                              const Text('МЗЗХ · ГИШҮҮНИЙ КАРТ', style: TextStyle(fontSize: 9, letterSpacing: 1, color: Color(0xFFE4E8E2))),
                            ],
                          ),
                        ),
                        Container(
                          constraints: const BoxConstraints(minWidth: 46, minHeight: 46),
                          padding: const EdgeInsets.symmetric(horizontal: 6),
                          alignment: Alignment.center,
                          decoration: BoxDecoration(color: const Color(0xFFFFD36A), borderRadius: BorderRadius.circular(13)),
                          child: Text(
                            m.memberNo?.toString() ?? '—',
                            style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: Color(0xFF152A34)),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 29),
                    Text(m.name, style: const TextStyle(fontSize: 25, fontWeight: FontWeight.w900, height: 1.15)),
                    const SizedBox(height: 5),
                    Text(m.role, style: const TextStyle(fontSize: 11, letterSpacing: 1, color: Color(0xFFE7E9DB))),
                    const SizedBox(height: 22),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Expanded(
                          child: Text(status, style: const TextStyle(fontSize: 10, color: Color(0xFFE4EADF))),
                        ),
                        Text(tier, style: const TextStyle(fontSize: 10, color: Color(0xFFE4EADF))),
                      ],
                    ),
                    if (footer != null) ...[const SizedBox(height: 16), footer!],
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// .avatar
class Avatar extends StatelessWidget {
  final String name;
  const Avatar(this.name, {super.key});

  @override
  Widget build(BuildContext context) => Container(
    width: 50,
    height: 50,
    alignment: Alignment.center,
    decoration: BoxDecoration(color: const Color(0xFFFFF0CB), borderRadius: BorderRadius.circular(15)),
    child: ExcludeSemantics(
      child: Text(
        initials(name),
        style: const TextStyle(color: Color(0xFF6D5011), fontWeight: FontWeight.w900),
      ),
    ),
  );
}
