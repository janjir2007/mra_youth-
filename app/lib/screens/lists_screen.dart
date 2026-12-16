import 'package:material_ui/material_ui.dart';

import '../dates.dart';
import '../models.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/activity_widgets.dart';
import '../widgets/ui.dart';
import 'activity_screen.dart';
import 'shell.dart';

Future<List<Activity>> _activities(BuildContext context, Map<String, String> query) async =>
    (await AppScope.read(context).api.getAll('/activities', query: query)).map(Activity.fromJson).toList();

void _open(BuildContext context, Activity a) => openPage(context, ActivityScreen(id: a.id, preview: a));

/// Сургалт таб: удахгүй болох сургалтууд
class TrainingScreen extends StatefulWidget {
  const TrainingScreen({super.key});
  @override
  State<TrainingScreen> createState() => _TrainingScreenState();
}

class _TrainingScreenState extends State<TrainingScreen> with Loadable<TrainingScreen, List<Activity>> {
  @override
  Future<List<Activity>> fetch() => _activities(context, {'kind': 'course', 'when': 'upcoming'});

  @override
  Widget build(BuildContext context) {
    final list = data;
    return AppPage(
      onRefresh: reload,
      children: [
        const PageTitle('Сургалтууд'),
        if (list == null)
          statusView()!
        else if (list.isEmpty)
          const Blank('Сургалт олдсонгүй.')
        else
          CourseGrid(items: list, onOpen: (a) => _open(context, a)),
      ],
    );
  }
}

/// Арга хэмжээ таб: Удахгүй / Өнгөрсөн / Бүгд
class EventsScreen extends StatefulWidget {
  const EventsScreen({super.key});
  @override
  State<EventsScreen> createState() => _EventsScreenState();
}

class _EventsScreenState extends State<EventsScreen> with Loadable<EventsScreen, List<Activity>> {
  String _when = 'upcoming';

  @override
  Future<List<Activity>> fetch() => _activities(context, {'kind': 'event', if (_when != 'all') 'when': _when});

  void _setFilter(String value) {
    if (value == _when) return;
    setState(() {
      _when = value;
      data = null;
      error = null;
    });
    reload();
  }

  @override
  Widget build(BuildContext context) {
    final list = data;
    return AppPage(
      onRefresh: reload,
      children: [
        const PageTitle('Арга хэмжээ'),
        FilterBar(options: const [('upcoming', 'Удахгүй'), ('past', 'Өнгөрсөн'), ('all', 'Бүгд')], value: _when, onChanged: _setFilter),
        if (list == null)
          statusView()!
        else if (list.isEmpty)
          const Blank('Энэ ангилалд арга хэмжээ байхгүй байна.')
        else
          for (final a in list) EventRowCard(activity: a, onTap: () => _open(context, a)),
      ],
    );
  }
}

/// Практик таб: ангиллаар шүүнэ
class WorkshopsScreen extends StatefulWidget {
  const WorkshopsScreen({super.key});
  @override
  State<WorkshopsScreen> createState() => _WorkshopsScreenState();
}

class _WorkshopsScreenState extends State<WorkshopsScreen> with Loadable<WorkshopsScreen, List<Activity>> {
  String _category = 'all';

  @override
  Future<List<Activity>> fetch() => _activities(context, {'kind': 'workshop', 'when': 'upcoming'});

  @override
  Widget build(BuildContext context) {
    final all = data;
    final categories = <String>{
      for (final a in all ?? const <Activity>[])
        if (a.category.isNotEmpty) a.category,
    };
    // Сонгосон ангилал алга болсон бол (шинэчлэлтийн дараа) Бүгд рүү буцна
    final category = _category == 'all' || categories.contains(_category) ? _category : 'all';
    final list = all?.where((a) => category == 'all' || a.category == category).toList();
    return AppPage(
      onRefresh: reload,
      children: [
        const PageTitle('Практик хөтөлбөр'),
        if (categories.isNotEmpty)
          FilterBar(options: [('all', 'Бүгд'), for (final c in categories) (c, c)], value: category, onChanged: (v) => setState(() => _category = v)),
        if (list == null)
          statusView()!
        else if (list.isEmpty)
          const Blank('Практик хөтөлбөр олдсонгүй.')
        else
          for (final a in list) WorkCard(activity: a, onTap: () => _open(context, a)),
      ],
    );
  }
}

/// Оюутны булан: инженертэй уулзах (meeting)
class StudentsScreen extends StatefulWidget {
  const StudentsScreen({super.key});
  @override
  State<StudentsScreen> createState() => _StudentsScreenState();
}

class _StudentsScreenState extends State<StudentsScreen> with Loadable<StudentsScreen, List<Activity>> {
  @override
  Future<List<Activity>> fetch() => _activities(context, {'kind': 'meeting', 'when': 'upcoming'});

  @override
  Widget build(BuildContext context) {
    final list = data;
    return AppPage(
      onRefresh: reload,
      backLabel: 'Нүүр рүү буцах',
      children: [
        const SectionHead('Оюутны булан', top: 0),
        const Padding(
          padding: EdgeInsets.only(bottom: 15),
          child: Text(
            'Туршлагатай инженерүүдтэй уулзаж, карьер, төслийн туршлагаас нь асуугаарай.',
            style: TextStyle(fontSize: 12, height: 1.5, color: Color(0xFF8998A2)),
          ),
        ),
        if (list == null)
          statusView()!
        else if (list.isEmpty)
          const Blank('Удахгүй болох уулзалт алга.')
        else
          for (final m in list)
            TapCard(
              onTap: () => _open(context, m),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const DateBox(icon: Icons.school_outlined),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(m.title, style: const TextStyle(fontSize: 13, height: 1.35, fontWeight: FontWeight.w900)),
                        if (m.host.isNotEmpty || m.company.isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(top: 6),
                            child: Text(
                              [m.host, m.company].where((s) => s.isNotEmpty).join(' · '),
                              style: const TextStyle(fontSize: 10, height: 1.5, color: C.muted),
                            ),
                          ),
                        Padding(
                          padding: const EdgeInsets.only(top: 6),
                          child: Row(
                            children: [
                              const Icon(Icons.calendar_today_outlined, size: 11, color: C.muted),
                              const SizedBox(width: 4),
                              Expanded(
                                child: Text(
                                  '${dateWithWeekday(m.date)}${m.time.isNotEmpty ? ' · ${m.time}' : ''}',
                                  style: const TextStyle(fontSize: 10, height: 1.5, color: C.muted),
                                ),
                              ),
                            ],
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
            ),
      ],
    );
  }
}
