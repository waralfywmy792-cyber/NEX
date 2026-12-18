import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nex_mobile/main.dart';

void main() {
  testWidgets('NEX opens on the Arabic welcome screen', (tester) async {
    await tester.pumpWidget(const NexApp());

    expect(find.text('NEX'), findsOneWidget);
    expect(find.text('أهلاً بك في NEX'), findsOneWidget);
    expect(find.text('اشرح لي موضوعاً'), findsOneWidget);
    expect(find.byType(TextField), findsOneWidget);
  });

  testWidgets('message composer accepts Arabic text', (tester) async {
    await tester.pumpWidget(const NexApp());

    await tester.enterText(find.byType(TextField), 'مرحباً يا NEX');
    expect(find.text('مرحباً يا NEX'), findsOneWidget);
  });
}
