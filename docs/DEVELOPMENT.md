# Development

Requirements: Node.js 20+ for the API, Flutter stable for Android/iOS.

## Web and API
```sh
cd services/api
npm install
cp .env.example .env
npm test
npm run dev
```

Open http://localhost:4000. The web interface can load without an AI provider key; chat responses require a valid server-side `AI_API_KEY`.

## AI provider variables
Set these in `services/api/.env` locally or in the hosting platform's private environment settings:
- `AI_API_KEY`
- `AI_BASE_URL` (defaults to the OpenAI API base URL)
- `AI_MODEL`

Never expose the key in frontend code or commit it to Git.

## Docker
From the repository root, set the provider variables in the deployment environment and run:
```sh
docker compose up --build -d
```

## Flutter Android/iOS
```sh
cd apps/mobile
flutter create . --platforms=android,ios --project-name=nex_mobile
flutter pub get
flutter analyze
flutter test
```

Android emulator:
```sh
flutter run --dart-define=NEX_API_BASE_URL=http://10.0.2.2:4000
```

For a physical phone, use the deployed HTTPS API address. iOS builds require Apple signing only when distributing to devices or the App Store.
