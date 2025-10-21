from fastapi import FastAPI, APIRouter, HTTPException, Depends, WebSocket, WebSocketDisconnect
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
import os
import logging
from pathlib import Path
from pydantic import BaseModel
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import aiosqlite
import json
from passlib.context import CryptContext
import jwt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# JWT Configuration
SECRET_KEY = os.environ.get('JWT_SECRET_KEY', 'civic-trust-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

# Database path
DB_PATH = ROOT_DIR / "civictrust.db"

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# WebSocket connection manager
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except:
                pass

manager = ConnectionManager()

# Models
class UserRegister(BaseModel):
    username: str
    password: str
    role: str = "citizen"  # citizen or moderator

class UserLogin(BaseModel):
    username: str
    password: str

class VoteCast(BaseModel):
    candidate_id: int

class IssueCreate(BaseModel):
    title: str
    description: str
    category: str = "general"

class IssueUpdate(BaseModel):
    status: str  # Pending, In Progress, Resolved

class IssueComment(BaseModel):
    comment: str

# Database initialization
async def init_db():
    async with aiosqlite.connect(DB_PATH) as db:
        # Users table
        await db.execute('''
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        ''')
        
        # Candidates table
        await db.execute('''
            CREATE TABLE IF NOT EXISTS candidates (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                party TEXT,
                description TEXT
            )
        ''')
        
        # Votes table
        await db.execute('''
            CREATE TABLE IF NOT EXISTS votes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                candidate_id INTEGER NOT NULL,
                timestamp TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users (id),
                FOREIGN KEY (candidate_id) REFERENCES candidates (id),
                UNIQUE(user_id)
            )
        ''')
        
        # Issues table
        await db.execute('''
            CREATE TABLE IF NOT EXISTS issues (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                category TEXT NOT NULL,
                status TEXT NOT NULL,
                created_by INTEGER NOT NULL,
                created_at TEXT NOT NULL,
                upvotes INTEGER DEFAULT 0,
                FOREIGN KEY (created_by) REFERENCES users (id)
            )
        ''')
        
        # Audit logs table
        await db.execute('''
            CREATE TABLE IF NOT EXISTS audit_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                message TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        ''')
        
        # Issue upvotes table
        await db.execute('''
            CREATE TABLE IF NOT EXISTS issue_upvotes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                issue_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                FOREIGN KEY (issue_id) REFERENCES issues (id),
                FOREIGN KEY (user_id) REFERENCES users (id),
                UNIQUE(issue_id, user_id)
            )
        ''')
        
        # Comments table
        await db.execute('''
            CREATE TABLE IF NOT EXISTS comments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                issue_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                comment TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (issue_id) REFERENCES issues (id),
                FOREIGN KEY (user_id) REFERENCES users (id)
            )
        ''')
        
        await db.commit()
        
        # Seed candidates if empty
        cursor = await db.execute('SELECT COUNT(*) FROM candidates')
        count = await cursor.fetchone()
        
        if count[0] == 0:
            candidates = [
                ("Sarah Johnson", "Progressive Party", "Advocate for education reform and healthcare access"),
                ("Michael Chen", "Civic Alliance", "Focus on infrastructure and sustainable development"),
                ("Emma Rodriguez", "Unity Movement", "Champion of workers' rights and social justice"),
                ("David Okonkwo", "Green Future", "Environmental protection and renewable energy"),
            ]
            
            await db.executemany(
                'INSERT INTO candidates (name, party, description) VALUES (?, ?, ?)',
                candidates
            )
            await db.commit()
            
            # Create demo moderator
            moderator_hash = pwd_context.hash("moderator123")
            await db.execute(
                'INSERT OR IGNORE INTO users (username, password_hash, role, created_at) VALUES (?, ?, ?, ?)',
                ("moderator", moderator_hash, "moderator", datetime.now(timezone.utc).isoformat())
            )
            await db.commit()

# Helper functions
def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        user_id: int = payload.get("user_id")
        role: str = payload.get("role")
        if username is None or user_id is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
        return {"username": username, "user_id": user_id, "role": role}
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token has expired")
    except jwt.JWTError:
        raise HTTPException(status_code=401, detail="Could not validate credentials")

async def log_audit(message: str):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            'INSERT INTO audit_logs (message, created_at) VALUES (?, ?)',
            (message, datetime.now(timezone.utc).isoformat())
        )
        await db.commit()

