import 'package:flutter/material.dart';
import '../services/ai_client.dart';

class ChatScreen extends StatefulWidget {
  const ChatScreen({super.key});

  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  final NexAiClient _client = NexAiClient();
  final TextEditingController _input = TextEditingController();
  final ScrollController _scroll = ScrollController();
  final List<Map<String, String>> _messages = [];
  bool _sending = false;

  @override
  void dispose() {
    _input.dispose();
    _scroll.dispose();
    _client.close();
    super.dispose();
  }

  Future<void> _send([String? suggestion]) async {
    final text = (suggestion ?? _input.text).trim();
    if (text.isEmpty || _sending) return;
    setState(() {
      _messages.add({'role': 'user', 'content': text});
      _input.clear();
      _sending = true;
    });
    _jumpToBottom();
    try {
      final answer = await _client.reply(_messages
          .skip(_messages.length > 24 ? _messages.length - 24 : 0)
          .map((item) => {'role': item['role']!, 'content': item['content']!})
          .toList());
      if (!mounted) return;
      setState(() => _messages.add({'role': 'assistant', 'content': answer}));
    } catch (error) {
      if (!mounted) return;
      setState(() => _messages.add({
            'role': 'assistant',
            'content': 'تعذر إكمال الطلب: ${error.toString().replaceFirst('Exception: ', '')}',
          }));
    } finally {
      if (mounted) {
        setState(() => _sending = false);
        _jumpToBottom();
      }
    }
  }

