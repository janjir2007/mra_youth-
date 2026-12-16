import 'package:flutter/foundation.dart';

/// `--dart-define=API_URL=https://...` at build time.
const _definedApiUrl = String.fromEnvironment('API_URL');

/// API хаяг. Release build-д API_URL заавал байна; байхгүй бол null буцаана
/// (main.dart тодорхой алдааны дэлгэц харуулна). Debug-д локал backend:
/// Android эмулятор 10.0.2.2:4200 (компьютерийн localhost), бусад нь localhost:4200.
String? resolveApiUrl({String defined = _definedApiUrl, bool release = kReleaseMode, bool web = kIsWeb, TargetPlatform? platform}) {
  final url = defined.trim().replaceAll(RegExp(r'/+$'), '');
  if (url.isNotEmpty) return url;
  if (release) return null;
  final target = platform ?? defaultTargetPlatform;
  if (!web && target == TargetPlatform.android) return 'http://10.0.2.2:4200';
  return 'http://localhost:4200';
}