# Auth endpoints
@api_router.post("/auth/register")
async def register(user: UserRegister):
    try:
        async with aiosqlite.connect(DB_PATH) as db:
            # Check if user exists
            cursor = await db.execute('SELECT id FROM users WHERE username = ?', (user.username,))
            existing = await cursor.fetchone()
            
            if existing:
                raise HTTPException(status_code=400, detail="Username already exists")
            
            # Hash password and create user
            password_hash = pwd_context.hash(user.password)
            cursor = await db.execute(
                'INSERT INTO users (username, password_hash, role, created_at) VALUES (?, ?, ?, ?)',
                (user.username, password_hash, user.role, datetime.now(timezone.utc).isoformat())
            )
            await db.commit()
            
            user_id = cursor.lastrowid
            
            # Create token
            access_token = create_access_token(
                data={"sub": user.username, "user_id": user_id, "role": user.role}
            )
            
            await log_audit(f"New user registered: {user.username} ({user.role})")
            
            return {
                "access_token": access_token,
                "token_type": "bearer",
                "username": user.username,
                "role": user.role,
                "user_id": user_id
            }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/auth/login")
async def login(user: UserLogin):
    try:
        async with aiosqlite.connect(DB_PATH) as db:
            cursor = await db.execute(
                'SELECT id, username, password_hash, role FROM users WHERE username = ?',
                (user.username,)
            )
            db_user = await cursor.fetchone()
            
            if not db_user or not pwd_context.verify(user.password, db_user[2]):
                raise HTTPException(status_code=401, detail="Invalid username or password")
            
            user_id, username, _, role = db_user
            
            access_token = create_access_token(
                data={"sub": username, "user_id": user_id, "role": role}
            )
            
            return {
                "access_token": access_token,
                "token_type": "bearer",
                "username": username,
                "role": role,
                "user_id": user_id
            }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Candidates endpoints
@api_router.get("/candidates")
async def get_candidates():
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute('SELECT * FROM candidates')
        candidates = await cursor.fetchall()
        return [dict(row) for row in candidates]

# Votes endpoints
@api_router.get("/votes")
async def get_votes():
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute('''
            SELECT c.id, c.name, c.party, COUNT(v.id) as vote_count
            FROM candidates c
            LEFT JOIN votes v ON c.id = v.candidate_id
            GROUP BY c.id, c.name, c.party
            ORDER BY vote_count DESC
        ''')
        results = await cursor.fetchall()
        return [dict(row) for row in results]

