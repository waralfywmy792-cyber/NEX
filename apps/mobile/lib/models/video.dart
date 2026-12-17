class Video{
 const Video({required this.id,required this.title,required this.channelName,required this.thumbnailUrl,required this.views,required this.duration,this.playbackUrl,this.description=''});
 final String id,title,channelName,thumbnailUrl,duration,description;
 final int views;
 final String? playbackUrl;
 factory Video.fromJson(Map<String,dynamic> json){
  final raw=json['channel'];final channel=raw is Map<String,dynamic>?raw:const <String,dynamic>{};
  final seconds=(json['durationSeconds'] as num?)?.toInt();
  return Video(
   id:json['id']?.toString()??'',title:json['title']?.toString()??'Untitled video',
   channelName:(json['channelName']??channel['displayName']??channel['username']??'NEX Creator').toString(),
   thumbnailUrl:json['thumbnailUrl']?.toString()??'',views:(json['views'] as num?)?.toInt()??0,
   duration:json['duration']?.toString()??_duration(seconds),
   playbackUrl:json['playbackUrl']?.toString(),description:json['description']?.toString()??'',
  );
 }
 static String _duration(int? seconds){if(seconds==null||seconds<0)return '';return '${seconds~/60}:${(seconds%60).toString().padLeft(2,'0')}';}
}
