import 'package:flutter/material.dart';
import '../models/video.dart';
import '../services/api_client.dart';

const _purple = Color(0xFF9B7BFF);
const _demoVideos = <Video>[
  Video(id: 'demo-1', title: 'Welcome to NEX — discover something new', channelName: 'NEX Studio', thumbnailUrl: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1280&q=85', views: 12800, duration: '02:14'),
  Video(id: 'demo-2', title: 'Music, creativity and the people behind it', channelName: 'NEX Creators', thumbnailUrl: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=1280&q=85', views: 8450, duration: '04:32'),
  Video(id: 'demo-3', title: 'A little inspiration for your day', channelName: 'Daily Vision', thumbnailUrl: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=1280&q=85', views: 52300, duration: '08:09'),
  Video(id: 'demo-4', title: 'Explore beautiful places around the world', channelName: 'Open World', thumbnailUrl: 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=1280&q=85', views: 21900, duration: '06:18'),
];

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});
  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final ApiClient _api = ApiClient();
  final TextEditingController _search = TextEditingController();
  late Future<List<Video>> _videos;
  int _tab = 0;
  String _category = 'All';
  bool _searching = false;
  bool _usingDemo = false;

  @override
  void initState() {
    super.initState();
    _videos = _loadVideos();
  }

  Future<List<Video>> _loadVideos() async {
    try {
      final result = await _api.fetchVideos();
      _usingDemo = false;
      return result;
    } catch (_) {
      _usingDemo = true;
      return _demoVideos;
    }
  }

  @override
  void dispose() {
    _search.dispose();
    _api.close();
    super.dispose();
  }

  Future<void> _refresh() async {
    setState(() => _videos = _loadVideos());
    await _videos;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('NEX', style: TextStyle(fontWeight: FontWeight.w900, letterSpacing: 2, fontSize: 25)),
        actions: [
          IconButton(onPressed: () => setState(() => _searching = !_searching), icon: Icon(_searching ? Icons.close : Icons.search), tooltip: 'Search'),
          IconButton(onPressed: () => _showMessage('Your account', 'Account sign-in will be connected to the NEX service.'), icon: const Icon(Icons.account_circle_outlined), tooltip: 'Account'),
          const SizedBox(width: 4),
        ],
      ),
      body: Column(children: [
        if (_searching)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
            child: TextField(
              controller: _search,
              autofocus: true,
              onChanged: (_) => setState(() {}),
              decoration: InputDecoration(
                hintText: 'Search videos and creators',
                prefixIcon: const Icon(Icons.search),
                suffixIcon: IconButton(icon: const Icon(Icons.clear), onPressed: () { _search.clear(); setState(() {}); }),
                filled: true, border: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide.none),
              ),
            ),
          ),
        if (_tab == 0) _categoryBar(),
        Expanded(child: FutureBuilder<List<Video>>(
          future: _videos,
          builder: (context, snapshot) {
            if (snapshot.connectionState == ConnectionState.waiting) return const Center(child: CircularProgressIndicator());
            final all = snapshot.data ?? _demoVideos;
            final q = _search.text.trim().toLowerCase();
            final filtered = all.where((v) {
              final matchesSearch = q.isEmpty || v.title.toLowerCase().contains(q) || v.channelName.toLowerCase().contains(q);
              return matchesSearch;
            }).toList();
            if (_tab == 1) return _emptyTab(Icons.play_circle_outline, 'Shorts are coming soon', 'Vertical short videos will appear here.');
            if (_tab == 2) return _emptyTab(Icons.subscriptions_outlined, 'Your subscriptions', 'Follow creators to see their latest videos here.');
            if (_tab == 3) return _emptyTab(Icons.person_outline, 'Welcome to NEX', 'Sign-in and your personal library will be available here.');
            if (filtered.isEmpty) return _emptyTab(Icons.search_off, 'No results found', 'Try another title or creator name.');
            return RefreshIndicator(
              onRefresh: _refresh,
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.only(bottom: 20),
                children: [
                  if (_usingDemo)
                    Container(
                      margin: const EdgeInsets.fromLTRB(14, 2, 14, 12),
                      padding: const EdgeInsets.all(11),
                      decoration: BoxDecoration(color: const Color(0xFF292238), borderRadius: BorderRadius.circular(12)),
                      child: const Row(children: [Icon(Icons.info_outline, color: _purple, size: 19), SizedBox(width: 9), Expanded(child: Text('Preview mode · Connect the NEX server to load live videos.', style: TextStyle(fontSize: 12)))]),
                    ),
                  for (final video in filtered) _videoCard(video),
                ],
              ),
            );
          },
        )),
      ]),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (index) => setState(() => _tab = index),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'Home'),
          NavigationDestination(icon: Icon(Icons.play_circle_outline), label: 'Shorts'),
          NavigationDestination(icon: Icon(Icons.subscriptions_outlined), label: 'Subscriptions'),
          NavigationDestination(icon: Icon(Icons.person_outline), label: 'You'),
        ],
      ),
    );
  }

  Widget _categoryBar() => SizedBox(
    height: 54,
    child: ListView(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
      children: ['All', 'Music', 'Gaming', 'Travel', 'Live', 'Technology'].map((item) => Padding(
        padding: const EdgeInsets.only(right: 8),
        child: ChoiceChip(label: Text(item), selected: _category == item, onSelected: (_) => setState(() => _category = item), selectedColor: _purple, labelStyle: TextStyle(color: _category == item ? Colors.black : Colors.white, fontWeight: FontWeight.w600)),
      )).toList(),
    ),
  );

  Widget _videoCard(Video video) => Card(
    margin: const EdgeInsets.fromLTRB(12, 4, 12, 16),
    clipBehavior: Clip.antiAlias,
    child: InkWell(
      onTap: () => _showVideo(video),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        AspectRatio(aspectRatio: 16 / 9, child: Stack(fit: StackFit.expand, children: [
          Image.network(video.thumbnailUrl, fit: BoxFit.cover, errorBuilder: (_, __, ___) => const ColoredBox(color: Color(0xFF29252F), child: Icon(Icons.movie_outlined, size: 56))),
          Positioned(right: 9, bottom: 9, child: Container(padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3), decoration: BoxDecoration(color: Colors.black87, borderRadius: BorderRadius.circular(5)), child: Text(video.duration, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold)))),
          const Center(child: Icon(Icons.play_circle_fill, size: 54, color: Colors.white70)),
        ])),
        ListTile(
          contentPadding: const EdgeInsets.fromLTRB(13, 5, 8, 8),
          leading: CircleAvatar(backgroundColor: const Color(0xFF34294F), child: Text(video.channelName.isEmpty ? 'N' : video.channelName[0].toUpperCase(), style: const TextStyle(color: _purple, fontWeight: FontWeight.bold))),
          title: Text(video.title, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700)),
          subtitle: Text('${video.channelName}  ·  ${_formatViews(video.views)} views'),
          trailing: IconButton(icon: const Icon(Icons.more_vert), onPressed: () => _showMessage('Video options', 'More actions will be available when video accounts are connected.')),
        ),
      ]),
    ),
  );

  Widget _emptyTab(IconData icon, String title, String subtitle) => Center(child: Padding(padding: const EdgeInsets.all(28), child: Column(mainAxisSize: MainAxisSize.min, children: [Icon(icon, size: 58, color: _purple), const SizedBox(height: 16), Text(title, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.bold)), const SizedBox(height: 8), Text(subtitle, textAlign: TextAlign.center, style: TextStyle(color: Colors.grey.shade400))])));

  void _showVideo(Video video) => showModalBottomSheet<void>(
    context: context, isScrollControlled: true, backgroundColor: const Color(0xFF1B1921),
    builder: (context) => SafeArea(child: Padding(padding: const EdgeInsets.all(20), child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
      ClipRRect(borderRadius: BorderRadius.circular(14), child: AspectRatio(aspectRatio: 16 / 9, child: Image.network(video.thumbnailUrl, fit: BoxFit.cover, errorBuilder: (_, __, ___) => const ColoredBox(color: Colors.black, child: Icon(Icons.movie, size: 50))))),
      const SizedBox(height: 16), Text(video.title, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold)), const SizedBox(height: 7),
      Text('${video.channelName} · ${_formatViews(video.views)} views · ${video.duration}', style: TextStyle(color: Colors.grey.shade400)),
      const SizedBox(height: 14), const Text('Video playback will be enabled when the NEX upload and streaming service is connected.'),
      const SizedBox(height: 12), Align(alignment: Alignment.centerRight, child: TextButton(onPressed: () => Navigator.pop(context), child: const Text('Close'))),
    ]))),
  );

  void _showMessage(String title, String message) => showDialog<void>(context: context, builder: (context) => AlertDialog(title: Text(title), content: Text(message), actions: [TextButton(onPressed: () => Navigator.pop(context), child: const Text('OK'))]));

  String _formatViews(int count) => count >= 1000000 ? '${(count / 1000000).toStringAsFixed(1)}M' : count >= 1000 ? '${(count / 1000).toStringAsFixed(1)}K' : count.toString();
}
