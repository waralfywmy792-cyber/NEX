import 'package:flutter/material.dart';
import 'screens/chat_screen.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const NexApp());
}

class NexApp extends StatelessWidget {
  const NexApp({super.key});

  @override
  Widget build(BuildContext context) {
    const purple = Color(0xFF7459E6);
    return MaterialApp(
      title: 'NEX AI',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        brightness: Brightness.light,
        colorScheme: ColorScheme.fromSeed(seedColor: purple, brightness: Brightness.light),
        scaffoldBackgroundColor: const Color(0xFFFCFCFE),
        fontFamily: 'Roboto',
        appBarTheme: const AppBarTheme(
          backgroundColor: Colors.white,
          foregroundColor: Color(0xFF292936),
          centerTitle: false,
        ),
      ),
      home: const ChatScreen(),
    );
  }
}
