from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import AppSetting, Profile
from ..schemas import PinUpdateRequest, PinVerifyRequest, ProfileCreate, ProfileOut, ProfileUpdate

router = APIRouter(tags=["profiles"])


@router.get("/api/profiles", response_model=List[ProfileOut])
def list_profiles(db: Session = Depends(get_db)):
    return db.query(Profile).order_by(Profile.id.asc()).all()


@router.post("/api/profiles", response_model=ProfileOut, status_code=201)
def create_profile(payload: ProfileCreate, db: Session = Depends(get_db)):
    profile = Profile(**payload.model_dump())
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile


@router.patch("/api/profiles/{profile_id}", response_model=ProfileOut)
def update_profile(profile_id: int, payload: ProfileUpdate, db: Session = Depends(get_db)):
    profile = db.query(Profile).filter(Profile.id == profile_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(profile, k, v)
    db.commit()
    db.refresh(profile)
    return profile


@router.get("/api/settings/pin-status")
def pin_status(db: Session = Depends(get_db)):
    setting = db.query(AppSetting).filter(AppSetting.key == "parent_pin").first()
    return {"pin_configured": bool(setting and setting.value)}


@router.post("/api/settings/verify-pin")
def verify_pin(payload: PinVerifyRequest, db: Session = Depends(get_db)):
    setting = db.query(AppSetting).filter(AppSetting.key == "parent_pin").first()
    expected = setting.value if setting else "1234"
    return {"valid": payload.pin == expected}


@router.patch("/api/settings/pin")
def update_pin(payload: PinUpdateRequest, db: Session = Depends(get_db)):
    setting = db.query(AppSetting).filter(AppSetting.key == "parent_pin").first()
    expected = setting.value if setting else "1234"
    if payload.current_pin != expected:
        raise HTTPException(status_code=403, detail="Invalid current PIN")
    if setting:
        setting.value = payload.new_pin
    else:
        db.add(AppSetting(key="parent_pin", value=payload.new_pin))
    db.commit()
    return {"updated": True}
