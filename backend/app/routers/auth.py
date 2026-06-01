"""Authentication routes: register, login, profile."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, Skill
from app.schemas import (UserCreate, UserLogin, UserResponse, UserUpdate, Token, 
                         SkillCreate, SkillResponse, RefreshTokenRequest)
from app.utils.auth import (hash_password, verify_password, create_access_token, 
                            create_refresh_token, verify_refresh_token, 
                            revoke_refresh_token, get_current_user)
from typing import List

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=Token, status_code=201)
def register(data: UserCreate, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == data.email).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    user = User(
        email=data.email,
        password_hash=hash_password(data.password),
        full_name=data.full_name,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    
    access_token = create_access_token({"sub": user.id})
    refresh_token = create_refresh_token({"sub": user.id}, db)
    return {
        "access_token": access_token, 
        "refresh_token": refresh_token,
        "token_type": "bearer"
    }


@router.post("/login", response_model=Token)
def login(data: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email).first()
    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    access_token = create_access_token({"sub": user.id})
    refresh_token = create_refresh_token({"sub": user.id}, db)
    return {
        "access_token": access_token, 
        "refresh_token": refresh_token,
        "token_type": "bearer"
    }


@router.post("/refresh", response_model=Token)
def refresh(data: RefreshTokenRequest, db: Session = Depends(get_db)):
    # Verify old refresh token
    db_token = verify_refresh_token(data.refresh_token, db)
    user_id = db_token.user_id
    
    # Revoke old refresh token (rotation)
    db_token.is_revoked = True
    db.commit()
    
    # Issue new token pair
    access_token = create_access_token({"sub": user_id})
    new_refresh_token = create_refresh_token({"sub": user_id}, db)
    
    return {
        "access_token": access_token,
        "refresh_token": new_refresh_token,
        "token_type": "bearer"
    }


@router.post("/logout", status_code=200)
def logout(data: RefreshTokenRequest, db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    revoked = revoke_refresh_token(data.refresh_token, db)
    if not revoked:
        raise HTTPException(status_code=400, detail="Invalid refresh token or already logged out")
    return {"message": "Successfully logged out"}


@router.get("/me", response_model=UserResponse)
def get_profile(user: User = Depends(get_current_user)):
    return user


@router.patch("/me", response_model=UserResponse)
def update_profile(data: UserUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(user, field, value)
    db.commit()
    db.refresh(user)
    return user


@router.post("/skills", response_model=SkillResponse, status_code=201)
def add_skill(data: SkillCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    skill = Skill(user_id=user.id, name=data.name, proficiency=data.proficiency)
    db.add(skill)
    db.commit()
    db.refresh(skill)
    return skill


@router.get("/skills", response_model=List[SkillResponse])
def list_skills(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.query(Skill).filter(Skill.user_id == user.id).all()


@router.delete("/skills/{skill_id}", status_code=204)
def delete_skill(skill_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    skill = db.query(Skill).filter(Skill.id == skill_id, Skill.user_id == user.id).first()
    if not skill:
        raise HTTPException(status_code=404, detail="Skill not found")
    db.delete(skill)
    db.commit()
