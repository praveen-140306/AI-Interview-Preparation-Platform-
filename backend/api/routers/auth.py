from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.api.core.config import settings
from backend.api.database.session import get_db
from backend.api.models.models import User, Profile
from backend.api.schemas.schemas import (
    UserRegister,
    UserLogin,
    ForgotPasswordRequest,
    UserProfileUpdate,
    Token,
    UserResponse,
)
from backend.api.auth.jwt import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _to_user_response(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        name=user.full_name or user.email.split("@")[0],
        email=user.email,
        role=user.role or "user",
        target_role=user.target_role,
        target_company=user.target_company,
        created_at=user.created_at,
    )


@router.post("/register", response_model=Token, status_code=status.HTTP_201_CREATED)
def register_user(user_data: UserRegister, db: Session = Depends(get_db)):
    normalized_email = user_data.email.strip().lower()
    existing = db.query(User).filter(User.email == normalized_email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email already exists.",
        )

    assigned_role = "admin" if normalized_email in settings.ADMIN_EMAILS else "user"

    new_user = User(
        email=normalized_email,
        password_hash=hash_password(user_data.password),
        full_name=user_data.name.strip(),
        role=assigned_role,
        is_active=True,
        target_role=user_data.target_role,
        target_company=user_data.target_company,
    )

    db.add(new_user)
    db.flush()

    profile = Profile(user_id=new_user.id, experience_years=0)
    db.add(profile)
    db.commit()
    db.refresh(new_user)

    access_token = create_access_token(
        data={"sub": new_user.id, "email": new_user.email, "role": new_user.role}
    )
    user_resp = _to_user_response(new_user)

    return Token(
        access_token=access_token,
        user_id=new_user.id,
        name=user_resp.name,
        email=new_user.email,
        role=user_resp.role,
        user=user_resp,
    )


@router.post("/login", response_model=Token)
def login_user(credentials: UserLogin, db: Session = Depends(get_db)):
    normalized_email = credentials.email.strip().lower()
    user = db.query(User).filter(User.email == normalized_email).first()
    if not user or not verify_password(credentials.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated.",
        )

    access_token = create_access_token(
        data={"sub": user.id, "email": user.email, "role": user.role}
    )
    user_resp = _to_user_response(user)

    return Token(
        access_token=access_token,
        user_id=user.id,
        name=user_resp.name,
        email=user.email,
        role=user_resp.role,
        user=user_resp,
    )


@router.post("/logout")
def logout_user(current_user: User = Depends(get_current_user)):
    return {"message": "Logged out successfully."}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest):
    return {
        "message": f"If an account exists for {payload.email.strip().lower()}, password recovery instructions have been queued."
    }


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return _to_user_response(current_user)


@router.patch("/me", response_model=UserResponse)
def update_me(
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.name is not None:
        current_user.full_name = payload.name.strip()
    if payload.target_role is not None:
        current_user.target_role = payload.target_role.strip()
    if payload.target_company is not None:
        current_user.target_company = payload.target_company.strip()

    profile = db.query(Profile).filter(Profile.user_id == current_user.id).first()
    if not profile and any(
        val is not None
        for val in [payload.bio, payload.phone, payload.linkedin_url, payload.experience_years]
    ):
        profile = Profile(user_id=current_user.id)
        db.add(profile)

    if profile:
        if payload.bio is not None:
            profile.bio = payload.bio
        if payload.phone is not None:
            profile.phone = payload.phone
        if payload.linkedin_url is not None:
            profile.linkedin_url = payload.linkedin_url
        if payload.experience_years is not None:
            profile.experience_years = payload.experience_years

    db.commit()
    db.refresh(current_user)
    return _to_user_response(current_user)
