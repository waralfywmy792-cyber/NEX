import 'package:flutter/material.dart';
import '../models/video.dart';
import '../services/api_client.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final ApiClient _api = ApiClient();
  late Future<List<Video>> _videos;

  @override
  void initState() {
    super.initState();
    _videos = _api.fetchVideos();
  }

  @override
  void dispose() {
    _api.close();
    super.dispose();
  }

  Future<void> _refresh() async {
    setState(() => _videos = _api.fetchVideos());
    await _videos;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('NEX', style: TextStyle(fontWeight: FontWeight.w900, letterSpacing: 1.5)),
        actions: [
          IconButton(onPressed: () {}, icon: const Icon(Icons.search), tooltip: 'Search'),
          IconButton(onPressed: () {}, icon: const Icon(Icons.account_circle_outlined), tooltip: 'Account'),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _refresh,
        child: FutureBuilder<List<Video>>(
          future: _videos,
          builder: (context, snapshot) {
            if (snapshot.connectionState == ConnectionState.waiting) {
              return const Center(child: CircularProgressIndicator());
            }
            if (snapshot.hasError) {
              return ListView(children: [
                const SizedBox(height: 130),
                const Icon(Icons.cloud_off, size: 48),
                const SizedBox(height: 12),
                Center(child: Text('Cannot connect to NEX API\n${snapshot.error}', textAlign: TextAlign.center)),
                Center(child: TextButton(onPressed: _refresh, child: const Text('Retry'))),
              ]);
            }
            final videos = snapshot.data ?? const <Video>[];
            if (videos.isEmpty) {
              return ListView(children: const [SizedBox(height: 150), Center(child: Text('No videos yet'))]);
            }
            return ListView.builder(
              physics: const AlwaysScrollableScrollPhysics(),
              itemCount: videos.length,
              itemBuilder: (context, index) {
                final video = videos[index];
                return Card(
                  margin: const EdgeInsets.only(bottom: 18),
                  clipBehavior: Clip.antiAlias,
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    AspectRatio(
                      aspectRatio: 16 / 9,
                      child: Image.network(
                        video.thumbnailUrl,
                        fit: BoxFit.cover,
                        errorBuilder: (_, __, ___) => const ColoredBox(
                          color: Color(0xFF29252F),
                          child: Center(child: Icon(Icons.play_circle_outline, size: 56)),
                        ),
                      ),
                    ),
                    ListTile(
                      leading: CircleAvatar(child: Text(video.channelName[0].toUpperCase())),
                      title: Text(video.title, maxLines: 2, overflow: TextOverflow.ellipsis),
                      subtitle: Text('${video.channelName} • ${video.views} views'),
                      trailing: Text(video.duration),
                    ),
                  ]),
                );
              },
            );
          },
        ),
      ),
      bottomNavigationBar: NavigationBar(
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), label: 'Home'),
          NavigationDestination(icon: Icon(Icons.video_library_outlined), label: 'Shorts'),
          NavigationDestination(icon: Icon(Icons.subscriptions_outlined), label: 'Subscriptions'),
          NavigationDestination(icon: Icon(Icons.person_outline), label: 'You'),
        ],
      ),
    );
  }
}
