import 'package:material_ui/material_ui.dart';

import '../dates.dart';
import '../models.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/activity_widgets.dart';
import '../widgets/ui.dart';
import 'shell.dart';

/// МЗЗХ-ийн түүх
class HistoryScreen extends StatefulWidget {
  const HistoryScreen({super.key});
  @override
  State<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends State<HistoryScreen> with Loadable<HistoryScreen, List<HistoryEntry>> {
  @override
  Future<List<HistoryEntry>> fetch() async => (await AppScope.read(context).api.getAll('/history')).map(HistoryEntry.fromJson).toList();

  @override
  Widget build(BuildContext context) {
    final list = data;
    return AppPage(
      onRefresh: reload,
      backLabel: 'Нүүр рүү буцах',
      children: [
        const SectionHead('МЗЗХ-ийн түүх', top: 0),
        if (list == null)
          statusView()!
        else if (list.isEmpty)
          const Blank('Түүхийн мэдээлэл одоогоор алга.')
        else
          Container(
            margin: const EdgeInsets.only(top: 3, bottom: 18, left: 6),
            decoration: const BoxDecoration(
              border: Border(left: BorderSide(color: Color(0xFFF1C855), width: 2)),
            ),
            child: Column(
              children: [
                for (final h in list)
                  Stack(
                    clipBehavior: Clip.none,
                    children: [
                      Padding(
                        padding: const EdgeInsets.only(left: 15, top: 9, bottom: 14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('${h.year} · ${h.title}', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900)),
                            if (h.text.isNotEmpty) ...[
                              const SizedBox(height: 6),
                              Text(h.text, style: const TextStyle(fontSize: 11, height: 1.65, color: Color(0xFF7A8D94))),
                            ],
                          ],
                        ),
                      ),
                      Positioned(
                        left: -9.5,
                        top: 12,
                        child: Container(
                          width: 17,
                          height: 17,
                          decoration: BoxDecoration(
                            color: C.yellow,
                            shape: BoxShape.circle,
                            border: Border.all(color: Colors.white, width: 3),
                          ),
                        ),
                      ),
                    ],
                  ),
              ],
            ),
          ),
        Panel(
          title: 'Удирдлага ба бүтэц',
          children: [
            const PanelText(
              'ТУЗ, сургалт, арга хэмжээ, гишүүнчлэлийн ажлын хэсгүүдийн танилцуулга. Гишүүдийн дэлгэрэнгүйг “МЗЗХ гишүүд” хэсгээс үзээрэй.',
            ),
            const SizedBox(height: 10),
            AppButton('МЗЗХ гишүүд', onPressed: () => openPage(context, const MembersScreen()), style: BtnStyle.light, small: true),
          ],
        ),
      ],
    );
  }
}

/// МЗЗХ гишүүд: зөвхөн батлагдсан гишүүд харна (API 403 бусдад)
class MembersScreen extends StatefulWidget {
  const MembersScreen({super.key});
  @override
  State<MembersScreen> createState() => _MembersScreenState();
}

class _MembersScreenState extends State<MembersScreen> with Loadable<MembersScreen, List<MemberSummary>> {
  String _tier = 'all';

  /// Сүүлд ачаалахад гишүүн батлагдсан байсан эсэх. Дараа нь батлагдвал (апп сэргэхэд) дахин ачаална.
  bool _fetchedApproved = false;

  @override
  Future<List<MemberSummary>> fetch() async {
    final app = AppScope.read(context);
    _fetchedApproved = app.member?.approved == true;
    if (!_fetchedApproved) return const [];
    final rows = await app.api.getAll('/members', query: {if (_tier != 'all') 'tier': _tier});
    return rows.map(MemberSummary.fromJson).toList();
  }

