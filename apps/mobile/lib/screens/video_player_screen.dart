// ignore_for_file: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';
import '../models/video.dart';
class VideoPlayerScreen extends StatefulWidget{const VideoPlayerScreen({super.key,required this.video});final Video video;@override State<VideoPlayerScreen> createState()=>_VideoPlayerScreenState();}
class _VideoPlayerScreenState extends State<VideoPlayerScreen>{
 VideoPlayerController? _controller;bool _failed=false;
 @override void initState(){super.initState();final url=widget.video.playbackUrl;if(url==null||url.isEmpty){_failed=true;return;}final c=VideoPlayerController.networkUrl(Uri.parse(url));_controller=c;c.initialize().then((_){if(!mounted)return;setState((){});c.play();}).catchError((_){if(mounted)setState(()=>_failed=true);});c.addListener(_changed);}
 void _changed(){if(mounted)setState((){});}
 @override void dispose(){_controller?.removeListener(_changed);_controller?.dispose();super.dispose();}
 String _time(Duration d)=>'${d.inMinutes.remainder(60)}:${d.inSeconds.remainder(60).toString().padLeft(2,'0')}';
 @override Widget build(BuildContext context){final c=_controller;final ready=c?.value.isInitialized==true;return Scaffold(appBar:AppBar(title:Text(widget.video.channelName)),body:ListView(children:[
  AspectRatio(aspectRatio:ready?c!.value.aspectRatio:16/9,child:Container(color:Colors.black,alignment:Alignment.center,child:_failed?const Text('الفيديو ده مش متاح للتشغيل حالياً.'):!ready?const CircularProgressIndicator():GestureDetector(onTap:()=>c.value.isPlaying?c.pause():c.play(),child:Stack(alignment:Alignment.center,children:[VideoPlayer(c),if(!c.value.isPlaying)const Icon(Icons.play_circle_fill,size:68,color:Colors.white)])))),
  if(ready)Padding(padding:const EdgeInsets.symmetric(horizontal:12),child:Row(children:[Text(_time(c!.value.position),style:const TextStyle(fontSize:12)),Expanded(child:Slider(value:c.value.duration.inMilliseconds==0?0:(c.value.position.inMilliseconds/c.value.duration.inMilliseconds).clamp(0.0,1.0),onChanged:(v)=>c.seekTo(Duration(milliseconds:(c.value.duration.inMilliseconds*v).round())))),Text(_time(c.value.duration),style:const TextStyle(fontSize:12))])),
  Padding(padding:const EdgeInsets.all(16),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text(widget.video.title,style:const TextStyle(fontSize:20,fontWeight:FontWeight.bold)),const SizedBox(height:8),Text('${widget.video.channelName} · ${widget.video.views} مشاهدة',style:TextStyle(color:Colors.grey.shade400)),if(widget.video.description.isNotEmpty)...[const SizedBox(height:14),Text(widget.video.description)]])),
 ]));}
}
