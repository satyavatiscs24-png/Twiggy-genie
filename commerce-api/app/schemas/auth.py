from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.common import StrictModel

DietType = Literal["veg", "egg", "nonveg", "jain"]
KnownAllergen = Literal[
    "dairy", "egg", "gluten", "peanut", "shellfish", "soy", "tree_nut"
]


class RegisterRequest(StrictModel):
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=1, max_length=120)
    city: str | None = Field(default=None, max_length=64)
    diet: DietType | None = None
    allergens: list[KnownAllergen] = Field(default_factory=list, max_length=10)
    favorite_cuisines: list[str] = Field(default_factory=list, max_length=10)
    preferred_spice_level: int | None = Field(default=None, ge=0, le=5)
    budget_inr: int | None = Field(default=None, gt=0, le=100000)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        email = value.strip().lower()
        if "@" not in email or "." not in email.split("@", 1)[-1]:
            raise ValueError("Invalid email address.")
        return email


class LoginRequest(StrictModel):
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class ProfileUpdateRequest(StrictModel):
    full_name: str | None = Field(default=None, min_length=1, max_length=120)
    city: str | None = Field(default=None, max_length=64)
    diet: DietType | None = None
    allergens: list[KnownAllergen] | None = Field(default=None, max_length=10)
    favorite_cuisines: list[str] | None = Field(default=None, max_length=10)
    preferred_spice_level: int | None = Field(default=None, ge=0, le=5)
    budget_inr: int | None = Field(default=None, gt=0, le=100000)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    full_name: str
    city: str | None
    diet: str | None
    allergens: list[str]
    favorite_cuisines: list[str]
    preferred_spice_level: int | None
    budget_inr: int | None
    role: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse


class AddressCreateRequest(StrictModel):
    label: str = Field(min_length=1, max_length=40)
    city: str = Field(min_length=1, max_length=64)
    address_line: str = Field(min_length=3, max_length=300)
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    is_default: bool = False


class AddressResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    label: str
    city: str
    address_line: str
    lat: float
    lng: float
    is_default: bool
