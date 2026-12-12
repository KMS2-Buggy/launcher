# MapleStory2 Launcher macOS 프리뷰

Apple Silicon(M1 이상)용 테스트 빌드입니다. 게임 로그인 화면과 서버 접속은 macOS에서 확인해야 합니다. 앱은 기존 Windows 클라이언트와 같은 GitHub Releases 매니페스트를 사용합니다.

## 설치와 최초 실행

1. [로그인 없이 새 프리뷰 다운로드](https://nightly.link/KMS2-Buggy/launcher/actions/runs/48925893875/ms2-macos-arm64-preview.zip) 또는 [GitHub Actions](https://github.com/KMS2-Buggy/launcher/actions/runs/48925893875)에서 `ms2-macos-arm64-preview` 아티팩트를 내려받습니다.
2. 아티팩트를 푼 폴더에서 `shasum -a 256 -c SHA256SUMS.txt`로 새 프리뷰의 DMG와 ZIP을 확인합니다. DMG를 열고 앱을 응용 프로그램 폴더로 옮깁니다. ZIP으로 받았다면 압축을 풀고 앱을 같은 위치로 옮깁니다.
3. 앱을 실행합니다. 이 프리뷰는 ad-hoc 서명을 사용합니다. `손상되어 열 수 없음` 경고가 다시 뜨면 강제로 열기 전에 macOS 버전과 경고 문구를 기록합니다. 출처와 체크섬을 확인했고 macOS가 공증되지 않은 앱을 차단한 경우, 시스템 설정 → 개인정보 보호 및 보안에 해당 앱의 ‘그래도 열기’가 표시되는지 확인합니다. 메뉴가 없거나 조직 관리 정책이 차단하면 macOS 버전과 화면에 표시된 문구를 기록합니다. [Apple의 앱 열기 안내](https://support.apple.com/ko-kr/102445)
4. 다운로드 메뉴에서 쓰기 가능한 클라이언트 폴더를 선택하고 자동 다운로드를 실행합니다. 이미 내려받은 클라이언트는 `x64/MapleStory2.exe`가 들어 있는 상위 폴더를 지정합니다.
5. 서버 목록이 비어 있으면 **서버 추가**에서 전달받은 테스트 서버 이름, 주소, 포트를 입력합니다. 서버를 선택하고 게임 실행을 누릅니다. 설치에 동의하면 Wine Staging 11.21(약 228 MB)을 자동으로 내려받습니다. Rosetta가 필요하다는 안내가 나오면 [Apple의 절차](https://support.apple.com/ko-kr/102527)에 따라 설치한 뒤 다시 시도합니다.

## 오류 진단과 복구

- 앱 메뉴의 **도움말 → macOS 진단 정보 복사**로 현재 실행 단계, Wine 버전, Rosetta 확인 결과와 종료 코드를 복사합니다. 게임 프로세스가 시작된 경우에도 로그인 화면 표시 여부를 함께 보고합니다.
- 다운로드가 중단되면 게임 실행을 다시 누릅니다. 실패한 임시 설치는 정리되며 아카이브를 처음부터 다시 받습니다.
- 관리형 런타임을 다시 설치하려면 먼저 **도움말 → 호환 환경 폴더 열기**에서 런처 데이터 폴더를 확인하고, 게임과 런처를 모두 종료한 뒤 `runtime` 폴더를 엽니다. `wine-staging-11.21` 폴더 이름을 바꿔 보관하고 게임 실행을 다시 눌러 설치합니다. Prefix 초기화만 필요한 경우 같은 앱 데이터 폴더의 `wine-prefix/wine-staging-11.21`을 별도 이름으로 보관합니다. 클라이언트와 설정 파일은 그대로 둡니다.
- 진단 복사 기능을 열 수 없는 경우 `~/Library/Logs/MapleStory2 Launcher/main.log`의 해당 시간대 `[MAC]` 줄을 확인합니다. 계정 정보, 토큰, 설정 파일 `app-config.json`과 전체 로그는 공유 대상에서 제외합니다.

## 실기기 테스트 순서

| 단계 | 확인할 항목 |
| --- | --- |
| 설치 | DMG 또는 ZIP으로 설치, 앱 실행, 한국어 UI와 폴더 선택 |
| 초기 설정 | Rosetta 안내, Wine 다운로드·설치, 공백과 한글이 포함된 경로 |
| 데이터 | 클라이언트 신규 설치, 파일 검증, 재실행·업데이트, XML 반영, 기존 클라이언트 재사용 |
| 접속 | 게임 화면 출력, 로그인, 서버 접속, 캐릭터 선택, 맵 이동 |
| 플레이 | 캐릭터 모델·코디, 한글 입력, 키보드·마우스, 사운드, 모드 |
| 재실행 | 종료 후 재접속, 진단 정보와 종료 코드 확인 |

## 개발 및 호환 환경

- Node 22, pnpm 10.6.4에서 `pnpm install --frozen-lockfile`, `pnpm make --platform=darwin --arch=arm64`로 빌드합니다. CI의 Windows x64 빌드는 설치 파일만 만들고 릴리스에 게시하지 않습니다.
- [Gcenx Wine Staging 11.21](https://github.com/Gcenx/macOS_Wine_builds/releases/tag/11.21)의 x64 패키지를 고정하고 Rosetta로 검사합니다. Wine 기본 그래픽 환경을 유지하며 전용 버전별 prefix를 생성합니다. 실제 프리뷰에는 Wine을 포함하지 않고 사용자 동의 후 업스트림에서 내려받습니다.
- 일반 실행에서는 관리형 설치를 사용합니다. 개발 중 로컬 후보 비교가 필요할 경우 Terminal에서 앱 실행 시 `MS2_WINE_BIN`에 검토한 Wine 실행 파일의 절대 경로를 지정합니다. 이 경우 별도 prefix를 사용합니다.
- [Lith](https://www.lith.cat/download)의 공개 안내는 Apple Silicon 앱과 최초 실행 시 런타임 다운로드를 설명합니다. Lith의 런타임과 그래픽 구성은 공개 다운로드 안내로 확인되지 않았습니다.
- Wine Stable과 WineCX는 비교 후보로 유지합니다. Whisky는 유지보수가 종료되어 기본 후보에서 제외했습니다. DXVK-macOS와 MoltenVK는 기본 Wine 그래픽에서 문제가 재현될 때 검토합니다. D3DMetal은 Apple 라이선스와 배포 권한을 확인하기 전까지 포함하지 않습니다.
- Developer ID 서명, 공증, macOS 런처 자동 업데이트는 후속 작업입니다. 클라이언트 업데이트는 기존 매니페스트 경로를 사용합니다.
