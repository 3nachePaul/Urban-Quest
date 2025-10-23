# Urban Quest Bucharest

An interactive treasure hunt application developed for the student association to organize city exploration events. Teams complete location-based quests throughout Bucharest, earning points while exploring the city's landmarks and hidden gems.

## Background

This application was built as a volunteer project for the student association to facilitate interactive city exploration events. The platform enables organizers to create and manage quests while teams compete in real-time challenges.

## Features

**For Participants:**
- Google authentication for easy access
- Team creation and management
- Word-based and media upload quests
- Real-time team chat
- Progress tracking and scoring
- Limited hint system

**For Organizers:**
- Complete admin dashboard
- Quest bank for advance preparation
- Flexible publishing system
- Quest chaining for progressive challenges
- Automated answer verification option
- Submission review interface
- Team management tools
- Announcements system

## Technology Stack

**Frontend:**
- Vanilla JavaScript
- HTML5/CSS3
- Firebase SDK v12

**Backend:**
- Firebase Cloud Functions (Node.js 20)
- Firebase Admin SDK

**Database & Storage:**
- Cloud Firestore (NoSQL)
- Firebase Cloud Storage
- Firebase Authentication

**Hosting:**
- Firebase Hosting

## Usage

### For Event Organizers

**Preparation:**
1. Create quests as drafts in the Quest Bank
2. Configure quest settings (points, auto-approval, dependencies)
3. Set up teams or allow participant registration
4. Test functionality with a demo team

**During Event:**
1. Publish quests at scheduled times
2. Monitor submissions via admin dashboard
3. Review and approve manual submissions
4. Post announcements for updates
5. Track team progress and scores

**After Event:**
1. Review remaining submissions
2. Finalize scores
3. Archive or unpublish active quests

### For Participants

1. Sign in with Google account
2. Create or join a team
3. View available quests on General and Team tabs
4. Submit answers or upload media
5. Use team chat for coordination
6. Track your team's score

## Database Schema

**Collections:**
- User: User profiles and roles
- Team: Team information and scores
- Quest: Quest definitions and settings
- UserQuestProgress: Individual quest completion
- TeamQuestProgress: Team quest completion
- Message: Team chat messages
- Announcement: Admin announcements

## Security

The application implements role-based access control through Firestore security rules:
- Authentication required for all operations
- Admin-only access for quest and team management
- Team data isolation
- Input validation and sanitization
- Secure file uploads with type and size restrictions


## Performance Considerations

- Real-time Firestore listeners for instant updates
- Debounced rendering for optimal performance
- Composite indexes for efficient queries
- CDN-enabled hosting for fast load times

## Browser Compatibility

- Chrome/Edge (latest)
- Firefox (latest)
- Safari (latest)
- Mobile browsers (iOS Safari, Chrome Mobile)

## License

MIT License