  void _setTier(String t) {
    if (t == _tier) return;
    setState(() {
      _tier = t;
      data = null;
      error = null;
    });
    reload();
  }

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final me = app.member;
    final list = data;
    if (me?.approved == true && !_fetchedApproved && !loading) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && !loading) reload();
      });
    }
    Widget body;
    if (!app.loggedIn) {
      body = Blank(
        'МЗЗХ гишүүдийн жагсаалтыг зөвхөн батлагдсан гишүүд үзнэ. Гишүүн бол нэвтэрнэ үү.',
        icon: Icons.lock_outline_rounded,
        action: AppButton('Нэвтрэх', onPressed: () => app.goTab(AppState.profileTab, toRoot: true), small: true),
      );
    } else if (me == null) {
      body = app.meError != null ? ErrorView(error: app.meError!, onRetry: app.refreshMe) : const LoadingView();
    } else if (!me.approved) {
      body = Blank(
        me.rejected
            ? 'Гишүүнчлэлийн хүсэлтээс тань татгалзсан тул гишүүдийн жагсаалтыг үзэх боломжгүй.'
            : 'Гишүүнчлэл тань батлагдсаны дараа МЗЗХ гишүүдийн жагсаалтыг үзэх боломжтой.',
        icon: Icons.hourglass_top_rounded,
      );
    } else if (list == null) {
      body = statusView()!;
    } else if (list.isEmpty) {
      body = const Blank('Гишүүн алга.');
    } else {
      body = Column(
        children: [
          for (final m in list)
            TapCard(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Avatar(m.name),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(m.name, style: const TextStyle(fontSize: 13, height: 1.35, fontWeight: FontWeight.w900)),
                        const SizedBox(height: 4),
                        Text(
                          '${m.role.isEmpty ? 'Гишүүн' : m.role} · ${m.company.isEmpty ? 'МЗЗХ' : m.company}',
                          style: const TextStyle(fontSize: 10, height: 1.5, color: C.muted),
                        ),
                        const SizedBox(height: 6),
                        Pill('№ ${m.memberNo ?? '—'} · ${m.tier.name.toUpperCase()}', tone: Tone.gold),
                      ],
                    ),
                  ),
                ],
              ),
            ),
        ],
      );
    }
    return AppPage(
      onRefresh: reload,
      backLabel: 'Буцах',
      children: [
        const SectionHead('МЗЗХ гишүүд', top: 0),
        if (me?.approved == true)
          FilterBar(options: const [('all', 'Бүгд'), ('gold', 'GOLD'), ('plus', 'PLUS'), ('basic', 'BASIC')], value: _tier, onChanged: _setTier),
        body,
      ],
    );
  }
}

/// Хөнгөлөлт: хамтрагч бүрийн өөрийн хувь. Батлагдсан PLUS, GOLD гишүүн дэлгүүрт дижитал картаа үзүүлнэ.
class DiscountScreen extends StatefulWidget {
  const DiscountScreen({super.key});
  @override
  State<DiscountScreen> createState() => _DiscountScreenState();
}

class _DiscountScreenState extends State<DiscountScreen> with Loadable<DiscountScreen, List<Partner>> {
  @override
  Future<List<Partner>> fetch() async => (await AppScope.read(context).api.getAll('/partners')).map(Partner.fromJson).toList();

