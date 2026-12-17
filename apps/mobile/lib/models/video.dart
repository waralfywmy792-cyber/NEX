class Video {
  const Video({
    required this.id,
    required this.title,
    required this.channelName,
    required this.thumbnailUrl,
    required this.views,
    required this.duration,
    this.playbackUrl,
    this.description = '',
  });

  final String id;
  final String title;
  final String channelName;
  final String thumbnailUrl;
  final int views;
  final String duration;
  final String? playbackUrl;
  final String description;

  factory Video.fromJson(Map<String, dynamic> json) {
    final channel = json['channel'];
    final channelMap = channel is Map<String, dynamic> ? channel : const <String, dynamic>{};
    final seconds = (json['durationSeconds'] as num?)?.toInt();
    return Video(
      id: json['id']?.toString() ?? '',
      title: json['title']?.toString() ?? 'Untitled video',
      channelName: (json['channelName'] ?? channelMap['displayName'] ?? channelMap['username'] ?? 'NEX Creator').toString(),
      thumbnailUrl: json['thumbnailUrl']?.toString() ?? '',
      views: (json['views'] as num?)?.toInt() ?? 0,
      duration: json['duration']?.toString() ?? _formatDuration(seconds),
      playbackUrl: json['playbackUrl']?.toString(),
      description: json['description']?.toString() ?? '',
    );
  }

  static String _formatDuration(int? seconds) {
    if (seconds == null || seconds < 0) return '';
    final minutes = seconds ~/ 60;
    final remaining = (seconds % 60).toString().padLeft(2, '0');
    return '$minutes:$remaining';
  }
}
