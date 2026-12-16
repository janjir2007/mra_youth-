import 'package:material_ui/material_ui.dart';

import '../models.dart';
import '../state.dart';
import '../widgets/activity_widgets.dart';
import '../widgets/ui.dart';
import 'activity_screen.dart';
import 'info_screens.dart';
import 'lists_screen.dart';
import 'shell.dart';

typedef HomeData = ({List<Activity> events, List<Activity> courses, List<Partner> partners});

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with Loadable<HomeScreen, HomeData> {
  @override
  Future<HomeData> fetch() async {
    final api = AppScope.read(context).api;
    final results = await Future.wait([
      api.getAll('/activities', query: {'kind': 'event', 'when': 'upcoming'}),
      api.getAll('/activities', query: {'kind': 'course', 'when': 'upcoming'}),
      api.getAll('/partners'),
    ]);
    return (
      events: results[0].map(Activity.fromJson).toList(),
      courses: results[1].map(Activity.fromJson).toList(),
      partners: results[2].map(Partner.fromJson).toList(),
    );
  }

  void _open(Activity a) => openPage(context, ActivityScreen(id: a.id, preview: a));

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final d = data;
    final width = MediaQuery.sizeOf(context).width - 32;
    return AppPage(
      onRefresh: reload,
      children: [
        SectionHead('Удахгүй болох арга хэмжээнүүд', top: 7, action: 'Бүгдийг үзэх', onAction: () => app.goTab(AppState.eventsTab)),
        if (d == null)
          statusView()!
        else if (d.events.isEmpty)
          const Blank('Одоогоор шинэ арга хэмжээ алга.')
        else
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            clipBehavior: Clip.none,
            child: IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (final (i, e) in d.events.indexed)
                    Padding(
                      padding: EdgeInsets.only(right: i == d.events.length - 1 ? 0 : 12),
                      child: SizedBox(
                        width: d.events.length == 1 ? width : width * .94,
                        child: HeroCard(activity: e, onTap: () => _open(e)),
                      ),
                    ),
                ],
              ),
            ),
          ),
        const SizedBox(height: 18),
        _QuickGrid(maxDiscount: d == null || d.partners.isEmpty ? null : d.partners.map((p) => p.discount).reduce((a, b) => a > b ? a : b)),
        SectionHead('Сургалтууд', action: 'Бүгдийг үзэх', onAction: () => app.goTab(AppState.trainingTab)),
        if (d == null)
          const SizedBox()
        else if (d.courses.isEmpty)
          const Blank('Удахгүй болох сургалт алга.')
        else
          CourseGrid(items: d.courses.take(2).toList(), onOpen: _open),
        const SectionHead('Гишүүдийн урамшуулал'),
        _DiscountNotice(partners: d?.partners ?? const []),
      ],
    );
  }
}

class _QuickGrid extends StatelessWidget {
  final int? maxDiscount;
  const _QuickGrid({this.maxDiscount});

  @override
  Widget build(BuildContext context) {
    final items = [
      (Icons.menu_book_outlined, 'МЗЗХ-ийн түүх', 'Холбооны замнал', const Color(0xFFFCEEC5), const HistoryScreen() as Widget),
      (Icons.groups_outlined, 'МЗЗХ гишүүд', 'Гишүүдийн танилцуулга', const Color(0xFFE7F6EE), const MembersScreen() as Widget),
      (
        Icons.local_offer_outlined,
        'Хөнгөлөлт',
        maxDiscount == null || maxDiscount == 0 ? 'Хамтрагчдаас' : 'Гишүүдэд $maxDiscount% хүртэл',
        const Color(0xFFEBEFFF),
        const DiscountScreen() as Widget,
      ),
      (Icons.school_outlined, 'Оюутны булан', 'Инженертэй уулзах', const Color(0xFFFDEAF1), const StudentsScreen() as Widget),
    ];
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final (i, (icon, title, sub, bg, page)) in items.indexed) ...[
            if (i > 0) const SizedBox(width: 8),
            Expanded(
              child: TapCard(
                onTap: () => openPage(context, page),
                radius: 16,
                margin: EdgeInsets.zero,
                padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 12),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(minHeight: 82),
                  child: Column(
                    children: [
                      Container(
                        width: 38,
                        height: 38,
                        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(12)),
                        child: Icon(icon, size: 20, color: const Color(0xFF3B5562)),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        title,
                        textAlign: TextAlign.center,
                        style: const TextStyle(fontSize: 9, height: 1.28, fontWeight: FontWeight.w900),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        sub,
                        textAlign: TextAlign.center,
                        style: const TextStyle(fontSize: 9, height: 1.25, color: Color(0xFF9CA8AF)),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// .notice: хөнгөлөлтийн баннер. Хувь хэмжээ хамтрагч бүрийнх өөр.
class _DiscountNotice extends StatelessWidget {
  final List<Partner> partners;
  const _DiscountNotice({required this.partners});

  @override
  Widget build(BuildContext context) {
    final names = partners.map((p) => p.kind.isNotEmpty ? p.kind : p.name).toSet().take(2).join(' & ');
    return TapCard(
      onTap: () => openPage(context, const DiscountScreen()),
      radius: 20,
      padding: const EdgeInsets.all(15),
      child: Row(
        children: [
          Container(
            width: 43,
            height: 43,
            decoration: BoxDecoration(color: const Color(0xFFFFF0C4), borderRadius: BorderRadius.circular(13)),
            child: const Icon(Icons.confirmation_number_outlined, color: Color(0xFF8B6400)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(names.isEmpty ? 'Хамтрагчдын хөнгөлөлт' : '$names хөнгөлөлт', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900)),
                const SizedBox(height: 5),
                const Text(
                  'PLUS, GOLD гишүүд картаа үзүүлээд хамтрагч байгууллагуудаас хөнгөлөлт эдэлнэ.',
                  style: TextStyle(fontSize: 10, height: 1.55, color: Color(0xFF9AA7AE)),
                ),
                const SizedBox(height: 5),
                arrowText('Хөнгөлөлт харах', const TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: Color(0xFF956C12))),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
