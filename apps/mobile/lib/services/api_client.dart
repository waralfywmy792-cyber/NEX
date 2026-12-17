import 'dart:convert';
import 'package:http/http.dart' as http;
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

  Uri resolveUrl(String path) => Uri.parse(baseUrl).resolve(path);

  Future<List<Video>> fetchVideos({String? query, String? category, bool shorts = false}) async {
    final params = <String, String>{};
    if (query != null && query.trim().isNotEmpty) params['q'] = query.trim();
    if (category != null && category != 'الكل') params['category'] = category;
    if (shorts) params['shorts'] = '1';
    final uri = resolveUrl('/api/web/videos').replace(queryParameters: params.isEmpty ? null : params);
    final response = await _client.get(uri);
    if (response.statusCode != 200) {
      throw Exception('NEX API returned ${response.statusCode}');
    }
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    final items = body['items'] as List<dynamic>? ?? const [];
    return items.map((item) {
      final json = Map<String, dynamic>.from(item as Map);
      final playback = json['playbackUrl']?.toString();
      final thumbnail = json['thumbnailUrl']?.toString();
      if (playback != null && playback.isNotEmpty) json['playbackUrl'] = resolveUrl(playback).toString();
      if (thumbnail != null && thumbnail.isNotEmpty) json['thumbnailUrl'] = resolveUrl(thumbnail).toString();
      return Video.fromJson(json);
    }).toList(growable: false);
  }

  void close() => _client.close();
}
