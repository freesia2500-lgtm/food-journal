# 한입 — 음식 취향 기록 프로토타입

모바일 우선의 바닐라 HTML/CSS/JavaScript 앱입니다. 음식 기록은 브라우저 `localStorage`에 저장하며, 지도 화면은 Kakao Maps Web SDK와 Kakao Local 키워드 검색 API를 사용합니다. 지도 키나 장소 검색 키가 없으면 예시 지도를 대신 그리지 않고 설정이 필요한 상태를 화면에 표시합니다.

홈에는 음식 기록 추가, 최근 기록, 오늘의 메뉴 추천 순으로 표시합니다. 메뉴 추천은 저장한 음식 종류와 티어를 기준으로 하나를 고르며, `새로고침`을 누르면 현재 추천과 다른 메뉴를 표시합니다. 메뉴 추천은 이 프로젝트의 규칙 기반 기능이며 외부 AI 모델을 호출하지 않습니다.

사이드바의 **음식 캘린더**에서 월별 기록을 확인하고 날짜별 메뉴를 펼쳐볼 수 있습니다. 월간 최다 메뉴와 기록한 날짜 수에 따른 미식 입문가(1~9일), 미식 탐험가(10~19일), 미식가(20~30일) 단계도 기록 데이터에서 계산합니다.

## 실행 환경

- Node.js 18.17 이상
- Kakao Developers 앱과 Kakao Maps 사용 설정
- 지도 화면을 시험하려면 Kakao JavaScript 키와 Local API REST 키

## 로컬 실행

1. 이 폴더에서 `.env.example`을 복사해 `.env`를 만듭니다.
2. 두 키를 설정합니다. 자세한 발급 순서는 아래 **Kakao Developers 설정**을 참고하세요.
3. 터미널에서 다음 명령을 실행합니다.

```powershell
node server.mjs
```

4. 브라우저에서 `http://localhost:8000`을 엽니다. `file://`로 직접 열면 서버 환경변수와 장소 검색 프록시를 쓸 수 없습니다.

## Kakao Developers 설정

1. [Kakao Developers](https://developers.kakao.com/)에서 앱을 만들거나 기존 앱을 선택합니다.
2. 앱 설정에서 **카카오맵 사용 설정**을 켭니다. 계정의 어떤 앱에 무료 쿼터가 적용되는지와 현재 요금·쿼터도 확인하세요. Kakao는 2026년 7월 21일부터 지도 API의 사용 및 무료 쿼터 정책을 변경했습니다. 무료 쿼터 대상이 아닌 앱이나 무료 제공량을 넘는 사용은 비즈월렛 연결과 유료 API 설정이 필요할 수 있습니다.
3. 앱 플랫폼에 **Web**을 추가합니다.
4. **플랫폼 키 → JavaScript 키 → JavaScript SDK 도메인**에 `http://localhost:8000`을 등록합니다. 배포 후에는 실제 HTTPS 도메인도 등록하세요.
5. 플랫폼 키에서 **JavaScript 키**와 **REST API 키**를 복사해 `.env`에 입력합니다.

```dotenv
KAKAO_MAP_JAVASCRIPT_KEY=발급받은_JavaScript_키
KAKAO_LOCAL_REST_API_KEY=발급받은_REST_API_키
PORT=8000
```

JavaScript 키는 Kakao 지도 SDK를 브라우저에서 불러올 때 사용하므로 화면에 전달됩니다. Kakao Developers의 JavaScript SDK 허용 도메인으로 제한하세요. **REST API 키는 비밀 정보**입니다. 브라우저 코드나 저장소에 넣지 말고 `.env`의 `KAKAO_LOCAL_REST_API_KEY`로만 보관합니다. `.env`는 `.gitignore`에 포함되어 있습니다.

## 지도 기능 및 예외 처리

- 실제 Kakao 지도를 화면 안에 로드하고, 브라우저 Geolocation API로 권한을 요청합니다. 허용되면 현재 위치를 지도 마커와 검색 중심에 반영합니다.
- 장소 검색은 음식점 카테고리(FD6), 음식 종류 검색어, 지도 중심 좌표와 반경(1~20km)을 사용합니다. 사용자가 지도를 움직인 경우에는 이동한 지도 중심을 기준으로 검색합니다.
- Kakao Local API 응답을 서버 프록시가 받아 이름, 주소, 좌표, 전화번호, Kakao 장소 URL, 기준점으로부터의 거리만 브라우저에 전달합니다. 평점과 영업시간은 이 API 응답에 없으므로 만들어 표시하지 않습니다.
- 검색 결과는 목록과 지도 마커에 함께 표시합니다. 마커나 목록을 선택하면 주소, 거리, API가 제공한 전화번호 및 Kakao 상세 링크를 보여줍니다.
- 티어리스트의 음식 카드를 선택하면 음식 종류를 검색어로 넣은 주변 맛집 화면으로 이동합니다. 권한을 허용하면 바로 검색하고, 거부하면 지도를 직접 이동해 검색할 수 있습니다.
- 위치 권한 거부 시 지도는 현재 위치를 표시하지 않으며 검색 위치를 지도 중심으로 사용한다고 명시합니다. 빈 결과, 서버 미실행, 각 키 미설정, SDK 로드 실패, API 오류도 별도 메시지로 처리합니다.
- 브라우저 위치 접근은 로컬 개발의 `localhost` 또는 HTTPS에서 사용하세요. 실제 앱 배포 시 HTTPS가 필요합니다.

## 키가 없을 때

API 키 없이도 앱의 다른 기능은 사용할 수 있습니다. 지도 탭에는 실제 지도나 실제 장소 결과 대신 키 설정 안내가 표시됩니다. 이는 모의 지도 또는 샘플 식당 데이터가 아닙니다.

## 주요 파일

- `index.html`, `styles.css`, `app.js`: 프론트엔드와 지도 화면
- `server.mjs`: 정적 파일 서버, 비밀 REST 키를 보관하는 Kakao Local API 프록시
- `.env.example`: 필요한 환경변수 이름

## 구현 검증

API 키를 설정하지 않은 환경에서도 Node 구문 검사, 서버 상태 설정 확인, 정적 파일 응답, 키 미설정 API 응답을 확인할 수 있습니다. 실제 지도와 식당 검색은 본인의 Kakao 키 및 허용 도메인을 설정한 뒤 브라우저 권한을 허용해야 검증할 수 있습니다.

## 공식 문서

- [Kakao Maps 개요·키 종류·사용 조건](https://developers.kakao.com/docs/ko/kakaomap/common)
- [Kakao Maps Web SDK 가이드](https://apis.map.kakao.com/web/guide/)
- [Kakao Maps 기본 지도 예제](https://apis.map.kakao.com/web/sample/basicMap/)
- [Kakao Local 키워드 장소 검색](https://developers.kakao.com/docs/ko/local/dev-guide)
- [Kakao API 쿼터 및 요금](https://developers.kakao.com/docs/ko/getting-started/quota)
