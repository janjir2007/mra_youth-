import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

/// reference/ROAD_YOUTH_App.html-ийн өнгөнүүд (:root)
class C {
  static const navy = Color(0xFF172C35);
  static const ink = Color(0xFF15242D);
  static const muted = Color(0xFF7C8C95);
  static const line = Color(0xFFE5E9EE);
  static const yellow = Color(0xFFFFC84B);
  static const body = Color(0xFFF5F7F9);
  static const white = Colors.white;
  static const green = Color(0xFF29816B);
  static const eyebrow = Color(0xFFB98916);
  static const link = Color(0xFF91721C);
  static const light = Color(0xFFF0F3F5);
  static const lightText = Color(0xFF344C59);
  static const label = Color(0xFF506672);
  static const fieldBorder = Color(0xFFDBE3E8);
  static const back = Color(0xFF8797A0);
  static const shadow = Color(0x0E182B39);
}

const fontFamily = 'NotoSans';

/// .card-ийн сүүдэр: 0 8px 30px rgba(24,43,57,.055)
const cardShadow = [BoxShadow(color: C.shadow, blurRadius: 30, offset: Offset(0, 8))];

ThemeData buildTheme() {
  final scheme = ColorScheme.fromSeed(
    seedColor: C.yellow,
    primary: const Color(0xFF8B6400),
    onPrimary: Colors.white,
    surface: Colors.white,
    onSurface: C.ink,
    error: const Color(0xFFB64C50),
  );
  final base = ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    fontFamily: fontFamily,
    scaffoldBackgroundColor: C.body,
    canvasColor: C.body,
    splashFactory: InkRipple.splashFactory,
  );
  return base.copyWith(
    textTheme: base.textTheme.apply(bodyColor: C.ink, displayColor: C.ink, fontFamily: fontFamily),
    appBarTheme: const AppBarTheme(
      systemOverlayStyle: SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarIconBrightness: Brightness.dark,
        statusBarBrightness: Brightness.light,
      ),
    ),
    snackBarTheme: const SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: Color(0xFF182D36),
      contentTextStyle: TextStyle(fontFamily: fontFamily, color: Colors.white, fontSize: 12, height: 1.5),
      actionTextColor: C.yellow,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(13))),
    ),
    dialogTheme: const DialogThemeData(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(20))),
      titleTextStyle: TextStyle(fontFamily: fontFamily, fontSize: 17, fontWeight: FontWeight.w900, color: C.ink),
      contentTextStyle: TextStyle(fontFamily: fontFamily, fontSize: 13, height: 1.6, color: Color(0xFF4B6571)),
    ),
    progressIndicatorTheme: const ProgressIndicatorThemeData(color: Color(0xFFB98916)),
    textSelectionTheme: const TextSelectionThemeData(cursorColor: Color(0xFFB98916), selectionHandleColor: Color(0xFFD5A22D)),
  );
}

/// Статус мөрийн дүрс: цайвар дэвсгэр дээр бараан дүрс
const overlayStyle = SystemUiOverlayStyle(
  statusBarColor: Colors.transparent,
  statusBarIconBrightness: Brightness.dark,
  statusBarBrightness: Brightness.light,
  systemNavigationBarColor: Colors.white,
  systemNavigationBarIconBrightness: Brightness.dark,
);
