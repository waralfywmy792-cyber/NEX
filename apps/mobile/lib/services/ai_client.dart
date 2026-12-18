import 'dart:convert';
import 'package:http/http.dart' as http;

class NexAiClient {
  NexAiClient({http.Client? client})
      : _client = client ?? http.Client(),
        baseUrl = const String.fromEnvironment(
          'NEX_API_BASE_URL',
          defaultValue: 'http://10.0.2.2:4000',
        );

  final http.Client _client;
  final String baseUrl;

  Future<String> reply(List<Map<String, String>> messages) async {
    final response = await _client
        .post(
          Uri.parse('$baseUrl/api/ai/chat'),
          headers: const {'Content-Type': 'application/json'},
          body: jsonEncode({'messages': messages}),
        )
        .timeout(const Duration(seconds: 70));
    final decoded = jsonDecode(response.body);
    final data = decoded is Map<String, dynamic> ? decoded : <String, dynamic>{};
    if (response.statusCode < 200 || response.statusCode >= 300) {
      final error = data['error'];
      final message = error is Map ? error['message'] : null;
      throw Exception(message?.toString() ?? 'تعذر الاتصال بخدمة NEX.');
    }
    final message = data['message'];
    if (message is! Map || message['content'] is! String) {
      throw Exception('وصل رد غير مفهوم من الخادم.');
    }
    return message['content'] as String;
  }

  void close() => _client.close();
}
