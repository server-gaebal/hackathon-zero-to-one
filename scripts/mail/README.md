# 선택형 편지함 알림

편지함 재방문과 매칭 조회, 대화는 무료입니다. 두 계정 모드에서만 현재 편지에 대해 990원에 이메일 알림을 한 번 구매할 수 있습니다. 서버는 미결제, 미매칭, 이미 발송한 편지, 닫힌 대화, 철회와 만료를 제외합니다. 기본 데모에는 가격만 표시합니다.

## 결제 연동

1. 분리된 테스트 환경에서 [토스페이먼츠 결제창](https://docs.tosspayments.com/guides/v2/payment-window/integration)의 테스트 키로 먼저 검증합니다. 서버에만 `TOSS_CLIENT_KEY`, `TOSS_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`를 등록합니다. 클라이언트 키만 결제창에 전달됩니다. 운영과 테스트 키를 섞지 마세요.
2. Vercel 빌드 및 함수에 `VITE_MEMORY_MODE=paired`, `VITE_MEMORY_MAIL=true`, 기존 공개 Supabase URL와 게시 가능 키가 필요합니다. `MERRY_ALERT_PAYMENTS=true`는 서버 전용입니다. 공개 데모는 이 설정들을 활성화하지 않습니다. `vercel.json`은 토스 스크립트를 별도 결제 화면에서만 허용합니다.
3. 로그인한 사용자가 이메일과 결제에 동의하면 `/api/alert-payment`가 편지별 주문을 만듭니다. 승인 시 소유자와 주문을 대조하고 토스의 결제 상태, 금액과 통화를 확인한 뒤 서버에서만 `memory_alert_settle`을 호출합니다. 결제 승인 도중 편지가 사라져 DB가 명시적으로 거절하면 전액 취소를 요청합니다.
4. 승인이나 저장이 불확실하면 같은 주문을 재확인합니다. 사용자가 창을 닫았거나 취소 요청이 실패한 경우 운영자가 토스 주문 번호와 DB 상태를 대조해야 합니다. 자동 사후 정산과 외부 환불 연동은 아직 없습니다. 실결제 전 판매자 정보, 미매칭·철회·환불 정책, 결제 기록 보관, 처리위탁 안내, 장애 대응 및 거래 대사를 확정하세요.

## 발송 전에

1. 발송 업체와 처리 국가, 보관 기간을 확정하고 처리방침과 신청 안내를 검토합니다. 발신 도메인과 운영자 연락처를 확인합니다.
2. 비공개 실행 환경에서 Python 가상 환경을 만들고 `python -m pip install -r scripts/mail/requirements.txt`로 설치합니다. TLS 검증에 필요한 DB 루트 인증서를 `PGSSLROOTCERT`로 지정합니다.
3. 전용 DB 로그인에는 연결 권한과 아래 권한만 부여합니다. 서비스 역할 키나 운영자 계정을 사용하지 않습니다. 아래 이름은 예시입니다.

```sql
grant usage on schema memory_private to merry_mailer;
grant execute on function memory_private.take_mail() to merry_mailer;
```

4. 두 계정 시연을 제공하는 HTTPS 사이트 주소를 경로 없이 `MERRY_MAILBOX_ORIGIN`으로 지정합니다. 비공개 작업에 `MERRY_MAIL_DATABASE_URL`, `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`을 설정합니다. SMTP는 TLS 포트 465를 사용합니다. 이 값은 웹 빌드에 전달하지 않습니다.
5. 두 계정 빌드에만 `VITE_MEMORY_MAIL=true`를 지정합니다. 시연 일정의 `mail_enabled`와 작업 환경의 `MERRY_MAIL_ENABLED`도 명시적으로 활성화해야 합니다. 신청을 여는 시점은 발송 준비가 끝난 뒤입니다.
6. 비공개 스케줄러에서 `python scripts/mail/notify.py`를 실행합니다. 한 번에 최대 50건입니다. 종료 코드와 발송 수만 기록하고 실패를 확인합니다. 정지할 때는 작업과 일정의 발송 설정을 모두 끕니다.

## 실패와 취소

발송 직전에 신청 상태와 계정을 확인합니다. SMTP 서버가 받기 전에 오류가 나면 해당 기록을 롤백하고 작업을 중단합니다. 같은 주소가 계속 거절되면 원인을 해결한 뒤 다시 실행합니다. SMTP 수락과 DB 커밋 사이에 장애가 나면 다음 실행에서 중복될 수 있습니다. 이미 전송 중인 메일은 취소할 수 없습니다. 수신 주소와 SMTP 오류 전문은 출력하지 않습니다.
