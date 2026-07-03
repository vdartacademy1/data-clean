"""
Quick smoke test - run with: python test_app.py
"""
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

def test_imports():
    try:
        from app.core.config import settings
        from app.core.database import Base, engine
        from app.core.security import hash_password, verify_password, create_access_token
        from app.models.user import User
        from app.models.dataset import Dataset
        from app.models.analysis import Analysis
        from app.models.report import Report
        print("[OK] All imports successful")
        return True
    except Exception as e:
        print(f"[FAIL] Import error: {e}")
        return False

def test_db():
    try:
        from app.core.database import Base, engine
        Base.metadata.create_all(bind=engine)
        print("[OK] Database tables created")
        return True
    except Exception as e:
        print(f"[FAIL] DB error: {e}")
        return False

def test_security():
    try:
        from app.core.security import hash_password, verify_password, create_access_token, decode_token
        hashed = hash_password("TestPass1")
        assert verify_password("TestPass1", hashed), "Password verify failed"
        token = create_access_token(1, "user")
        payload = decode_token(token)
        assert payload["sub"] == "1"
        print("[OK] Security functions work")
        return True
    except Exception as e:
        print(f"[FAIL] Security error: {e}")
        return False

if __name__ == "__main__":
    print("Running smoke tests...\n")
    results = [test_imports(), test_db(), test_security()]
    print(f"\n{sum(results)}/{len(results)} tests passed")
    sys.exit(0 if all(results) else 1)