  /// Хэрэглэгч юу хийх ёстойг тайлбарлана (картгүй үед)
  Widget _access(AppState app) {
    final m = app.member;
    if (!app.loggedIn) {
      return StatusBox(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Хөнгөлөлт эдлэхийн тулд МЗЗХ-ийн PLUS эсвэл GOLD гишүүн байх шаардлагатай. Гишүүн бол нэвтэрнэ үү, шинэ бол бүртгүүлээрэй.'),
            const SizedBox(height: 10),
            AppButton('Нэвтрэх / Бүртгүүлэх', onPressed: () => app.goTab(AppState.profileTab, toRoot: true), small: true),
          ],
        ),
      );
    }
    if (m == null) return const SizedBox();
    if (m.pending) return StatusBox.text('Гишүүнчлэл тань батлагдаж, PLUS эсвэл GOLD карт олгогдсоны дараа хөнгөлөлт эдэлнэ.');
    if (m.rejected) return StatusBox.text('Гишүүнчлэлийн хүсэлтээс тань татгалзсан тул хөнгөлөлт эдлэх боломжгүй.', tone: Tone.red);
    if (!m.hasPartnerCard) {
      return StatusBox.text('Таны карт BASIC байна. Хамтрагчдын хөнгөлөлт PLUS, GOLD гишүүдэд хамаарна. Картын түвшнийг МЗЗХ-ийн админ олгоно.');
    }
    return StatusBox.text(
      'Таны ${m.tier.name.toUpperCase()} картаар хөнгөлөлт эдэлнэ. Хамтрагчаа сонгоод касс дээр дижитал картаа үзүүлээрэй.',
      tone: Tone.green,
    );
  }

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final canShow = app.member?.hasPartnerCard == true;
    final list = data;
    return AppPage(
      onRefresh: reload,
      backLabel: 'Буцах',
      children: [
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(22),
            gradient: const LinearGradient(colors: [Color(0xFF173C43), Color(0xFF255C59)], begin: Alignment.topLeft, end: Alignment.bottomRight),
          ),
          child: const Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Eyebrow('Гишүүний давуу тал', color: Color(0xFFE9CF79)),
              SizedBox(height: 10),
              Text(
                'Гишүүдэд\nхөнгөлөлт.',
                style: TextStyle(fontSize: 29, height: 1.1, fontWeight: FontWeight.w900, color: Colors.white),
              ),
              SizedBox(height: 10),
              Text(
                'Хамтрагч байгууллага бүр өөрийн хөнгөлөлттэй. Касс дээр гишүүний дижитал картаа үзүүлээрэй.',
                style: TextStyle(fontSize: 11, height: 1.65, color: Color(0xFFD8E6E4)),
              ),
            ],
          ),
        ),
        _access(app),
        if (list == null)
          statusView()!
        else if (list.isEmpty)
          const Blank('Одоогоор хамтрагч байгууллага алга.')
        else
          for (final p in list)
            Panel(
              margin: const EdgeInsets.only(bottom: 12),
              title: p.name,
              trailing: Pill('−${p.discount}%', tone: Tone.green),
              children: [
                if (p.kind.isNotEmpty) ...[Pill(p.kind), const SizedBox(height: 8)],
                if (p.description.isNotEmpty) PanelText(p.description),
                if (canShow) ...[
                  const SizedBox(height: 10),
                  AppButton('Картаа үзүүлэх', onPressed: () => openPage(context, PartnerCardScreen(partner: p)), small: true),
                ],
              ],
            ),
      ],
    );
  }
}

/// Дэлгүүрт үзүүлэх дижитал карт. Код байхгүй: ажилтан нэр, дугаар, түвшин, өнөөдрийн огноог харна.
class PartnerCardScreen extends StatelessWidget {
  final Partner partner;
  const PartnerCardScreen({super.key, required this.partner});

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final m = app.member;
    return AppPage(
      onRefresh: app.refreshMe,
      backLabel: 'Буцах',
      children: [
        const Eyebrow('Касс дээр үзүүлнэ'),
        const SizedBox(height: 6),
        PageTitle(partner.name),
        if (m == null || !m.hasPartnerCard)
          const Blank('Энэ картыг зөвхөн батлагдсан PLUS, GOLD гишүүд үзүүлнэ.', icon: Icons.lock_outline_rounded)
        else ...[
          MemberPass(
            member: m,
            footer: Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0x26FFFFFF),
                borderRadius: BorderRadius.circular(13),
                border: Border.all(color: const Color(0x33FFFFFF)),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(partner.name, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w900)),
                        const SizedBox(height: 3),
                        Text('Өнөөдөр: ${dateLong(ubToday())}', style: const TextStyle(fontSize: 10, color: Color(0xFFE4EADF))),
                      ],
                    ),
                  ),
                  Text(
                    '−${partner.discount}%',
                    style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w900, color: Color(0xFFFFD36A)),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          StatusBox.text(
            'Энэ дэлгэцийг кассын ажилтанд үзүүлнэ үү. Ажилтан таны нэр, гишүүний дугаар, картын түвшин, өнөөдрийн огноог шалгана.',
            tone: Tone.green,
          ),
          if (partner.description.isNotEmpty) PanelText(partner.description),
        ],
      ],
    );
  }
}
