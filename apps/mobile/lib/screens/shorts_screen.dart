// ignore_for_file: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';
import '../models/video.dart';

class ShortsFeed extends StatelessWidget {
  const ShortsFeed({super.key, required this.videos});
  final List<Video> videos;

  @override
  Widget build(BuildContext context) {
    if (videos.isEmpty) {
      return const Center(child: Text('لسه مفيش Shorts. ارفع فيديو قصير عشان يظهر هنا.'));
    }
    return PageView.builder(
      scrollDirection: Axis.vertical,
      itemCount: videos.length,
      itemBuilder: (context, index) => _ShortTile(
        key: ValueKey(videos[index].id),
        video: videos[index],
      ),
    );
  }
}

class _ShortTile extends StatefulWidget {
  const _ShortTile({super.key, required this.video});
  final Video video;

  @override
  State<_ShortTile> createState() => _ShortTileState();
}

class _ShortTileState extends State<_ShortTile> {
  VideoPlayerController? _controller;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    final url = widget.video.playbackUrl;
    if (url == null || url.isEmpty) {
      _failed = true;
      return;
    }
    final controller = VideoPlayerController.networkUrl(Uri.parse(url));
    _controller = controller;
    controller.initialize().then((_) {
      if (!mounted) return;
      setState(() {});
      controller.setLooping(true);
      controller.play();
    }).catchError((_) {
      if (mounted) setState(() => _failed = true);
    });
    controller.addListener(_refresh);
  }

  void _refresh() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _controller?.removeListener(_refresh);
    _controller?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final controller = _controller;
    final ready = controller != null && controller.value.isInitialized;
    return Container(
      color: Colors.black,
      child: Stack(
        fit: StackFit.expand,
        children: [
          if (controller != null && controller.value.isInitialized)
            GestureDetector(
              onTap: () {
                if (controller.value.isPlaying) {
                  controller.pause();
                } else {
                  controller.play();
                }
              },
              child: Center(
                child: AspectRatio(
                  aspectRatio: controller.value.aspectRatio,
                  child: VideoPlayer(controller),
                ),
              ),
            )
          else
            Center(
              child: _failed
                  ? const Text('الفيديو القصير غير متاح.')
                  : const CircularProgressIndicator(),
            ),
          Positioned(
            left: 18,
            right: 86,
            bottom: 24,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  widget.video.title,
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                    shadows: [Shadow(blurRadius: 8, color: Colors.black)],
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  '@${widget.video.channelName}',
                  style: const TextStyle(
                    color: Colors.white,
                    shadows: [Shadow(blurRadius: 8, color: Colors.black)],
                  ),
                ),
              ],
            ),
          ),
          Positioned(
            right: 16,
            bottom: 30,
            child: Column(
              children: [
                IconButton(
                  onPressed: () {
                    if (controller == null || !controller.value.isInitialized) return;
                    if (controller.value.isPlaying) {
                      controller.pause();
                    } else {
                      controller.play();
                    }
                  },
                  icon: Icon(
                    controller?.value.isPlaying == true
                        ? Icons.pause_circle_filled
                        : Icons.play_circle_fill,
                    color: Colors.white,
                    size: 42,
                  ),
                ),
                const SizedBox(height: 10),
                const Icon(Icons.favorite_border, color: Colors.white, size: 30),
                Text(
                  widget.video.views.toString(),
                  style: const TextStyle(color: Colors.white, fontSize: 11),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
