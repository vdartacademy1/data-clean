from fastapi_mail import FastMail, MessageSchema, ConnectionConfig, MessageType
from app.core.config import settings
from app.core.security import create_email_token, create_reset_token

conf = ConnectionConfig(
    MAIL_USERNAME=settings.MAIL_USERNAME,
    MAIL_PASSWORD=settings.MAIL_PASSWORD,
    MAIL_FROM=settings.MAIL_FROM or "noreply@example.com",
    MAIL_PORT=settings.MAIL_PORT,
    MAIL_SERVER=settings.MAIL_SERVER,
    MAIL_STARTTLS=settings.MAIL_STARTTLS,
    MAIL_SSL_TLS=settings.MAIL_SSL_TLS,
    USE_CREDENTIALS=bool(settings.MAIL_USERNAME),
    VALIDATE_CERTS=True
)

async def send_verification_email(email: str, name: str):
    token = create_email_token(email)
    link = f"{settings.FRONTEND_URL}/verify-email?token={token}"
    message = MessageSchema(
        subject="Verify your email - AI Data Analyzer",
        recipients=[email],
        body=f"""
        <h2>Hello {name},</h2>
        <p>Please verify your email by clicking the link below:</p>
        <a href="{link}" style="background:#6366f1;color:white;padding:12px 24px;border-radius:6px;text-decoration:none;">Verify Email</a>
        <p>This link expires in 24 hours.</p>
        """,
        subtype=MessageType.html
    )
    try:
        fm = FastMail(conf)
        await fm.send_message(message)
    except Exception:
        pass  # Log in production

async def send_reset_email(email: str, name: str):
    token = create_reset_token(email)
    link = f"{settings.FRONTEND_URL}/reset-password?token={token}"
    message = MessageSchema(
        subject="Reset your password - AI Data Analyzer",
        recipients=[email],
        body=f"""
        <h2>Hello {name},</h2>
        <p>Click below to reset your password:</p>
        <a href="{link}" style="background:#6366f1;color:white;padding:12px 24px;border-radius:6px;text-decoration:none;">Reset Password</a>
        <p>This link expires in 1 hour. If you didn't request this, ignore this email.</p>
        """,
        subtype=MessageType.html
    )
    try:
        fm = FastMail(conf)
        await fm.send_message(message)
    except Exception:
        pass
