// Үйл ажиллагааны огноо (YYYY-MM-DD) бол цагийн бүсгүй календарийн өдөр.
// Утасны цагийн бүсээр хэзээ ч шилжүүлэхгүй: тэмдэгт мөрийн хэсгүүдийг шууд уншина.

class Ymd {
  final int year;
  final int month;
  final int day;
  const Ymd(this.year, this.month, this.day);

  static Ymd? parse(String? value) {
    final m = RegExp(r'^(\d{4})-(\d{2})-(\d{2})').firstMatch(value ?? '');
    if (m == null) return null;
    final y = int.parse(m[1]!), mo = int.parse(m[2]!), d = int.parse(m[3]!);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    return Ymd(y, mo, d);
  }

  /// 1 = Даваа ... 7 = Ням. UTC дээр тооцох тул цагийн бүсээс хамаарахгүй.
  int get weekday => DateTime.utc(year, month, day).weekday;
}

const _weekdays = ['Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба', 'Ням'];

/// "2026 оны 12-р сарын 20"
String dateLong(String? value) {
  final d = Ymd.parse(value);
  if (d == null) return value ?? '';
  return '${d.year} оны ${d.month}-р сарын ${d.day}';
}

/// "12-р сарын 20, Ням"
String dateWithWeekday(String? value) {
  final d = Ymd.parse(value);
  if (d == null) return value ?? '';
  return '${d.month}-р сарын ${d.day}, ${_weekdays[d.weekday - 1]}';
}

/// "12-р сарын 20"
String dateShort(String? value) {
  final d = Ymd.parse(value);
  if (d == null) return value ?? '';
  return '${d.month}-р сарын ${d.day}';
}

/// Огнооны хайрцаг: ("20", "12 САР")
(String, String) dateBox(String? value) {
  final d = Ymd.parse(value);
  if (d == null) return ('—', '');
  return (d.day.toString().padLeft(2, '0'), '${d.month.toString().padLeft(2, '0')} САР');
}

/// Улаанбаатарын өнөөдрийн огноо (UTC+8, зуны цаг байхгүй). Утасны цагийн бүсийг үл тооно.
String ubToday([DateTime? now]) {
  final ub = (now ?? DateTime.now()).toUtc().add(const Duration(hours: 8));
  String two(int n) => n.toString().padLeft(2, '0');
  return '${ub.year}-${two(ub.month)}-${two(ub.day)}';
}
