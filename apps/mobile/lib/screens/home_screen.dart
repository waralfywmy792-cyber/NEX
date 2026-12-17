// ignore_for_file: deprecated_member_use
import 'package:flutter/material.dart';
import '../models/video.dart';
import '../services/api_client.dart';
import 'account_screen.dart';
import 'upload_screen.dart';
import 'video_player_screen.dart';
import 'shorts_screen.dart';
const _purple=Color(0xFF9B7BFF);
class HomeScreen extends StatefulWidget{const HomeScreen({super.key});@override State<HomeScreen> createState()=>_HomeScreenState();}
class _HomeScreenState extends State<HomeScreen>{
 final ApiClient _api=ApiClient();final TextEditingController _search=TextEditingController();late Future<List<Video>> _videos;int _tab=0;String _category='الكل';bool _searching=false,_preview=false;
 @override void initState(){super.initState();_videos=_load();}
 Future<List<Video>> _load() async {
  try {
    if ((_tab == 2 || _tab == 3) && !_api.isSignedIn) return <Video>[];
    final result = _tab == 2
        ? await _api.fetchSubscriptions()
        : _tab == 3
            ? await _api.fetchLibraryVideos()
            : await _api.fetchVideos(category: _category, query: _search.text, shorts: _tab == 1);
    if (mounted) setState(() => _preview = false);
    return result;
  } catch (_) {
    if (mounted) setState(() => _preview = true);
    return _demo;
  }
 }
 @override void dispose(){_search.dispose();_api.close();super.dispose();}
 void _reload()=>setState(()=>_videos=_load());
 Future<void> _account() async {
  final ok = await Navigator.push<bool>(context, MaterialPageRoute(builder: (_) => AccountScreen(api: _api)));
  if (!mounted) return;
  if (ok == true) _reload();
}
 Future<void> _upload() async {
  if (!_api.isSignedIn) {
    await _account();
    if (!mounted || !_api.isSignedIn) return;
  }
  final ok = await Navigator.push<bool>(context, MaterialPageRoute(builder: (_) => UploadScreen(api: _api)));
  if (!mounted) return;
  if (ok == true) _reload();
}
 @override Widget build(BuildContext context)=>Scaffold(
  appBar:AppBar(title:const Text('NEX',style:TextStyle(fontWeight:FontWeight.w900,letterSpacing:2,fontSize:25)),actions:[
   IconButton(onPressed:_upload,icon:const Icon(Icons.video_call_outlined),tooltip:'رفع فيديو'),
   IconButton(onPressed:()=>setState(()=>_searching=!_searching),icon:Icon(_searching?Icons.close:Icons.search),tooltip:'بحث'),
   IconButton(onPressed:_account,icon:const Icon(Icons.account_circle_outlined),tooltip:'الحساب'),const SizedBox(width:4)]),
  body:Column(children:[
   if(_searching)Padding(padding:const EdgeInsets.fromLTRB(16,0,16,12),child:TextField(controller:_search,textInputAction:TextInputAction.search,onSubmitted:(_)=>_reload(),decoration:InputDecoration(hintText:'ابحث عن فيديو أو قناة',prefixIcon:const Icon(Icons.search),suffixIcon:IconButton(icon:const Icon(Icons.clear),onPressed:(){_search.clear();_reload();}),filled:true,border:OutlineInputBorder(borderRadius:BorderRadius.circular(16),borderSide:BorderSide.none)))),
   if(_tab==0)_categories(),
   Expanded(child:FutureBuilder<List<Video>>(future:_videos,builder:(context,snapshot){
    if(snapshot.connectionState==ConnectionState.waiting)return const Center(child:CircularProgressIndicator());
    final videos=snapshot.data??_demo;
    if (_tab == 1) return ShortsFeed(videos: videos);
    if (_tab == 2 && !_api.isSignedIn) return _empty(Icons.subscriptions_outlined, 'الاشتراكات', 'سجّل الدخول أولاً لمتابعة قنواتك.');
    if (_tab == 3 && !_api.isSignedIn) return _empty(Icons.person_outline, 'مكتبتك', 'سجّل الدخول لعرض سجل المشاهدة والفيديوهات المحفوظة.');
    if (_tab == 2 && videos.isEmpty) return _empty(Icons.subscriptions_outlined, 'لسه مفيش اشتراكات', 'اشترك في قناة وسيظهر محتواها هنا.');
    if (_tab == 3 && videos.isEmpty) return _empty(Icons.video_library_outlined, 'مكتبتك فاضية', 'الفيديوهات التي تحفظها أو تشاهدها ستظهر هنا.');
    if(videos.isEmpty)return _empty(Icons.video_library_outlined,'مفيش فيديوهات لسه','جرّب البحث بكلمة مختلفة.');
    return RefreshIndicator(onRefresh:()async{_reload();await _videos;},child:ListView(physics:const AlwaysScrollableScrollPhysics(),padding:const EdgeInsets.only(bottom:20),children:[
     if(_preview)Container(margin:const EdgeInsets.fromLTRB(14,2,14,12),padding:const EdgeInsets.all(11),decoration:BoxDecoration(color:const Color(0xFF292238),borderRadius:BorderRadius.circular(12)),child:const Row(children:[Icon(Icons.info_outline,color:_purple,size:19),SizedBox(width:9),Expanded(child:Text('وضع المعاينة · اربط خادم NEX لعرض الفيديوهات الحقيقية.',style:TextStyle(fontSize:12)))])),
     for(final video in videos)_card(video),
    ]));
   })),
  ]),
  bottomNavigationBar:NavigationBar(selectedIndex:_tab,onDestinationSelected:(index)=>setState((){_tab=index;_videos=_load();}),destinations:const[
   NavigationDestination(icon:Icon(Icons.home_outlined),selectedIcon:Icon(Icons.home),label:'الرئيسية'),
   NavigationDestination(icon:Icon(Icons.play_circle_outline),label:'Shorts'),
   NavigationDestination(icon:Icon(Icons.subscriptions_outlined),label:'الاشتراكات'),
   NavigationDestination(icon:Icon(Icons.person_outline),label:'أنت')]));
 Widget _categories()=>SizedBox(height:54,child:ListView(scrollDirection:Axis.horizontal,padding:const EdgeInsets.symmetric(horizontal:14,vertical:6),children:['الكل','ترفيه','تعليم','تقنية','رياضة','موسيقى','ألعاب','أخبار'].map((item)=>Padding(padding:const EdgeInsets.only(right:8),child:ChoiceChip(label:Text(item),selected:_category==item,onSelected:(_)=>setState((){_category=item;_videos=_load();}),selectedColor:_purple,labelStyle:TextStyle(color:_category==item?Colors.black:Colors.white,fontWeight:FontWeight.w600)))).toList()));
 Widget _card(Video v)=>Card(margin:const EdgeInsets.fromLTRB(12,4,12,16),clipBehavior:Clip.antiAlias,child:InkWell(onTap:()=>Navigator.push(context,MaterialPageRoute(builder:(_)=>VideoPlayerScreen(video:v))),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
  AspectRatio(aspectRatio:16/9,child:Stack(fit:StackFit.expand,children:[
   if(v.thumbnailUrl.isNotEmpty)Image.network(v.thumbnailUrl,fit:BoxFit.cover,errorBuilder:(_,__,___)=>_fallback())else _fallback(),
   if(v.duration.isNotEmpty)Positioned(right:9,bottom:9,child:Container(padding:const EdgeInsets.symmetric(horizontal:7,vertical:3),decoration:BoxDecoration(color:Colors.black87,borderRadius:BorderRadius.circular(5)),child:Text(v.duration,style:const TextStyle(fontSize:12,fontWeight:FontWeight.bold)))),
   const Center(child:Icon(Icons.play_circle_fill,size:54,color:Colors.white70))])),
  ListTile(contentPadding:const EdgeInsets.fromLTRB(13,5,8,8),leading:CircleAvatar(backgroundColor:const Color(0xFF34294F),child:Text(v.channelName.isEmpty?'N':v.channelName[0].toUpperCase(),style:const TextStyle(color:_purple,fontWeight:FontWeight.bold))),title:Text(v.title,maxLines:2,overflow:TextOverflow.ellipsis,style:const TextStyle(fontWeight:FontWeight.w700)),subtitle:Text('${v.channelName} · ${_views(v.views)} مشاهدة')),
 ])));
 Widget _fallback()=>const ColoredBox(color:Color(0xFF29252F),child:Center(child:Icon(Icons.movie_outlined,size:56)));
 Widget _empty(IconData icon,String title,String subtitle)=>Center(child:Padding(padding:const EdgeInsets.all(28),child:Column(mainAxisSize:MainAxisSize.min,children:[Icon(icon,size:58,color:_purple),const SizedBox(height:16),Text(title,style:const TextStyle(fontSize:19,fontWeight:FontWeight.bold)),const SizedBox(height:8),Text(subtitle,textAlign:TextAlign.center,style:TextStyle(color:Colors.grey.shade400))])));
 String _views(int n)=>n>=1000000?'${(n/1000000).toStringAsFixed(1)}M':n>=1000?'${(n/1000).toStringAsFixed(1)}K':n.toString();
}
const _demo=<Video>[
 Video(id:'demo-1',title:'أهلاً بك في NEX — اكتشف شيئاً جديداً',channelName:'NEX Studio',thumbnailUrl:'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1280&q=85',views:12800,duration:'02:14'),
 Video(id:'demo-2',title:'الموسيقى والإبداع والناس وراءهما',channelName:'NEX Creators',thumbnailUrl:'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=1280&q=85',views:8450,duration:'04:32'),
 Video(id:'demo-3',title:'قليل من الإلهام ليومك',channelName:'Daily Vision',thumbnailUrl:'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=1280&q=85',views:52300,duration:'08:09')];