  void _jumpToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) {
        _scroll.animateTo(
          _scroll.position.maxScrollExtent,
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOut,
        );
      }
    });
  }

  void _newChat() {
    setState(() => _messages.clear());
  }

  @override
  Widget build(BuildContext context) {
    const purple = Color(0xFF7459E6);
    return Scaffold(
      backgroundColor: const Color(0xFFFCFCFE),
      appBar: AppBar(
        backgroundColor: Colors.white,
        surfaceTintColor: Colors.white,
        elevation: 0,
        titleSpacing: 20,
        title: const Row(
          children: [
            _BrandMark(),
            SizedBox(width: 10),
            Text('NEX', style: TextStyle(fontWeight: FontWeight.w800, letterSpacing: 1.2)),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'محادثة جديدة',
            onPressed: _newChat,
            icon: const Icon(Icons.add_comment_outlined),
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: Column(
        children: [
          Expanded(
            child: _messages.isEmpty
                ? _welcome(purple)
                : ListView.builder(
                    controller: _scroll,
                    padding: const EdgeInsets.fromLTRB(16, 20, 16, 24),
                    itemCount: _messages.length + (_sending ? 1 : 0),
                    itemBuilder: (context, index) {
                      if (_sending && index == _messages.length) {
                        return const _TypingBubble();
                      }
                      final message = _messages[index];
                      final user = message['role'] == 'user';
                      return _MessageBubble(text: message['content']!, user: user);
                    },
                  ),
          ),
          SafeArea(
            top: false,
            child: Container(
              padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
              decoration: const BoxDecoration(
                color: Colors.white,
                border: Border(top: BorderSide(color: Color(0xFFEDEDF2))),
              ),
              child: Column(
                children: [
                  Container(
                    decoration: BoxDecoration(
                      color: const Color(0xFFFAFAFC),
                      border: Border.all(color: const Color(0xFFE8E7EF)),
                      borderRadius: BorderRadius.circular(18),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _input,
                            minLines: 1,
                            maxLines: 5,
                            textInputAction: TextInputAction.newline,
                            decoration: const InputDecoration(
                              hintText: 'اكتب رسالتك إلى NEX...',
                              hintStyle: TextStyle(color: Color(0xFFAAAAB5), fontSize: 14),
                              border: InputBorder.none,
                              contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: 15),
                            ),
                            onSubmitted: (_) => _send(),
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.all(7),
                          child: IconButton.filled(
                            onPressed: _sending ? null : _send,
                            style: IconButton.styleFrom(
                              backgroundColor: purple,
                              foregroundColor: Colors.white,
                              disabledBackgroundColor: const Color(0xFFC9C2E8),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                            ),
                            icon: const Icon(Icons.arrow_upward_rounded),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    'قد يخطئ الذكاء الاصطناعي، راجع المعلومات المهمة.',
                    style: TextStyle(color: Color(0xFFAAAAB5), fontSize: 10),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _welcome(Color purple) {
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 62,
              height: 62,
              decoration: BoxDecoration(
                color: const Color(0xFFF0ECFF),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Icon(Icons.auto_awesome_rounded, color: purple, size: 31),
            ),
            const SizedBox(height: 22),
            const Text('أهلاً بك في NEX', style: TextStyle(fontSize: 27, fontWeight: FontWeight.w700)),
            const SizedBox(height: 9),
            const Text(
              'فكّر، اكتب، تعلّم، وأنجز. ابدأ بسؤال أو فكرة تدور في بالك.',
              textAlign: TextAlign.center,
              style: TextStyle(color: Color(0xFF9293A0), height: 1.8, fontSize: 13),
            ),
            const SizedBox(height: 26),
            _SuggestionCard(
              icon: Icons.lightbulb_outline,
              title: 'اشرح لي موضوعاً',
              subtitle: 'بأسلوب بسيط وأمثلة واضحة',
              onTap: () => _send('اشرح لي فكرة معقدة بطريقة بسيطة مع أمثلة.'),
            ),
            _SuggestionCard(
              icon: Icons.edit_note_rounded,
              title: 'ساعدني في الكتابة',
              subtitle: 'رسائل وأفكار ومحتوى',
              onTap: () => _send('ساعدني في كتابة نص احترافي.'),
            ),
            _SuggestionCard(
              icon: Icons.code_rounded,
              title: 'ساعدني في البرمجة',
              subtitle: 'افهم الكود واكتشف الأخطاء',
              onTap: () => _send('ساعدني في البرمجة وشرح الأكواد.'),
            ),
          ],
        ),
      ),
    );
  }
}

class _BrandMark extends StatelessWidget {
  const _BrandMark();

  @override
  Widget build(BuildContext context) => Container(
        width: 29,
        height: 29,
        decoration: BoxDecoration(
          gradient: const LinearGradient(colors: [Color(0xFF927BF4), Color(0xFF6045D2)]),
          borderRadius: BorderRadius.circular(9),
        ),
        child: const Icon(Icons.auto_awesome, color: Colors.white, size: 17),
      );
}

class _MessageBubble extends StatelessWidget {
  const _MessageBubble({required this.text, required this.user});
  final String text;
  final bool user;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 17),
        child: Row(
          mainAxisAlignment: user ? MainAxisAlignment.end : MainAxisAlignment.start,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (!user) const _BrandMark(),
            if (!user) const SizedBox(width: 9),
            Flexible(
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
                decoration: BoxDecoration(
                  color: user ? const Color(0xFFF0EFF6) : Colors.white,
                  border: user ? null : Border.all(color: const Color(0xFFEDEDF2)),
                  borderRadius: BorderRadius.circular(15),
                ),
                child: SelectableText(text, style: const TextStyle(fontSize: 14, height: 1.75)),
              ),
            ),
          ],
        ),
      );
}

class _TypingBubble extends StatelessWidget {
  const _TypingBubble();

  @override
  Widget build(BuildContext context) => const Padding(
        padding: EdgeInsets.all(12),
        child: Row(
          children: [
            _BrandMark(),
            SizedBox(width: 12),
            SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2)),
          ],
        ),
      );
}

class _SuggestionCard extends StatelessWidget {
  const _SuggestionCard({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Card(
        color: Colors.white,
        elevation: 0,
        margin: const EdgeInsets.only(bottom: 9),
        shape: RoundedRectangleBorder(
          side: const BorderSide(color: Color(0xFFEDEDF2)),
          borderRadius: BorderRadius.circular(13),
        ),
        child: ListTile(
          onTap: onTap,
          leading: Container(
            width: 39,
            height: 39,
            decoration: BoxDecoration(
              color: const Color(0xFFF1EDFF),
              borderRadius: BorderRadius.circular(11),
            ),
            child: Icon(icon, color: const Color(0xFF7459E6)),
          ),
          title: Text(title, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
          subtitle: Text(subtitle, style: const TextStyle(fontSize: 11, color: Color(0xFF9999A5))),
          trailing: const Icon(Icons.arrow_forward_ios_rounded, size: 13, color: Color(0xFFB5B2C4)),
        ),
      );
}
