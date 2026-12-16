// API-ийн объектууд (backend/README.md). Талбар дутуу ирсэн ч унахгүйгээр анхдагч утга авна.

String _s(dynamic v) => v is String ? v : (v == null ? '' : '$v');
int _i(dynamic v, [int def = 0]) => v is int ? v : (v is num ? v.toInt() : int.tryParse('$v') ?? def);
int? _ni(dynamic v) => v == null ? null : (v is int ? v : (v is num ? v.toInt() : int.tryParse('$v')));
Map<String, dynamic> _m(dynamic v) => v is Map ? Map<String, dynamic>.from(v) : <String, dynamic>{};

enum Tier { basic, plus, gold }

Tier tierOf(String v) => Tier.values.firstWhere((t) => t.name == v, orElse: () => Tier.basic);

class Member {
  final int id;
  final String name;
  final String phone;
  final String role;
  final String company;
  final String city;
  final int? memberNo;
  final Tier tier;

  /// pending | approved | rejected
  final String status;

  const Member({
    required this.id,
    required this.name,
    this.phone = '',
    this.role = '',
    this.company = '',
    this.city = '',
    this.memberNo,
    this.tier = Tier.basic,
    this.status = 'pending',
  });

  bool get approved => status == 'approved';
  bool get pending => status == 'pending';
  bool get rejected => status == 'rejected';

  /// Хөнгөлөлтөд дижитал карт харуулах эрх: батлагдсан PLUS, GOLD
  bool get hasPartnerCard => approved && tier != Tier.basic;

  factory Member.fromJson(dynamic json) {
    final j = _m(json);
    return Member(
      id: _i(j['id']),
      name: _s(j['name']),
      phone: _s(j['phone']),
      role: _s(j['role']),
      company: _s(j['company']),
      city: _s(j['city']),
      memberNo: _ni(j['memberNo']),
      tier: tierOf(_s(j['tier'])),
      status: _s(j['status']).isEmpty ? 'pending' : _s(j['status']),
    );
  }
}

class Player {
  final String name;
  final String gameId;
  const Player(this.name, [this.gameId = '']);

  factory Player.fromJson(dynamic json) {
    final j = _m(json);
    return Player(_s(j['name']), _s(j['gameId']));
  }

  Map<String, String> toJson() => {'name': name, if (gameId.isNotEmpty) 'gameId': gameId};
}

class Registration {
  final int id;
  final int activityId;

  /// pending | approved | rejected
  final String status;
  final String teamName;
  final List<Player> players;
  final String adminNote;

  /// GET /registrations-д л ирнэ (товч мэдээлэл)
  final Activity? activity;

  const Registration({
    required this.id,
    required this.activityId,
    required this.status,
    this.teamName = '',
    this.players = const [],
    this.adminNote = '',
    this.activity,
  });

  bool get active => status != 'rejected';

  factory Registration.fromJson(dynamic json) {
    final j = _m(json);
    final players = j['players'];
    return Registration(
      id: _i(j['id']),
      activityId: _i(j['activityId']),
      status: _s(j['status']).isEmpty ? 'pending' : _s(j['status']),
      teamName: _s(j['teamName']),
      players: players is List ? players.map(Player.fromJson).toList() : const [],
      adminNote: _s(j['adminNote']),
      activity: j['activity'] is Map ? Activity.fromJson(j['activity']) : null,
    );
  }
}

class Activity {
  final int id;

  /// event | course | workshop | meeting
  final String kind;
  final String title;
  final String category;
  final String description;
  final String host;
  final String company;

  /// YYYY-MM-DD, цагийн бүсгүй календарийн өдөр
  final String date;
  final String? deadline;
  final String time;
  final int? days;
  final String place;
  final int capacity;
  final List<String> topics;

  /// "" | preset (mlbb, research, cad, tender) | /uploads/...
  final String image;
  final int? teamSize;
  final int usedSeats;
  final int freeSeats;
  final bool registrationOpen;

  /// Гишүүний token-той дэлгэрэнгүй хүсэлтэд л ирнэ
  final Registration? myRegistration;

  /// Хариунд myRegistration түлхүүр байсан эсэх (token хүлээн авсан эсэх)
  final bool hasMyRegistrationField;

  const Activity({
    required this.id,
    required this.kind,
    required this.title,
    this.category = '',
    this.description = '',
    this.host = '',
    this.company = '',
    required this.date,
    this.deadline,
    this.time = '',
    this.days,
    this.place = '',
    this.capacity = 0,
    this.topics = const [],
    this.image = '',
    this.teamSize,
    this.usedSeats = 0,
    this.freeSeats = 0,
    this.registrationOpen = false,
    this.myRegistration,
    this.hasMyRegistrationField = false,
  });

  bool get isTeam => teamSize != null && teamSize! >= 2;

  /// Нэг бүртгэлийн эзлэх суудал (баг бол teamSize)
  int get seatsPerRegistration => teamSize ?? 1;
  bool get isFull => freeSeats < seatsPerRegistration;

  factory Activity.fromJson(dynamic json) {
    final j = _m(json);
    final topics = j['topics'];
    final deadline = _s(j['deadline']);
    return Activity(
      id: _i(j['id']),
      kind: _s(j['kind']),
      title: _s(j['title']),
      category: _s(j['category']),
      description: _s(j['description']),
      host: _s(j['host']),
      company: _s(j['company']),
      date: _s(j['date']),
      deadline: deadline.isEmpty ? null : deadline,
      time: _s(j['time']),
      days: _ni(j['days']),
      place: _s(j['place']),
      capacity: _i(j['capacity']),
      topics: topics is List ? topics.map(_s).where((t) => t.isNotEmpty).toList() : const [],
      image: _s(j['image']),
      teamSize: _ni(j['teamSize']),
      usedSeats: _i(j['usedSeats']),
      freeSeats: _i(j['freeSeats']),
      registrationOpen: j['registrationOpen'] == true,
      myRegistration: j['myRegistration'] is Map ? Registration.fromJson(j['myRegistration']) : null,
      hasMyRegistrationField: j.containsKey('myRegistration'),
    );
  }
}

class Partner {
  final int id;
  final String name;
  final String kind;
  final int discount;
  final String description;

  const Partner({required this.id, required this.name, this.kind = '', this.discount = 0, this.description = ''});

  factory Partner.fromJson(dynamic json) {
    final j = _m(json);
    return Partner(id: _i(j['id']), name: _s(j['name']), kind: _s(j['kind']), discount: _i(j['discount']), description: _s(j['description']));
  }
}

class HistoryEntry {
  final int id;
  final String year;
  final String title;
  final String text;

  const HistoryEntry({required this.id, required this.year, required this.title, this.text = ''});

  factory HistoryEntry.fromJson(dynamic json) {
    final j = _m(json);
    return HistoryEntry(id: _i(j['id']), year: _s(j['year']), title: _s(j['title']), text: _s(j['text']));
  }
}

/// /members — нийтэд харуулах товч мэдээлэл (утас байхгүй)
class MemberSummary {
  final int id;
  final String name;
  final String role;
  final String company;
  final int? memberNo;
  final Tier tier;

  const MemberSummary({required this.id, required this.name, this.role = '', this.company = '', this.memberNo, this.tier = Tier.basic});

  factory MemberSummary.fromJson(dynamic json) {
    final j = _m(json);
    return MemberSummary(
      id: _i(j['id']),
      name: _s(j['name']),
      role: _s(j['role']),
      company: _s(j['company']),
      memberNo: _ni(j['memberNo']),
      tier: tierOf(_s(j['tier'])),
    );
  }
}
