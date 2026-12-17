// ignore_for_file: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';
import '../models/video.dart';

class VideoPlayerScreen extends StatefulWidget {
  const VideoPlayerScreen({super.key, required this.video});
  final Video video;

  @override
  State<VideoPlayerScreen> createState() => _VideoPlayerScreenState();
}

class _VideoPlayerScreenState extends State<VideoPlayerScreen> {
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
      controller.play();
    }).catchError((_) {
      if (mounted) setState(() => _failed = true);
    });
    controller.addListener(_onChanged);
  }

  void _onChanged() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _controller?.removeListener(_onChanged);
    _controller?.dispose();
    super.dispose();
  }

  String _formatTime(Duration value) {
    final minutes = value.inMinutes.remainder(60);
    final seconds = value.inSeconds.remainder(60).toString().padLeft(2, '0');
    return '$minutes:$seconds';
  }

  @override
  Widget build(BuildContext context) {
    final controller = _controller;
    final initialized = controller != null && controller.value.isInitialized;

    return Scaffold(
      appBar: AppBar(title: Text(widget.video.channelName)),
      body: ListView(
        children: [
          AspectRatio(
            aspectRatio: initialized ? controller.value.aspectRatio : 16 / 9,
            child: Container(
              color: Colors.black,
              alignment: Alignment.center,
              child: _failed
                  ? const Text('الفيديو ده مش متاح للتشغيل حالياً.')
                  : !initialized
                      ? const CircularProgressIndicator()
                      : GestureDetector(
                          onTap: () {
                            if (controller.value.isPlaying) {
                              controller.pause();
                            } else {
                              controller.play();
                            }
                          },
                          child: Stack(
                            alignment: Alignment.center,
                            children: [
                              VideoPlayer(controller),
                              if (!controller.value.isPlaying)
                                const Icon(
                                  Icons.play_circle_fill,
                                  size: 68,
                                  color: Colors.white,
                                ),
                            ],
                          ),
                        ),
            ),
          ),
          if (initialized)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Row(
                children: [
                  Text(_formatTime(controller.value.position),
                      style: const TextStyle(fontSize: 12)),
                  Expanded(
                    child: Slider(
                      value: controller.value.duration.inMilliseconds == 0
                          ? 0
                          : (controller.value.position.inMilliseconds /
                                  controller.value.duration.inMilliseconds)
                              .clamp(0.0, 1.0),
                      onChanged: (value) => controller.seekTo(
                        Duration(
                          milliseconds:
                              (controller.value.duration.inMilliseconds * value)
                                  .round(),
                        ),
                      ),
                    ),
                  ),
                  Text(_formatTime(controller.value.duration),
                      style: const TextStyle(fontSize: 12)),
                ],
              ),
            ),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(widget.video.title,
                    style: const TextStyle(
                        fontSize: 20, fontWeight: FontWeight.bold)),
                const SizedBox(height: 8),
                Text(
                  '${widget.video.channelName} · ${widget.video.views} مشاهدة',
                  style: TextStyle(color: Colors.grey.shade400),
                ),
                if (widget.video.description.isNotEmpty) ...[
                  const SizedBox(height: 14),
                  Text(widget.video.description),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
