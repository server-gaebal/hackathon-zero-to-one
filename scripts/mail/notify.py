"""Run a short batch of opt-in reminders from a private scheduler."""
import os
import smtplib
import ssl
import sys
from email.headerregistry import Address
from email.message import EmailMessage
from urllib.parse import urlsplit

import psycopg


# The same text covers every event. Never put names or results in email.
COPY = {
    "ko": ("메리포스트에서 편지를 확인해 주세요",
           "신청하신 편지함 알림입니다. 아래 링크에서 로그인해 확인하세요.",
           "알림을 그만 받으려면 내 편지에서 이메일 알림을 끄세요."),
    "en": ("Check your Merry Post mailbox",
           "You requested mailbox updates. Sign in below to check your letter.",
           "To unsubscribe, turn off email notifications in your letter."),
    "ja": ("Merry Post の手紙をご確認ください",
           "ご希望のメール通知です。以下のリンクからログインしてご確認ください。",
           "配信を停止するには、手紙の画面でメール通知をオフにしてください。"),
}


def message(sender, recipient, language):
    subject, intro, cancel = COPY[language]
    email = EmailMessage()
    email["From"] = Address("Merry Post", addr_spec=sender)
    email["To"] = Address(addr_spec=recipient)
    email["Subject"] = subject
    site = urlsplit(os.environ["MERRY_MAILBOX_ORIGIN"])
    if (site.scheme != "https" or not site.hostname or site.username is not None
            or site.path not in ("", "/") or site.query or site.fragment):
        raise ValueError("Invalid mailbox origin")
    url = f"https://{site.netloc}/?mailbox&lang={language}"
    email.set_content(f"{intro}\n\n{url}\n\n{cancel}")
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
