# 선택형 편지함 알림

두 계정 시연에서 신청한 사람에게만 결과 공개와 상호 동의 완료를 알립니다. 기본 데모에서는 사용하지 않습니다. 발신 기능은 기본적으로 꺼져 있습니다. 제목과 본문은 두 이벤트가 같고, 링크에는 언어 코드만 들어갑니다.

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
