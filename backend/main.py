from fastapi import FastAPI, Depends, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List, Optional
import json
 
from database import engine, get_db
import models
from auth import hash_password, verify_password, create_token, decode_token
 
models.Base.metadata.create_all(bind=engine)
 
app = FastAPI()
 
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
 
# ============================
# AUTH ROUTES
# ============================
 
@app.post("/auth/register")
def register(username: str, email: str, password: str, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.email == email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    hashed = hash_password(password)
    new_user = models.User(username=username, email=email, password=hashed)
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return {"message": "User created successfully", "user_id": new_user.id}
 
 
@app.post("/auth/login")
def login(email: str, password: str, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == email).first()
    if not user or not verify_password(password, user.password):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_token({"user_id": user.id, "username": user.username})
    return {"token": token, "username": user.username, "user_id": user.id}
 
 
# ============================
# HELPER
# ============================
 
def get_current_user(token: str, db: Session = Depends(get_db)):
    try:
        data = decode_token(token)
        user = db.query(models.User).filter(models.User.id == data["user_id"]).first()
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except:
        raise HTTPException(status_code=401, detail="Invalid token")
 
 
# ============================
# USERS ROUTE (for assign dropdown)
# ============================
 
@app.get("/users")
def get_all_users(token: str, db: Session = Depends(get_db)):
    get_current_user(token, db)
    users = db.query(models.User).all()
    return [{"id": u.id, "username": u.username, "email": u.email} for u in users]
 
 
@app.get("/boards/{board_id}/members")
def get_board_members(board_id: int, token: str, db: Session = Depends(get_db)):
    get_current_user(token, db)
    members = db.query(models.BoardMember).filter(models.BoardMember.board_id == board_id).all()
    result = []
    for m in members:
        user = db.query(models.User).filter(models.User.id == m.user_id).first()
        if user:
            result.append({"id": user.id, "username": user.username, "email": user.email, "role": m.role})
    return result
 
 
# ============================
# BOARD ROUTES
# ============================
 
@app.post("/boards")
def create_board(name: str, token: str, db: Session = Depends(get_db)):
    current_user = get_current_user(token, db)
    board = models.Board(name=name, owner_id=current_user.id)
    db.add(board)
    db.commit()
    db.refresh(board)
    member = models.BoardMember(board_id=board.id, user_id=current_user.id, role="admin")
    db.add(member)
    db.commit()
    return {"message": "Board created", "board_id": board.id, "name": board.name}
 
 
@app.get("/boards/{board_id}")
def get_board(board_id: int, token: str, db: Session = Depends(get_db)):
    current_user = get_current_user(token, db)
    board = db.query(models.Board).filter(models.Board.id == board_id).first()
    if not board:
        raise HTTPException(status_code=404, detail="Board not found")
 
    lists = db.query(models.List).filter(
        models.List.board_id == board_id
    ).order_by(models.List.position).all()
 
    lists_data = []
    for lst in lists:
        tasks = db.query(models.Task).filter(
            models.Task.list_id == lst.id
        ).order_by(models.Task.position).all()
 
        tasks_data = []
        for t in tasks:
            assigned_user = None
            if t.assigned_to:
                u = db.query(models.User).filter(models.User.id == t.assigned_to).first()
                if u:
                    assigned_user = {"id": u.id, "username": u.username}
            tasks_data.append({
                "id": t.id,
                "title": t.title,
                "description": t.description,
                "assigned_to": t.assigned_to,
                "assigned_user": assigned_user,
                "due_date": t.due_date,
                "position": t.position,
                "created_at": str(t.created_at) if t.created_at else None
            })
 
        lists_data.append({
            "id": lst.id,
            "title": lst.title,
            "position": lst.position,
            "tasks": tasks_data
        })
 
    return {
        "id": board.id,
        "name": board.name,
        "owner_id": board.owner_id,
        "lists": lists_data
    }
 
 
@app.get("/boards")
def get_my_boards(token: str, db: Session = Depends(get_db)):
    current_user = get_current_user(token, db)
    memberships = db.query(models.BoardMember).filter(
        models.BoardMember.user_id == current_user.id
    ).all()
    boards = []
    for m in memberships:
        board = db.query(models.Board).filter(models.Board.id == m.board_id).first()
        if board:
            boards.append({"id": board.id, "name": board.name, "role": m.role})
    return boards
 
 
@app.post("/boards/{board_id}/invite")
def invite_member(board_id: int, user_email: str, token: str, db: Session = Depends(get_db)):
    current_user = get_current_user(token, db)
    invite_user = db.query(models.User).filter(models.User.email == user_email).first()
    if not invite_user:
        raise HTTPException(status_code=404, detail="User not found")
    existing = db.query(models.BoardMember).filter(
        models.BoardMember.board_id == board_id,
        models.BoardMember.user_id == invite_user.id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="User already a member")
    member = models.BoardMember(board_id=board_id, user_id=invite_user.id, role="member")
    db.add(member)
    db.commit()
    return {"message": f"{invite_user.username} added to board"}
 
 
# ============================
# LIST ROUTES
# ============================
 
@app.post("/lists")
def create_list(board_id: int, title: str, position: int, token: str, db: Session = Depends(get_db)):
    current_user = get_current_user(token, db)
    new_list = models.List(board_id=board_id, title=title, position=position)
    db.add(new_list)
    db.commit()
    db.refresh(new_list)
    return {"message": "List created", "list_id": new_list.id, "title": new_list.title}
 
 
@app.patch("/lists/{list_id}")
def update_list(list_id: int, title: str, token: str, db: Session = Depends(get_db)):
    current_user = get_current_user(token, db)
    lst = db.query(models.List).filter(models.List.id == list_id).first()
    if not lst:
        raise HTTPException(status_code=404, detail="List not found")
    lst.title = title
    db.commit()
    return {"message": "List updated"}
 
 
# ============================
# TASK ROUTES
# ============================
 
@app.post("/tasks")
def create_task(
    list_id: int,
    title: str,
    token: str,
    description: str = "",
    position: int = 0,
    assigned_to: Optional[int] = None,
    due_date: Optional[str] = None,
    db: Session = Depends(get_db)
):
    current_user = get_current_user(token, db)
    task = models.Task(
        list_id=list_id,
        title=title,
        description=description,
        position=position,
        assigned_to=assigned_to,
        due_date=due_date
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return {"message": "Task created", "task_id": task.id, "title": task.title}
 
 
@app.patch("/tasks/{task_id}")
def update_task(
    task_id: int,
    token: str,
    title: Optional[str] = None,
    description: Optional[str] = None,
    list_id: Optional[int] = None,
    position: Optional[int] = None,
    assigned_to: Optional[int] = None,
    due_date: Optional[str] = None,
    db: Session = Depends(get_db)
):
    current_user = get_current_user(token, db)
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if title is not None:
        task.title = title
    if description is not None:
        task.description = description
    if list_id is not None:
        task.list_id = list_id
    if position is not None:
        task.position = position
    if assigned_to is not None:
        task.assigned_to = assigned_to
    if due_date is not None:
        task.due_date = due_date
    db.commit()
    return {"message": "Task updated"}
 
 
@app.delete("/tasks/{task_id}")
def delete_task(task_id: int, token: str, db: Session = Depends(get_db)):
    current_user = get_current_user(token, db)
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    db.delete(task)
    db.commit()
    return {"message": "Task deleted"}
 
 
# ============================
# WEBSOCKET
# ============================
 
connected_users = {}
 
@app.websocket("/ws/{board_id}")
async def websocket_endpoint(websocket: WebSocket, board_id: int):
    await websocket.accept()
    if board_id not in connected_users:
        connected_users[board_id] = []
    connected_users[board_id].append(websocket)
    try:
        while True:
            data = await websocket.receive_text()
            for user_ws in connected_users[board_id]:
                if user_ws != websocket:
                    await user_ws.send_text(data)
    except WebSocketDisconnect:
        if websocket in connected_users.get(board_id, []):
            connected_users[board_id].remove(websocket)
 