"""Run a short batch of paid match alerts from a private scheduler."""
import os
import smtplib
import ssl
import sys
from email.headerregistry import Address
from email.message import EmailMessage
from urllib.parse import urlsplit

COPY = {
    "ko": ("메리포스트에 새 소식이 있어요",
           "비슷한 기억을 남긴 사람이 있어요. 로그인해 편지함에서 확인해 주세요.",
           "신청하신 매칭 알림은 이 편지에 대해 한 번만 발송됩니다."),
    "en": ("An update from Merry Post",
           "Someone shared a similar memory. Sign in to check your mailbox.",
           "This is the one-time match alert you requested for this letter."),
    "ja": ("Merry Post からのお知らせ",
           "似た思い出を残した人がいます。ログインして郵便受けをご確認ください。",
           "お申し込みのマッチ通知は、この手紙につき1回だけ届きます。"),
}


def message(sender, recipient, language):
    subject, intro, note = COPY[language]
    email = EmailMessage()
    email["From"] = Address("Merry Post", addr_spec=sender)
    email["To"] = Address(addr_spec=recipient)
    email["Subject"] = subject
    site = urlsplit(os.environ["MERRY_MAILBOX_ORIGIN"])
    if (site.scheme != "https" or not site.hostname or site.username is not None
            or site.path not in ("", "/") or site.query or site.fragment):
        raise ValueError("Invalid mailbox origin")
    url = f"https://{site.netloc}/?mailbox=inbox&lang={language}"
    email.set_content(f"{intro}\n\n{url}\n\n{note}")
    return email


def deliver(connection, smtp, sender):
    for sent in range(50):
        with connection.transaction():
            row = connection.execute("select * from memory_private.take_mail()").fetchone()
            if not row:
                return sent
            # Keep the row locked until SMTP accepts this single envelope.
            recipient, language = row
            smtp.send_message(message(sender, recipient, language),
                              from_addr=sender, to_addrs=[recipient])
    return 50


def main():
    if os.environ.get("MERRY_MAIL_ENABLED") != "true":
        print("Mail delivery disabled.")
        return
    import psycopg

    with psycopg.connect(os.environ["MERRY_MAIL_DATABASE_URL"], autocommit=True,
                         sslmode="verify-full", connect_timeout=10) as conn:
        with smtplib.SMTP_SSL(os.environ["SMTP_HOST"], 465, timeout=10,
                              context=ssl.create_default_context()) as smtp:
            smtp.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
            print("Accepted by SMTP:", deliver(conn, smtp, os.environ["SMTP_FROM"]))


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        # Exception messages can contain a DSN, envelope address or SMTP reply.
        sys.exit("Mail batch stopped: " + type(error).__name__)
