import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api_client.dart';
import 'models.dart';

const _tokensKey = 'sadr.auth.tokens';
const _userKey = 'sadr.auth.user';

/// Holds the signed-in user and tokens, persisted locally like the web client.
class Session extends ChangeNotifier {
  Session(this.api) {
    api.onTokensChanged = (tokens) => _saveTokens(tokens);
    api.onSessionExpired = _handleExpired;
  }

  final ApiClient api;

  User? user;
  bool loading = true;
  bool _expired = false;

  bool get isSignedIn => user != null;

  /// True after the server rejected the stored session (refresh failed).
  bool get sessionExpired => _expired;

  Future<void> restore() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final rawTokens = prefs.getString(_tokensKey);
      final rawUser = prefs.getString(_userKey);
      if (rawTokens == null) {
        loading = false;
        notifyListeners();
        return;
      }
      final tokens = Tokens.fromJson(jsonDecode(rawTokens) as Map<String, dynamic>);
      api.tokens = tokens;
      if (rawUser != null) {
        user = User.fromJson(jsonDecode(rawUser) as Map<String, dynamic>);
      }
      try {
        final me = await api.apiMap('/api/auth/me');
        user = User.fromJson(me);
        await _saveUser(user!);
      } catch (_) {
        await _clearLocal();
      }
    } catch (_) {
      await _clearLocal();
    }
    loading = false;
    notifyListeners();
  }

  Future<void> signIn(String identifier, String password) async {
    final data = await api.apiMap(
      '/api/auth/login',
      method: 'POST',
      auth: false,
      body: {'identifier': identifier.trim(), 'password': password},
    );
    final tokensJson = data['tokens'];
    final userJson = data['user'];
    if (tokensJson is! Map || userJson is! Map) {
      throw const ApiException(500, 'BAD_RESPONSE', 'پاسخ سرور قابل خواندن نبود');
    }
    final tokens = Tokens.fromJson(Map<String, dynamic>.from(tokensJson));
    api.tokens = tokens;
    user = User.fromJson(Map<String, dynamic>.from(userJson));
    _expired = false;
    await _saveTokens(tokens);
    await _saveUser(user!);
    notifyListeners();
  }

  Future<void> signOut() async {
    final refreshToken = api.tokens?.refreshToken;
    if (refreshToken != null && refreshToken.isNotEmpty) {
      try {
        await api.api(
          '/api/auth/logout',
          method: 'POST',
          auth: false,
          body: {'refreshToken': refreshToken},
        );
      } catch (_) {
        // Local sign-out must succeed even when the server is unreachable.
      }
    }
    await _clearLocal();
    notifyListeners();
  }

  Future<void> refreshUser() async {
    final me = await api.apiMap('/api/auth/me');
    user = User.fromJson(me);
    await _saveUser(user!);
    notifyListeners();
  }

  void applyUser(User updated) {
    user = updated;
    _saveUser(updated);
    notifyListeners();
  }

  Future<void> _saveTokens(Tokens tokens) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_tokensKey, jsonEncode(tokens.toJson()));
  }

  Future<void> _saveUser(User value) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _userKey,
      jsonEncode({
        'id': value.id,
        'email': value.email,
        'username': value.username,
        'fullName': value.fullName,
        'role': value.role,
        'isActive': value.isActive,
        'avatarUrl': value.avatarUrl,
        'phone': value.phone,
        'address': value.address,
        'birthDate': value.birthDate,
        'hireDate': value.hireDate,
        'employeeCode': value.employeeCode,
        'jobTitle': value.jobTitle,
        'department': value.department,
      }),
    );
  }

  Future<void> _clearLocal() async {
    api.tokens = null;
    user = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_tokensKey);
    await prefs.remove(_userKey);
  }

  void _handleExpired() {
    if (_expired) return;
    _expired = true;
    _clearLocal().then((_) {
      notifyListeners();
    });
  }

  void clearExpiredFlag() {
    _expired = false;
  }
}
