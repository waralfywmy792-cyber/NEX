import 'dart:convert';
import 'package:http/http.dart' as http;
import '../models/video.dart';

class ApiClient {
  ApiClient({http.Client? client})
      : _client = client ?? http.Client(),
        baseUrl = const String.fromEnvironment(
          'NEX_API_BASE_URL',
          defaultValue: 'http://10.0.2.2:4000',
        );

  final http.Client _client;
  final String baseUrl;

  Future<List<Video>> fetchVideos() async {
    final response = await _client.get(Uri.parse('$baseUrl/api/v1/videos'));
    if (response.statusCode != 200) {
      throw Exception('NEX API returned ${response.statusCode}');
    }
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    final items = body['items'] as List<dynamic>;
    return items
        .map((item) => Video.fromJson(item as Map<String, dynamic>))
        .toList(growable: false);
  }

  void close() => _client.close();
}
