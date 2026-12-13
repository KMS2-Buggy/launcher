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

## 호환 후보 비교

| 후보 | 적용 판단 | 공개 자료 |
| --- | --- | --- |
| Wine Stable / Gcenx Wine Staging | 동일 업스트림의 Stable은 비교 대상으로 유지. 현재 Staging 11.21 x64는 Rosetta와 함께 설치 및 기본 Windows 명령을 검증했고, 게임 실행은 검증 대기. | [Wine macOS 패키지](https://github.com/Gcenx/macOS_Wine_builds), [11.21 릴리스](https://github.com/Gcenx/macOS_Wine_builds/releases/tag/11.21) |
| WineCX | 공개 소스로 재현할 수 있는 버전과 구성요소별 라이선스를 확인해 별도 prefix에서 비교 가능. 상용 CrossOver 설치 및 구매는 프리뷰 요구사항에서 제외. | [CodeWeavers 소스 공개](https://www.codeweavers.com/crossover/source) |
| Whisky | Apple Silicon 지원 사례. 프로젝트가 유지보수 종료를 공지해 기본 환경으로 채택하지 않음. | [Whisky 저장소](https://github.com/Whisky-App/Whisky) |
| DXVK-macOS / MoltenVK | DXVK-macOS 공개 릴리스의 대상은 D3D10/11. MoltenVK는 Vulkan 호출을 Metal로 변환. Khronos의 Apple Silicon 권장 구현은 KosmicKrisp로 바뀌었으므로 게임의 실제 그래픽 API, Wine과의 호환성 및 유지보수 상태를 확인한 뒤 평가. | [DXVK-macOS 릴리스](https://github.com/Gcenx/DXVK-macOS/releases), [MoltenVK](https://github.com/KhronosGroup/MoltenVK) |
| D3DMetal | 사용 및 재배포 권한을 확인할 때까지 프리뷰에서 제외. 공개 Wine 소스의 라이선스와 Apple 그래픽 구성요소의 조건을 별도로 검토해야 함. | [Apple Game Porting Toolkit](https://developer.apple.com/games/), [도구 배포 라이선스 안내](https://github.com/Gcenx/game-porting-toolkit/releases) |

선정 기준은 재현 가능한 배포처와 체크섬, Apple Silicon에서의 기본 프로세스 실행 결과입니다. `MapleStory2.exe`와 두 패치 DLL, 그래픽 API를 함께 검증한 후보는 아직 없습니다.

## 실기기 테스트에 사용할 빌드

- 코드 기준 `a98d7d301d82e12f0071780067a76b941be59aa6`. [Actions 46295581481](https://github.com/buggywhiletrue/launcher/actions/runs/46295581481) 성공.
- ARM64 앱 렌더러와 preload, 관리형 Wine 설치와 초기화, 한글·공백 경로 변환, Windows `cmd` 정상 종료 및 Windows x64 Setup 생성 확인.
- [DMG·ZIP·SHA256SUMS 다운로드](https://github.com/buggywhiletrue/launcher/actions/runs/46295581481/artifacts/15324241523). Actions 기준 보관 만료 예정은 한국 시간 2026-12-07 03:32.
- 물리 Mac의 Finder 설치·Gatekeeper 동작, 게임 데이터 전체 신규 다운로드·XML 업데이트, 실제 DLL 로딩·그래픽 초기화·로그인·서버 접속은 실기기 테스트에서 확인합니다. [설치 및 테스트 안내](macos-preview.md)

## 2026-12-12 설치 오류 대응

- DMG에서 앱을 복사한 뒤 Finder에서 열 때 손상 경고가 보고되었습니다. 이전 파일의 경고 원인은 현재 확보한 자료만으로 확정할 수 없습니다.
- ARM64 프리뷰는 Electron Fuse 적용을 끝낸 앱 전체를 ad-hoc으로 서명합니다. DMG에서 복사한 앱과 ZIP을 풀어 얻은 앱에 엄격한 재귀 서명 검증을 적용하며, 복사한 앱의 렌더러와 preload 초기화도 확인한 뒤 아티팩트를 게시합니다. Developer ID 공증과 다운로드 후 Finder에서의 첫 실행은 별도로 확인해야 합니다.
- 기존 Wine 11.21 URL은 공급처 파일명 변경 후 HTTP 404를 반환했습니다. 새 URL의 릴리스 메타데이터에 표시된 크기와 SHA-256이 기존 검증값과 일치해 URL만 교체했습니다.
- 빌드 커밋 `2868538`. [검증 실행](https://github.com/KMS2-Buggy/launcher/actions/runs/48925893875) · [DMG·ZIP·SHA256SUMS](https://github.com/KMS2-Buggy/launcher/actions/runs/48925893875/artifacts/16595612236). 만료 예정 2026-12-26 12:37 KST.

## 2026-12-13 · 2.0.3-r5

- r2 프리뷰에서 실기기 서버 접속과 캐릭터 선택 화면 확인. r5에 잘못 첨부한 r2 파일 3개는 SHA-256 확인 후 회수.
- kr-2.0.3-r5 (3291659)를 통합한 1b8bc49에서 클라이언트 업데이트 UI, 다운로드 중 실행 방지, macOS 전용 실행 및 진단 유지.
- [빌드](https://github.com/KMS2-Buggy/launcher/actions/runs/49115212133)에서 DMG·ZIP 서명, 앱 시작, Wine 및 Windows 프로세스, Windows 설치 파일 생성 확인. [배포](https://github.com/KMS2-Buggy/launcher/actions/runs/49115657217)에서 ZIP 내부 app.asar 버전 및 릴리즈 자산 해시 확인. 기존 Windows 자산 유지.
- r5 실기기 접속·플레이 재검증, Developer ID 공증 및 macOS 런처 자동 업데이트는 남은 작업.
