import 'package:flutter/foundation.dart';

/// `--dart-define=API_URL=https://...` at build time.
const _definedApiUrl = String.fromEnvironment('API_URL');

/// Default backend when [API_URL] is not passed at build time.
const kDefaultApiUrl = 'https://youthapi.teensclub.mn';

/// API хаяг. `API_URL` байвал түүнийг; үгүй бол [kDefaultApiUrl].
String? resolveApiUrl({String defined = _definedApiUrl, bool release = kReleaseMode, bool web = kIsWeb, TargetPlatform? platform}) {
  final url = defined.trim().replaceAll(RegExp(r'/+$'), '');
  if (url.isNotEmpty) return url;
  return kDefaultApiUrl;
}
