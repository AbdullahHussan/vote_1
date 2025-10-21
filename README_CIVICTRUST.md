# CivicTrust - Transparent Local Governance Platform

## Overview
CivicTrust is a full-stack civic transparency platform that promotes public trust in governance through mock elections, issue reporting, and transparent action tracking.

## Tech Stack
- **Backend**: FastAPI + SQLite + WebSockets
- **Frontend**: React + Tailwind CSS + Recharts
- **Real-time**: Native FastAPI WebSocket for live updates
- **Authentication**: JWT-based auth
- **Database**: SQLite

## Features

### 1. Authentication System
- User registration and login with JWT tokens
- Two user roles:
  - **Citizen**: Can vote, post issues, upvote, and comment
  - **Moderator**: All citizen features + ability to update issue statuses

### 2. VoteSafe Election Tracker
- Mock election with 4 pre-seeded candidates
- Real-time vote counting and visualization
- Live bar charts and pie charts showing vote distribution
- One vote per user (enforced by database constraint)
- WebSocket-powered live updates when votes are cast

### 3. Public Issue Forum
- Citizens can submit issues with:
  - Title and description
  - Category (general, infrastructure, safety, environment, education)
  - Automatic status tracking (Pending, In Progress, Resolved)
- Upvoting system for issues
- Comment functionality on each issue
- Real-time updates when issues are created or modified

### 4. Community Audit Log
- Transparent activity timeline showing:
  - User registrations
  - Votes cast
  - Issues created
  - Status changes by moderators
- Complete immutable record for public accountability
- Auto-refreshing every 5 seconds

### 5. Real-time Updates
- WebSocket connection for instant updates
- Vote results update live across all connected clients
- Issue changes broadcast to all users
- No page refresh needed

## Demo Credentials

**Moderator Account:**
- Username: `moderator`
- Password: `moderator123`

**Or create your own citizen account via registration**

## Database Schema

### Users
- id, username, password_hash, role, created_at

### Candidates
- id, name, party, description

### Votes
- id, user_id, candidate_id, timestamp
- Unique constraint on user_id (one vote per user)

### Issues
- id, title, description, category, status, created_by, created_at, upvotes

### Audit Logs
- id, message, created_at

### Comments
- id, issue_id, user_id, comment, created_at

### Issue Upvotes
- id, issue_id, user_id
- Unique constraint on (issue_id, user_id)

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user

### Elections
- `GET /api/candidates` - Get all candidates
- `GET /api/votes` - Get vote results
- `POST /api/votes` - Cast a vote
- `GET /api/votes/check` - Check if user has voted

### Issues
- `GET /api/issues` - Get all issues
- `POST /api/issues` - Create new issue
- `PATCH /api/issues/:id` - Update issue status (moderator only)
- `POST /api/issues/:id/upvote` - Toggle upvote on issue
- `GET /api/issues/:id/comments` - Get issue comments
- `POST /api/issues/:id/comments` - Add comment

### Audit Log
- `GET /api/audit-log` - Get recent activity logs

### WebSocket
- `WS /ws` - Real-time connection for live updates

## Design Theme
- Professional civic/government aesthetic
- Color palette: Deep blue (#1e3a8a), Emerald green (#059669)
- Typography: Space Grotesk (headings), Inter (body)
- Clean, transparent cards with glassmorphism effects
- Responsive design for all screen sizes

## Key Features
✅ JWT authentication with role-based access
✅ Real-time WebSocket updates for votes and issues
✅ SQLite database with proper foreign keys and constraints
✅ Comprehensive audit logging for transparency
✅ Beautiful responsive UI with Tailwind CSS
✅ Interactive charts with Recharts
✅ One vote per user enforcement
✅ Issue upvoting and commenting system
✅ Moderator controls for issue management
✅ Complete MVP implementation

## Running the Application
The application is already running with supervisord managing both frontend and backend services.

**Backend**: Running on port 8001 (FastAPI + SQLite + WebSockets)
**Frontend**: Running on port 3000 (React)

## Database Location
SQLite database: `/app/backend/civictrust.db`

## Sample Data
The application comes pre-seeded with:
- 4 mock election candidates
- 1 moderator account (moderator/moderator123)

All other data (users, votes, issues) is created through user interaction.
