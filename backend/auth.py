from datetime import datetime, timedelta
from jose import jwt
from passlib.context import CryptContext

# Secret key to sign JWT tokens - in real projects keep this in .env file
SECRET_KEY = "mysecretkey123"
ALGORITHM = "HS256"
TOKEN_EXPIRE_MINUTES = 60 * 24  # token valid for 1 day

# This handles password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Convert plain password to hashed version
def hash_password(password: str):
    return pwd_context.hash(password)

# Check if plain password matches hashed password
def verify_password(plain_password: str, hashed_password: str):
    return pwd_context.verify(plain_password, hashed_password)

# Create a JWT token for logged in user
def create_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

# Read and verify a JWT token
def decode_token(token: str):
    return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])