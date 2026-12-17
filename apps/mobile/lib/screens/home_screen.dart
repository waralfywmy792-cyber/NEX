// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import '../models/video.dart';
import '../services/api_client.dart';
import 'account_screen.dart';
import 'upload_screen.dart';
import 'video_player_screen.dart';

const _purple = Color(0xFF9B7BFF);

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
  String _category = 'الكل';
  bool _searching = false;
  bool _usingPreview = false;

  @override
  void initState() {
    super.initState();
    _videos = _loadVideos();
  }

  Future<List<Video>> _loadVideos() async {
    try {
      final items = await _api.fetchVideos(category: _category, query: _search.text, shorts: _tab == 1);
      if (mounted) setState(() => _usingPreview = false);
      return items;
    } catch (_) {
      if (mounted) setState(() => _usingPreview = true);
      return _previewVideos;
    }
  }

  @override
  void dispose() {
    _search.dispose();
    _api.close();
    super.dispose();
  }

  void _reload() => setState(() => _videos = _loadVideos());

  Future<void> _openAccount() async {
    final changed = await Navigator.push<bool>(context, MaterialPageRoute(builder: (_) => AccountScreen(api: _api)));
    if (changed == true) _reload();
  }

  Future<void> _openUpload() async {
    if (!_api.isSignedIn) {
      await _openAccount();
      if (!_api.isSignedIn) return;
    }
    final uploaded = await Navigator.push<bool>(context, MaterialPageRoute(builder: (_) => UploadScreen(api: _api)));
    if (uploaded == true) _reload();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('NEX', style: TextStyle(fontWeight: FontWeight.w900, letterSpacing: 2, fontSize: 25)),
        actions: [
          IconButton(onPressed: _openUpload, icon: const Icon(Icons.video_call_outlined), tooltip: 'رفع فيديو'),
          IconButton(onPressed: () => setState(() => _searching = !_searching), icon: Icon(_searching ? Icons.close : Icons.search), tooltip: 'بحث'),
          IconButton(onPressed: _openAccount, icon: const Icon(Icons.account_circle_outlined), tooltip: 'الحساب'),
          const SizedBox(width: 4),
        ],
      ),
      body: Column(children: [
        if (_searching)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
            child: TextField(
              controller: _search,
              textInputAction: TextInputAction.search,
              onSubmitted: (_) => _reload(),
              decoration: InputDecoration(
                hintText: 'ابحث عن فيديو أو قناة',
                prefixIcon: const Icon(Icons.search),
                suffixIcon: IconButton(icon: const Icon(Icons.clear), onPressed: () { _search.clear(); _reload(); }),
                filled: true,
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide.none),
              ),
            ),
          ),
        if (_tab == 0) _categoryBar(),
        Expanded(
          child: FutureBuilder<List<Video>>(
            future: _videos,
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting) return const Center(child: CircularProgressIndicator());
              final videos = snapshot.data ?? _previewVideos;
              if (_tab == 2) return _empty(Icons.subscriptions_outlined, 'الاشتراكات', 'سجّل الدخول واشترك في القنوات لمتابعة فيديوهاتها.');
              if (_tab == 3) return _empty(Icons.person_outline, 'حسابك على NEX', 'ملفك الشخصي ومكتبتك سيظهران هنا بعد ربط الحسابات.');
              if (videos.isEmpty) return _empty(Icons.video_library_outlined, 'مفيش فيديوهات لسه', 'ارجع لاحقاً أو جرّب البحث بكلمة مختلفة.');
              return RefreshIndicator(
                onRefresh: () async { _reload(); await _videos; },
                child: ListView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.only(bottom: 20),
                  children: [
                    if (_usingPreview)
                      Container(
                        margin: const EdgeInsets.fromLTRB(14, 2, 14, 12),
                        padding: const EdgeInsets.all(11),
                        decoration: BoxDecoration(color: const Color(0xFF292238), borderRadius: BorderRadius.circular(12)),
                        child: const Row(children: [Icon(Icons.info_outline, color: _purple, size: 19), SizedBox(width: 9), Expanded(child: Text('وضع المعاينة · اربط خادم NEX لعرض الفيديوهات الحقيقية.', style: TextStyle(fontSize: 12)))]),
                      ),
                    for (final video in videos) _videoCard(video),
                  ],
                ),
              );
            },
          ),
        ),
      ]),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (index) {
          setState(() { _tab = index; _videos = _loadVideos(); });
        },
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'الرئيسية'),
          NavigationDestination(icon: Icon(Icons.play_circle_outline), label: 'Shorts'),
          NavigationDestination(icon: Icon(Icons.subscriptions_outlined), label: 'الاشتراكات'),
          NavigationDestination(icon: Icon(Icons.person_outline), label: 'أنت'),
        ],
      ),
    );
  }

  Widget _categoryBar() => SizedBox(
    height: 54,
    child: ListView(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
      children: ['الكل', 'ترفيه', 'تعليم', 'تقنية', 'رياضة', 'موسيقى', 'ألعاب', 'أخبار'].map((item) => Padding(
        padding: const EdgeInsets.only(right: 8),
        child: ChoiceChip(
          label: Text(item), selected: _category == item,
          onSelected: (_) { setState(() { _category = item; _videos = _loadVideos(); }); },
          selectedColor: _purple,
          labelStyle: TextStyle(color: _category == item ? Colors.black : Colors.white, fontWeight: FontWeight.w600),
        ),
      )).toList(),
    ),
  );

  Widget _videoCard(Video video) => Card(
    margin: const EdgeInsets.fromLTRB(12, 4, 12, 16),
    clipBehavior: Clip.antiAlias,
    child: InkWell(
      onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => VideoPlayerScreen(video: video))),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        AspectRatio(
          aspectRatio: 16 / 9,
          child: Stack(fit: StackFit.expand, children: [
            if (video.thumbnailUrl.isNotEmpty)
              Image.network(video.thumbnailUrl, fit: BoxFit.cover, errorBuilder: (_, __, ___) => _thumbnailFallback())
            else
              _thumbnailFallback(),
            if (video.duration.isNotEmpty)
              Positioned(right: 9, bottom: 9, child: Container(padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3), decoration: BoxDecoration(color: Colors.black87, borderRadius: BorderRadius.circular(5)), child: Text(video.duration, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold)))),
            const Center(child: Icon(Icons.play_circle_fill, size: 54, color: Colors.white70)),
          ]),
        ),
        ListTile(
          contentPadding: const EdgeInsets.fromLTRB(13, 5, 8, 8),
          leading: CircleAvatar(backgroundColor: const Color(0xFF34294F), child: Text(video.channelName.isEmpty ? 'N' : video.channelName[0].toUpperCase(), style: const TextStyle(color: _purple, fontWeight: FontWeight.bold))),
          title: Text(video.title, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700)),
          subtitle: Text('${video.channelName}  ·  ${_formatViews(video.views)} مشاهدة'),
          trailing: IconButton(icon: const Icon(Icons.more_vert), onPressed: () => _message('خيارات الفيديو', 'المزيد من الخيارات ستتوفر بعد ربط الحسابات.')),
        ),
      ]),
    ),
  );

  Widget _thumbnailFallback() => const ColoredBox(color: Color(0xFF29252F), child: Center(child: Icon(Icons.movie_outlined, size: 56)));

  Widget _empty(IconData icon, String title, String subtitle) => Center(child: Padding(padding: const EdgeInsets.all(28), child: Column(mainAxisSize: MainAxisSize.min, children: [Icon(icon, size: 58, color: _purple), const SizedBox(height: 16), Text(title, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.bold)), const SizedBox(height: 8), Text(subtitle, textAlign: TextAlign.center, style: TextStyle(color: Colors.grey.shade400))])));

  void _message(String title, String message) => showDialog<void>(context: context, builder: (context) => AlertDialog(title: Text(title), content: Text(message), actions: [TextButton(onPressed: () => Navigator.pop(context), child: const Text('حسناً'))]));

  String _formatViews(int count) => count >= 1000000 ? '${(count / 1000000).toStringAsFixed(1)}M' : count >= 1000 ? '${(count / 1000).toStringAsFixed(1)}K' : count.toString();
}

const _previewVideos = <Video>[
  Video(id: 'demo-1', title: 'أهلاً بك في NEX — اكتشف شيئاً جديداً', channelName: 'NEX Studio', thumbnailUrl: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1280&q=85', views: 12800, duration: '02:14'),
  Video(id: 'demo-2', title: 'الموسيقى والإبداع والناس وراءهما', channelName: 'NEX Creators', thumbnailUrl: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=1280&q=85', views: 8450, duration: '04:32'),
  Video(id: 'demo-3', title: 'قليل من الإلهام ليومك', channelName: 'Daily Vision', thumbnailUrl: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=1280&q=85', views: 52300, duration: '08:09'),
];
