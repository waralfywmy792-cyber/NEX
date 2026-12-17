import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';
import '../models/video.dart';

class ApiClient {
  ApiClient({http.Client? client, String? baseUrl})
      : _client = client ?? http.Client(),
        baseUrl = baseUrl ??
            const String.fromEnvironment(
              'NEX_API_BASE_URL',
              defaultValue: 'http://10.0.2.2:4000',
            );

  final http.Client _client;
  final String baseUrl;
  String? _cookie;

  bool get isSignedIn => _cookie != null;
  Uri resolveUrl(String path) => Uri.parse(baseUrl).resolve(path);

  Map<String, String> get _headers => {
        if (_cookie != null) 'Cookie': _cookie!,
      };

  void _rememberCookie(http.Response response) {
    final raw = response.headers['set-cookie'];
    if (raw != null && raw.isNotEmpty) {
      _cookie = raw.split(';').first;
    }
  }

  Map<String, dynamic> _decode(http.Response response) {
    final decoded = jsonDecode(response.body);
    final data = decoded is Map<String, dynamic> ? decoded : <String, dynamic>{};
    if (response.statusCode < 200 || response.statusCode >= 300) {
      final error = data['error'];
      final message = error is Map ? error['message'] : error;
      throw Exception(message?.toString() ?? 'NEX API returned ${response.statusCode}');
    }
    return data;
  }

  Future<void> _auth(String path, Map<String, dynamic> body) async {
    final response = await _client.post(
      resolveUrl(path),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode(body),
    );
    _rememberCookie(response);
    _decode(response);
  }

  Future<void> login(String email, String password) =>
      _auth('/api/web/auth/login', {'email': email, 'password': password});

  Future<void> register(String username, String email, String password) =>
      _auth('/api/web/auth/register', {
        'username': username,
        'email': email,
        'password': password,
      });

  Future<void> logout() async {
    if (_cookie == null) return;
    try {
      await _client.post(
        resolveUrl('/api/web/auth/logout'),
        headers: _headers,
      );
    } finally {
      _cookie = null;
    }
  }

  Future<List<Video>> fetchVideos({
    String? query,
    String? category,
    bool shorts = false,
  }) async {
    final params = <String, String>{};
    if (query != null && query.trim().isNotEmpty) params['q'] = query.trim();
    if (category != null && category != 'الكل') params['category'] = category;
    if (shorts) params['shorts'] = '1';
    final uri = resolveUrl('/api/web/videos').replace(
      queryParameters: params.isEmpty ? null : params,
    );
    final response = await _client.get(uri, headers: _headers);
    final body = _decode(response);
    final items = body['items'] as List<dynamic>? ?? const <dynamic>[];
    return items.map((item) => _videoFromJson(item as Map)).toList(growable: false);
  }

  Video _videoFromJson(Map item) {
    final json = Map<String, dynamic>.from(item);
    final playback = json['playbackUrl']?.toString();
    final thumbnail = json['thumbnailUrl']?.toString();
    if (playback != null && playback.isNotEmpty) json['playbackUrl'] = resolveUrl(playback).toString();
    if (thumbnail != null && thumbnail.isNotEmpty) json['thumbnailUrl'] = resolveUrl(thumbnail).toString();
    return Video.fromJson(json);
  }

  Future<List<Video>> fetchSubscriptions() async {
    final response = await _client.get(resolveUrl('/api/web/subscriptions/feed'), headers: _headers);
    final body = _decode(response);
    final items = body['videos'] as List<dynamic>? ?? const <dynamic>[];
    return items.map((item) => _videoFromJson(item as Map)).toList(growable: false);
  }

  Future<List<Video>> fetchLibraryVideos() async {
    final response = await _client.get(resolveUrl('/api/web/library'), headers: _headers);
    final body = _decode(response);
    final watchLater = body['watchLater'] as List<dynamic>? ?? const <dynamic>[];
    final history = body['history'] as List<dynamic>? ?? const <dynamic>[];
    final liked = body['liked'] as List<dynamic>? ?? const <dynamic>[];
    final unique = <String, Video>{};
    for (final item in [...watchLater, ...history, ...liked]) {
      final video = _videoFromJson(item as Map);
      unique.putIfAbsent(video.id, () => video);
    }
    return unique.values.toList(growable: false);
  }

  Future<void> uploadVideo(XFile file, String title) async {
    if (_cookie == null) throw Exception('سجل دخولك الأول.');
    final extension = file.name.toLowerCase().split('.').last;
    final contentType = file.mimeType ??
        (extension == 'webm'
            ? 'video/webm'
            : extension == 'mov'
                ? 'video/quicktime'
                : 'video/mp4');
    final request = http.StreamedRequest(
      'POST',
      resolveUrl('/api/web/videos').replace(
        queryParameters: {'title': title},
      ),
    );
    request.headers['Content-Type'] = contentType;
    request.headers['Cookie'] = _cookie!;
    request.contentLength = await file.length();
    await request.sink.addStream(file.openRead());
    await request.sink.close();
    final streamedResponse = await _client.send(request);
    _decode(await http.Response.fromStream(streamedResponse));
  }

  void close() => _client.close();
}
