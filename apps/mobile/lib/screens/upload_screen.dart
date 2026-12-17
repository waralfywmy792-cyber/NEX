// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../services/api_client.dart';

class UploadScreen extends StatefulWidget {
  const UploadScreen({super.key, required this.api});
  final ApiClient api;

  @override
  State<UploadScreen> createState() => _UploadScreenState();
}

class _UploadScreenState extends State<UploadScreen> {
  final _title = TextEditingController();
  XFile? _file;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _title.dispose();
    super.dispose();
  }

  Future<void> _pick() async {
    final picked = await ImagePicker().pickVideo(source: ImageSource.gallery);
    if (picked != null) setState(() { _file = picked; _error = null; });
  }

  Future<void> _upload() async {
    if (_file == null || _title.text.trim().isEmpty) {
      setState(() => _error = 'اكتب عنوان الفيديو واختار ملف فيديو.');
      return;
    }
    setState(() { _busy = true; _error = null; });
    try {
      await widget.api.uploadVideo(_file!, _title.text.trim());
      if (mounted) Navigator.pop(context, true);
    } catch (error) {
      setState(() => _error = error.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('رفع فيديو')),
    body: ListView(
      padding: const EdgeInsets.all(20),
      children: [
        TextField(controller: _title, maxLength: 120, decoration: const InputDecoration(labelText: 'عنوان الفيديو', border: OutlineInputBorder())),
        const SizedBox(height: 16),
        OutlinedButton.icon(
          onPressed: _busy ? null : _pick,
          icon: const Icon(Icons.video_library_outlined),
          label: Text(_file?.name ?? 'اختار فيديو من الهاتف'),
        ),
        const SizedBox(height: 12),
        const Text('الصيغ المدعومة: MP4 وWebM وMOV. حد الرفع يحدده الخادم.'),
        if (_error != null) ...[
          const SizedBox(height: 14),
          Text(_error!, style: const TextStyle(color: Colors.redAccent)),
        ],
        const SizedBox(height: 20),
        FilledButton.icon(
          onPressed: _busy ? null : _upload,
          icon: const Icon(Icons.cloud_upload_outlined),
          label: _busy ? const Text('جاري الرفع…') : const Text('رفع الفيديو'),
        ),
      ],
    ),
  );
}