@api_router.post("/votes")
async def cast_vote(vote: VoteCast, current_user: dict = Depends(get_current_user)):
    try:
        async with aiosqlite.connect(DB_PATH) as db:
            # Check if user already voted
            cursor = await db.execute(
                'SELECT id FROM votes WHERE user_id = ?',
                (current_user["user_id"],)
            )
            existing = await cursor.fetchone()
            
            if existing:
                raise HTTPException(status_code=400, detail="You have already voted")
            
            # Insert vote
            await db.execute(
                'INSERT INTO votes (user_id, candidate_id, timestamp) VALUES (?, ?, ?)',
                (current_user["user_id"], vote.candidate_id, datetime.now(timezone.utc).isoformat())
            )
            await db.commit()
            
            # Get candidate name
            cursor = await db.execute('SELECT name FROM candidates WHERE id = ?', (vote.candidate_id,))
            candidate = await cursor.fetchone()
            
            await log_audit(f"{current_user['username']} voted for {candidate[0]}")
            
            # Broadcast updated results
            db.row_factory = aiosqlite.Row
            cursor = await db.execute('''
                SELECT c.id, c.name, c.party, COUNT(v.id) as vote_count
                FROM candidates c
                LEFT JOIN votes v ON c.id = v.candidate_id
                GROUP BY c.id, c.name, c.party
                ORDER BY vote_count DESC
            ''')
            results = await cursor.fetchall()
            
            await manager.broadcast({
                "type": "vote_update",
                "data": [dict(row) for row in results]
            })
            
            return {"message": "Vote cast successfully"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/votes/check")
async def check_vote_status(current_user: dict = Depends(get_current_user)):
    async with aiosqlite.connect(DB_PATH) as db:
        cursor = await db.execute(
            'SELECT candidate_id FROM votes WHERE user_id = ?',
            (current_user["user_id"],)
        )
        vote = await cursor.fetchone()
        return {"has_voted": vote is not None, "candidate_id": vote[0] if vote else None}

# Issues endpoints
@api_router.get("/issues")
async def get_issues():
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute('''
            SELECT i.*, u.username, u.role,
                   (SELECT COUNT(*) FROM comments WHERE issue_id = i.id) as comment_count
            FROM issues i
            JOIN users u ON i.created_by = u.id
            ORDER BY i.created_at DESC
        ''')
        issues = await cursor.fetchall()
        return [dict(row) for row in issues]

@api_router.post("/issues")
async def create_issue(issue: IssueCreate, current_user: dict = Depends(get_current_user)):
    try:
        async with aiosqlite.connect(DB_PATH) as db:
            cursor = await db.execute(
                'INSERT INTO issues (title, description, category, status, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)',
                (issue.title, issue.description, issue.category, "Pending", current_user["user_id"], datetime.now(timezone.utc).isoformat())
            )
            await db.commit()
            
            issue_id = cursor.lastrowid
            
            await log_audit(f"{current_user['username']} created issue: {issue.title}")
            
            # Get the created issue
            db.row_factory = aiosqlite.Row
            cursor = await db.execute('''
                SELECT i.*, u.username, u.role
                FROM issues i
                JOIN users u ON i.created_by = u.id
                WHERE i.id = ?
            ''', (issue_id,))
            new_issue = await cursor.fetchone()
            
            await manager.broadcast({
                "type": "issue_created",
                "data": dict(new_issue)
            })
            
            return {"message": "Issue created successfully", "issue_id": issue_id}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.patch("/issues/{issue_id}")
async def update_issue(issue_id: int, update: IssueUpdate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "moderator":
        raise HTTPException(status_code=403, detail="Only moderators can update issue status")
    
    try:
        async with aiosqlite.connect(DB_PATH) as db:
            # Get issue details
            cursor = await db.execute('SELECT title FROM issues WHERE id = ?', (issue_id,))
            issue = await cursor.fetchone()
            
            if not issue:
                raise HTTPException(status_code=404, detail="Issue not found")
            
            # Update status
            await db.execute(
                'UPDATE issues SET status = ? WHERE id = ?',
                (update.status, issue_id)
            )
            await db.commit()
            
            await log_audit(f"{current_user['username']} changed issue '{issue[0]}' status to {update.status}")
            
            # Get updated issue
            db.row_factory = aiosqlite.Row
            cursor = await db.execute('''
                SELECT i.*, u.username, u.role
                FROM issues i
                JOIN users u ON i.created_by = u.id
                WHERE i.id = ?
            ''', (issue_id,))
            updated_issue = await cursor.fetchone()
            
            await manager.broadcast({
                "type": "issue_updated",
                "data": dict(updated_issue)
            })
            
            return {"message": "Issue status updated successfully"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/issues/{issue_id}/upvote")
async def upvote_issue(issue_id: int, current_user: dict = Depends(get_current_user)):
    try:
        async with aiosqlite.connect(DB_PATH) as db:
            # Check if already upvoted
            cursor = await db.execute(
                'SELECT id FROM issue_upvotes WHERE issue_id = ? AND user_id = ?',
                (issue_id, current_user["user_id"])
            )
            existing = await cursor.fetchone()
            
            if existing:
                # Remove upvote
                await db.execute(
                    'DELETE FROM issue_upvotes WHERE issue_id = ? AND user_id = ?',
                    (issue_id, current_user["user_id"])
                )
                await db.execute(
                    'UPDATE issues SET upvotes = upvotes - 1 WHERE id = ?',
                    (issue_id,)
                )
                message = "Upvote removed"
            else:
                # Add upvote
                await db.execute(
                    'INSERT INTO issue_upvotes (issue_id, user_id) VALUES (?, ?)',
                    (issue_id, current_user["user_id"])
                )
                await db.execute(
                    'UPDATE issues SET upvotes = upvotes + 1 WHERE id = ?',
                    (issue_id,)
                )
                message = "Issue upvoted"
            
            await db.commit()
            
            # Get updated upvote count
            cursor = await db.execute('SELECT upvotes FROM issues WHERE id = ?', (issue_id,))
            result = await cursor.fetchone()
            
            await manager.broadcast({
                "type": "issue_upvoted",
                "data": {"issue_id": issue_id, "upvotes": result[0]}
            })
            
            return {"message": message, "upvotes": result[0]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/issues/{issue_id}/comments")
async def get_comments(issue_id: int):
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute('''
            SELECT c.*, u.username, u.role
            FROM comments c
            JOIN users u ON c.user_id = u.id
            WHERE c.issue_id = ?
            ORDER BY c.created_at ASC
        ''', (issue_id,))
        comments = await cursor.fetchall()
        return [dict(row) for row in comments]

@api_router.post("/issues/{issue_id}/comments")
async def add_comment(issue_id: int, comment: IssueComment, current_user: dict = Depends(get_current_user)):
    try:
        async with aiosqlite.connect(DB_PATH) as db:
            await db.execute(
                'INSERT INTO comments (issue_id, user_id, comment, created_at) VALUES (?, ?, ?, ?)',
                (issue_id, current_user["user_id"], comment.comment, datetime.now(timezone.utc).isoformat())
            )
            await db.commit()
            
            await manager.broadcast({
                "type": "comment_added",
                "data": {"issue_id": issue_id}
            })
            
            return {"message": "Comment added successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Audit log endpoints
@api_router.get("/audit-log")
async def get_audit_log():
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100')
        logs = await cursor.fetchall()
        return [dict(row) for row in logs]

# WebSocket endpoint
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_text()
            # Keep connection alive
    except WebSocketDisconnect:
        manager.disconnect(websocket)

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup():
    await init_db()
    logger.info("Database initialized")

@app.on_event("shutdown")
async def shutdown():
    logger.info("Shutting down")