import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

/// API-ийн алдаа. [message] нь хэрэглэгчид шууд харуулах монгол текст.
class ApiException implements Exception {
  final String message;
  final int? status;

  /// Сервертэй холбогдож чадаагүй (интернэтгүй, сервер унтарсан, хугацаа хэтэрсэн)
  final bool offline;

  const ApiException(this.message, {this.status, this.offline = false});

  @override
  String toString() => message;
}

const offlineMessage = 'Сервертэй холбогдож чадсангүй. Интернэт холболтоо шалгаад дахин оролдоно уу.';
const timeoutMessage = 'Сервер хариу өгсөнгүй. Дахин оролдоно уу.';

/// /api/app руу хандах цорын ганц client. Token-г secure storage-д хадгална.
/// Token илгээсэн хүсэлт 401 авбал token-г устгаад [onUnauthorized] дуудна.
class ApiClient {
  static const tokenKey = 'road_youth_member_token';
  static const _timeout = Duration(seconds: 20);

  final String baseUrl;
  final FlutterSecureStorage _storage;
  final http.Client _http;
  String? _token;
  VoidCallback? onUnauthorized;

  ApiClient({required String baseUrl, FlutterSecureStorage? storage, http.Client? client})
    : baseUrl = baseUrl.replaceAll(RegExp(r'/+$'), ''),
      _storage = storage ?? const FlutterSecureStorage(),
      _http = client ?? http.Client();

  String? get token => _token;
  bool get hasToken => _token != null;

  /// Зураг гэх мэт серверийн файлын бүтэн хаяг (/uploads/...)
  String fileUrl(String path) => '$baseUrl$path';

  Future<void> loadToken() async {
    try {
      final saved = await _storage.read(key: tokenKey);
      _token = (saved == null || saved.isEmpty) ? null : saved;
    } catch (_) {
      _token = null;
    }
  }

  Future<void> setToken(String? token) async {
    _token = token;
    try {
      if (token == null) {
        await _storage.delete(key: tokenKey);
      } else {
        await _storage.write(key: tokenKey, value: token);
      }
    } catch (_) {
      // Хадгалж чадаагүй ч энэ session-д санах ойд байна
    }
  }

  Future<dynamic> get(String path, {Map<String, String>? query}) => _send('GET', path, query: query);
  Future<dynamic> post(String path, [Object? body]) => _send('POST', path, body: body);
  Future<dynamic> put(String path, Object body) => _send('PUT', path, body: body);
  Future<dynamic> delete(String path, [Object? body]) => _send('DELETE', path, body: body);

  /// Жагсаалтын бүх хуудсыг (API 100-аар) дуустал татна
  Future<List<Map<String, dynamic>>> getAll(String path, {Map<String, String>? query}) async {
    final items = <Map<String, dynamic>>[];
    for (var page = 1; ; page++) {
      final data = await get(path, query: {...?query, 'page': '$page', 'limit': '100'});
      if (data is! Map) throw const ApiException('Серверийн хариу буруу байна.');
      final list = data['items'];
      if (list is List) items.addAll(list.whereType<Map<dynamic, dynamic>>().map((m) => Map<String, dynamic>.from(m)));
      final pages = data['pages'] is int ? data['pages'] as int : 1;
      if (page >= pages || list is! List || list.isEmpty) return items;
    }
  }

  Future<dynamic> _send(String method, String path, {Map<String, String>? query, Object? body}) async {
    final uri = Uri.parse('$baseUrl/api/app$path').replace(queryParameters: query == null || query.isEmpty ? null : query);
    final sentToken = _token;

    http.Request build() {
      final request = http.Request(method, uri)..headers['Accept'] = 'application/json';
      if (sentToken != null) request.headers['Authorization'] = 'Bearer $sentToken';
      if (body != null) {
        request.headers['Content-Type'] = 'application/json; charset=utf-8';
        request.body = jsonEncode(body);
      }
      return request;
    }

    http.Response? res;
    // GET-ийг нэг удаа дахин оролдоно (сервер хаачихсан keep-alive холболт). Бусдыг давтахгүй.
    for (var attempt = 0; res == null; attempt++) {
      try {
        res = await http.Response.fromStream(await _http.send(build()).timeout(_timeout)).timeout(_timeout);
      } on TimeoutException {
        throw const ApiException(timeoutMessage, offline: true);
      } catch (e) {
        if (kDebugMode) debugPrint('API $method $path: $e');
        if (method == 'GET' && attempt == 0) continue;
        throw const ApiException(offlineMessage, offline: true);
      }
    }

    dynamic data;
    final text = utf8.decode(res.bodyBytes, allowMalformed: true);
    if (text.isNotEmpty) {
      try {
        data = jsonDecode(text);
      } catch (_) {
        data = null;
      }
    }
    if (res.statusCode >= 200 && res.statusCode < 300) return data;

    // Хүчингүй болсон token: энэ хүсэлтийг илгээсэн token одоо ч хадгалагдсан бол л гаргана
    if (res.statusCode == 401 && sentToken != null && sentToken == _token) {
      await setToken(null);
      onUnauthorized?.call();
    }
    final message = data is Map && data['message'] is String ? data['message'] as String : 'Алдаа гарлаа (${res.statusCode}). Дахин оролдоно уу.';
    throw ApiException(message, status: res.statusCode);
  }
}
