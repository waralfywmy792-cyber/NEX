import 'package:flutter_test/flutter_test.dart';
import 'package:nex_mobile/main.dart';

void main() {
  testWidgets('NEX app starts and displays its brand', (tester) async {
    await tester.pumpWidget(const NexApp());
    expect(find.text('NEX'), findsOneWidget);
  });
}
