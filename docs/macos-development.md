# macOS 프리뷰 개발 기록

## 기준과 확인 결과

- 기준 브랜치 `feature/macos-support`, 커밋 `684800627568ea373fcba13eaec30f72b2adab2f`.
- [기준 Actions 실행](https://github.com/buggywhiletrue/launcher/actions/runs/46294266462)에서 ARM64 패키징, DMG 검증, 아티팩트 업로드 성공을 확인했습니다. 기존 CI에는 앱 실행이나 Wine 설치 확인이 없었습니다.
- 업스트림 Wine Staging 아카이브를 직접 받아 228,148,688바이트, SHA-256 `d7bcd5abf4df27aae397a7898aef074fea4a2e0b51e0a55aa9659517bbf9d452` 및 `Wine Staging.app` 아래 실행 파일 경로를 확인했습니다.
- 기존 클라이언트 3.1.4 매니페스트의 SHA-256을 확인했습니다. 매니페스트 번들에는 `x64/MapleStory2.exe`와 VC++ 라이브러리 일부가 포함됩니다. 런처의 `NxCharacter64.dll`은 `MSVCP140.dll`, `VCRUNTIME140.dll`, `VCRUNTIME140_1.dll` 및 UCRT를 import합니다. 고정 Wine 패키지에서 64비트 `vcruntime140_1.dll`을 확인했으며, 실제 프로세스의 DLL 로딩은 미검증입니다. 검증한 클라이언트 번들에서 EXE가 x86-64 PE32+임을 확인했습니다. 정적 import 목록만으로 DirectX 버전은 확인되지 않았습니다. 아카이브 6,207개 항목의 경로와 링크 대상이 번들 안에 있는 것도 로컬에서 확인했습니다.

## 이번 변경

- 다운로드 검증 후 아카이브 루트와 Wine 실행 파일 위치를 검사하고, 버전 실행에 성공한 런타임만 활성화합니다. 불완전 설치가 있으면 교체가 완료될 때까지 보관합니다.
- 관리형 런타임 경로와 버전별 prefix를 분리하고, Rosetta·Wine·경로 변환·게임 프로세스 단계 및 종료 정보를 도움말 메뉴에서 복사할 수 있게 했습니다. 프로세스가 시작 직후 종료되면 런처에 오류를 표시합니다.
- ARM64 Actions에서 패키징과 체크섬 생성, 패키징된 앱의 렌더러·preload, 자동 런타임 설치, 한글·공백 경로 변환 및 Wine의 Windows 명령 종료를 확인하도록 했습니다. Windows x64 설치 파일 재빌드도 추가했습니다. 기존 런처 아이콘을 macOS용 ICNS로 변환했습니다. 권장 다운로드 위치와 모드 폴더 열기가 macOS의 POSIX 경로 구분자를 사용하도록 수정했습니다.
- 테스트 CI는 기존 게임 서버 접속을 수행하지 않습니다. 그래픽 장치 초기화, 클라이언트 DLL 로딩, 로그인 화면과 서버 접속은 물리 Mac 테스트 대상입니다.
- 기본 Wine으로 실기기 테스트를 한 뒤 확인된 DLL/그래픽 오류부터 별도 구성 필요 여부를 판단합니다. [설치 및 체크리스트](macos-preview.md)를 사용합니다.

## 로컬 검사

- pnpm 10.6.4 잠금 파일 설치, 수정한 TypeScript 파일의 구문 변환, 대상 ESLint 검사를 수행했습니다. ESLint 오류는 없었으며 기존 `launch-client.ts`의 명시적 any 경고가 남아 있습니다.
- 저장소의 TypeScript 4.5를 사용한 전체 `tsc --noEmit`은 설치된 의존성 타입 선언 구문에서 실패합니다. 동일 의존성으로 기준 커밋을 재검사해 동일 진단을 재현했습니다. 패키지 빌드는 Vite 변환과 Actions 결과로 별도 확인합니다.

## 2026-11-30 검증 결과

- [Actions 46295010445](https://github.com/buggywhiletrue/launcher/actions/runs/46295010445)에서 `2926e0f`의 macOS ARM64 DMG·ZIP 및 Windows x64 Setup 실행 파일 생성 성공.
- macOS 검증 로그에서 패키징된 렌더러와 preload 초기화, Wine 다운로드와 설치, 전용 prefix 초기화, 한글·공백 경로 변환 및 Wine으로 실행한 Windows `cmd`의 정상 종료를 확인.
- 권장 다운로드 위치와 모드 경로 결합을 한글·공백이 있는 macOS 경로, Windows 경로, macOS 루트 경로로 별도 확인.
