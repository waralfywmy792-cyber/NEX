class Video {
  const Video({
    required this.id,
    required this.title,
    required this.channelName,
    required this.thumbnailUrl,
    required this.views,
    required this.duration,
  });

  final String id;
  final String title;
  final String channelName;
  final String thumbnailUrl;
  final int views;
  final String duration;

  factory Video.fromJson(Map<String, dynamic> json) => Video(
        id: json['id'] as String,
        title: json['title'] as String,
        channelName: json['channelName'] as String,
        thumbnailUrl: json['thumbnailUrl'] as String,
        views: (json['views'] as num?)?.toInt() ?? 0,
        duration: json['duration'] as String? ?? '',
      );
}
