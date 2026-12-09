import 'dart:async';
import 'dart:convert';
import 'dart:io' show Platform;

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import 'models.dart';

/// The default server address per platform.
///
/// Override it at build time with
/// `flutter run --dart-define=API_BASE_URL=http://192.168.1.10:4000`.
String get defaultApiBaseUrl {
  const configured = String.fromEnvironment('API_BASE_URL');
  if (configured.isNotEmpty) return configured.replaceAll(RegExp(r'/+$'), '');
  if (kIsWeb) return 'http://localhost:4000';
  if (!kIsWeb && Platform.isAndroid) return 'http://10.0.2.2:4000';
  return 'http://localhost:4000';
}

class ApiException implements Exception {
  const ApiException(this.status, this.code, this.message);

  final int status;
  final String code;
  final String message;

  @override
  String toString() => message;
}

String errorMessage(Object error) {
  if (error is ApiException) return error.message;
  return 'خطای ناشناخته‌ای رخ داد';
}

class UploadFile {
  const UploadFile({required this.name, required this.bytes});

  final String name;
  final Uint8List bytes;
}

class ApiClient {
  ApiClient({String? baseUrl, http.Client? httpClient})
      : baseUrl = baseUrl ?? defaultApiBaseUrl,
        _http = httpClient ?? http.Client();

  final String baseUrl;
  final http.Client _http;

  Tokens? tokens;
  void Function(Tokens tokens)? onTokensChanged;
  void Function()? onSessionExpired;

  Future<Tokens?>? _refreshInFlight;

  String resolveUrl(String path) {
    if (path.startsWith('http://') || path.startsWith('https://')) return path;
    return '$baseUrl${path.startsWith('/') ? '' : '/'}$path';
  }

  Map<String, String> _headers({bool json = false, String? token}) {
    final headers = <String, String>{'accept': 'application/json'};
    if (json) headers['content-type'] = 'application/json';
    if (token != null && token.isNotEmpty) headers['authorization'] = 'Bearer $token';
    return headers;
  }

  Uri _uri(String path, [Map<String, dynamic>? query]) {
    final uri = Uri.parse(resolveUrl(path));
    if (query == null) return uri;
    final filtered = <String, String>{};
    query.forEach((key, value) {
      if (value == null) return;
      final text = value.toString();
      if (text.isEmpty) return;
      filtered[key] = text;
    });
    if (filtered.isEmpty) return uri;
    return uri.replace(queryParameters: {...uri.queryParameters, ...filtered});
  }

  Future<Map<String, dynamic>> _send(
    String method,
    String path, {
    Object? body,
    Map<String, dynamic>? query,
    bool auth = true,
    String? tokenOverride,
    UploadFile? file,
    String fileField = 'files',
  }) async {
    final token = tokenOverride ?? (auth ? tokens?.accessToken : null);
    final uri = _uri(path, query);
    http.Response response;
    try {
      if (file != null) {
        final request = http.MultipartRequest('POST', uri);
        request.headers.addAll(_headers(token: token));
        request.files.add(http.MultipartFile.fromBytes(
          fileField,
          file.bytes,
          filename: file.name,
        ));
        response = await _http
            .send(request)
            .then(http.Response.fromStream)
            .timeout(const Duration(seconds: 45));
      } else {
        final request = http.Request(method, uri);
        request.headers.addAll(_headers(json: body != null, token: token));
        if (body != null) request.body = jsonEncode(body);
        response = await _http
            .send(request)
            .then(http.Response.fromStream)
            .timeout(const Duration(seconds: 45));
      }
    } on TimeoutException {
      throw const ApiException(0, 'TIMEOUT', 'پاسخی از سرور دریافت نشد؛ دوباره تلاش کنید');
    } catch (_) {
      throw const ApiException(0, 'NETWORK', 'ارتباط با سرور برقرار نشد؛ اتصال خود را بررسی کنید');
    }

    Map<String, dynamic>? payload;
    if (response.bodyBytes.isNotEmpty) {
      try {
        final decoded = jsonDecode(utf8.decode(response.bodyBytes));
        if (decoded is Map) payload = Map<String, dynamic>.from(decoded);
      } catch (_) {
        payload = null;
      }
    }

    if (response.statusCode == 401 && auth) {
      final refreshed = await _refreshTokens();
      if (refreshed != null) {
        return _send(
          method,
          path,
          body: body,
          query: query,
          auth: auth,
          tokenOverride: refreshed.accessToken,
          file: file,
          fileField: fileField,
        );
      }
    }

    if (response.statusCode < 200 || response.statusCode >= 300) {
      final error = payload?['error'];
      final map = error is Map ? error : const <String, dynamic>{};
      throw ApiException(
        response.statusCode,
        (map['code'] as String?) ?? 'REQUEST_FAILED',
        (map['message'] as String?) ?? 'درخواست با خطا مواجه شد (${response.statusCode})',
      );
    }

    return payload ?? const <String, dynamic>{'success': true};
  }

  Future<Tokens?> _refreshTokens() {
    final refreshToken = tokens?.refreshToken;
    if (refreshToken == null || refreshToken.isEmpty) {
      onSessionExpired?.call();
      return Future.value(null);
    }
    return _refreshInFlight ??= _performRefresh(refreshToken).whenComplete(() {
      _refreshInFlight = null;
    });
  }

  Future<Tokens?> _performRefresh(String refreshToken) async {
    try {
      final payload = await _send(
        'POST',
        '/api/auth/refresh',
        auth: false,
        body: {'refreshToken': refreshToken},
      );
      final data = payload['data'];
      final map = data is Map ? Map<String, dynamic>.from(data) : const <String, dynamic>{};
      final tokenMap = map['tokens'];
      if (tokenMap is! Map) throw const ApiException(401, 'UNAUTHORIZED', 'نشست منقضی شده است');
      final refreshed = Tokens.fromJson(Map<String, dynamic>.from(tokenMap));
      tokens = refreshed;
      onTokensChanged?.call(refreshed);
      return refreshed;
    } catch (_) {
      onSessionExpired?.call();
      return null;
    }
  }

  Future<dynamic> api(
    String path, {
    String method = 'GET',
    Object? body,
    Map<String, dynamic>? query,
    bool auth = true,
  }) async {
    final payload = await _send(method, path, body: body, query: query, auth: auth);
    return payload['data'];
  }

  Future<Map<String, dynamic>> apiMap(
    String path, {
    String method = 'GET',
    Object? body,
    Map<String, dynamic>? query,
    bool auth = true,
  }) async {
    final data = await api(path, method: method, body: body, query: query, auth: auth);
    return data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{};
  }

  Future<Paged<T>> apiList<T>(
    String path,
    T Function(Map<String, dynamic>) parse, {
    Map<String, dynamic>? query,
  }) async {
    final payload = await _send('GET', path, query: query);
    final data = payload['data'];
    final items = data is List
        ? data.whereType<Map>().map((item) => parse(Map<String, dynamic>.from(item))).toList()
        : <T>[];
    final meta = payload['meta'];
    final metaMap = meta is Map ? meta : const <String, dynamic>{};
    final total = metaMap['total'];
    return Paged(
      items: items,
      total: total is num ? total.toInt() : items.length,
    );
  }

  /// Uploads one file to a report; the API accepts up to 10 per request.
  Future<dynamic> uploadReportAttachment(String reportId, UploadFile file) async {
    final payload = await _send(
      'POST',
      '/api/reports/$reportId/attachments',
      file: file,
    );
    return payload['data'];
  }

  void close() => _http.close();
}
