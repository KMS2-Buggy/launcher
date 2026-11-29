# macOS 프리뷰 개발 기록

## 기준과 확인 결과

- 기준 브랜치 `feature/macos-support`, 커밋 `684800627568ea373fcba13eaec30f72b2adab2f`.
- [기준 Actions 실행](https://github.com/buggywhiletrue/launcher/actions/runs/46294266462)에서 ARM64 패키징, DMG 검증, 아티팩트 업로드 성공을 확인했습니다. 기존 CI에는 앱 실행이나 Wine 설치 확인이 없었습니다.
- 업스트림 Wine Staging 아카이브를 직접 받아 228,148,688바이트, SHA-256 `d7bcd5abf4df27aae397a7898aef074fea4a2e0b51e0a55aa9659517bbf9d452` 및 `Wine Staging.app` 아래 실행 파일 경로를 확인했습니다.
- 기존 클라이언트 3.1.4 매니페스트의 SHA-256을 확인했습니다. 매니페스트 번들에는 `x64/MapleStory2.exe`와 VC++ 라이브러리 일부가 포함됩니다. 런처의 `NxCharacter64.dll`은 `MSVCP140.dll`, `VCRUNTIME140.dll`, `VCRUNTIME140_1.dll` 및 UCRT를 import합니다. 고정 Wine 패키지에서 64비트 `vcruntime140_1.dll`을 확인했으며, 실제 프로세스의 DLL 로딩은 미검증입니다.

## 이번 변경

- 다운로드 검증 후 아카이브 루트와 Wine 실행 파일 위치를 검사하고, 버전 실행에 성공한 런타임만 활성화합니다. 불완전 설치가 있으면 교체가 완료될 때까지 보관합니다.
- 관리형 런타임 경로와 버전별 prefix를 분리하고, Rosetta·Wine·경로 변환·게임 프로세스 단계 및 종료 정보를 도움말 메뉴에서 복사할 수 있게 했습니다.
- ARM64 Actions에서 패키징과 체크섬 생성, 패키징된 앱의 렌더러·preload, 자동 런타임 설치, 한글·공백 경로 변환 및 Wine의 Windows 명령 종료를 확인하도록 했습니다. Windows x64 설치 파일 재빌드도 추가했습니다.
- 테스트 CI는 기존 게임 서버 접속을 수행하지 않습니다. 그래픽 장치 초기화, 클라이언트 DLL 로딩, 로그인 화면과 서버 접속은 물리 Mac 테스트 대상입니다.
- 기본 Wine으로 실기기 테스트를 한 뒤 확인된 DLL/그래픽 오류부터 별도 구성 필요 여부를 판단합니다. [설치 및 체크리스트](macos-preview.md)를 사용합니다.
