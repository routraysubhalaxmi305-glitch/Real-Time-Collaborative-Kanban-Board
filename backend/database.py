from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

# This is our database file - it will be created automatically
DATABASE_URL = "sqlite:///./kanban.db"

# Engine = connection to database
engine = create_engine(
    DATABASE_URL, connect_args={"check_same_thread": False}
)

# SessionLocal = we use this to talk to database (add, get, delete data)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Base = all our table classes will inherit from this
Base = declarative_base()

# This function gives us a database session
# We use it in every API route to talk to database
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()