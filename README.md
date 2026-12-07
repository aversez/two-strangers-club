# Two Strangers Club

TWO STRANGERS — Private Social & Experiences Club
1. Project vision
Build a complete, premium, mobile-first social networking and real-world experiences platform called TWO STRANGERS.
Brand slogan: Every connection starts with two strangers.
TWO STRANGERS is not a traditional dating app. It is an exclusive social ecosystem where verified adults, singles and couples can discover compatible people, build authentic connections, participate in private events, travel together and enjoy exclusive membership benefits.
The platform must be welcoming to open-minded, respectful and genuine adults, regardless of whether they are looking for friendship, relationships, networking, social activities or shared experiences.
The core principles are:
Authenticity
Privacy
Trust
Real-world connections
Exclusivity
Freedom of choice
Meaningful experiences
Premium membership
Build a real functional application, not just a landing page or static design prototype.
2. Design system and user experience
Create an exceptionally premium visual identity inspired by Apple, Raya, Soho House and modern luxury lifestyle platforms.
The application should feel like a digital private members' club.
Design requirements:
Apple-inspired minimalism
Premium editorial typography
Warm ivory and champagne colors
Deep charcoal and graphite backgrounds
Subtle metallic accents
Elegant rounded corners
High-quality lifestyle photography
Smooth micro-interactions
Refined animations
Generous white space
Light and dark modes
Skeleton loading states
Beautiful empty states
Responsive desktop, tablet and mobile interfaces
Native-app-like mobile navigation
Avoid excessive gradients, generic SaaS dashboards, aggressive dating-app colors and cheap visual elements.
Create a recognizable TWO STRANGERS wordmark and use consistent branding throughout the entire platform.
Every page must feel like part of the same premium ecosystem.
3. Application architecture
Use:
React
TypeScript
Tailwind CSS
shadcn/ui
Supabase
PostgreSQL
Supabase Authentication
Supabase Storage
Supabase Realtime
Supabase Edge Functions
Stripe for subscriptions and payments
Modular and reusable components
Secure role-based access control
Prepare the architecture for future native iOS and Android applications.
Implement PWA functionality.
Support multilingual functionality:
English
German
Romanian
All interface texts must use a centralized translation system.
Primary currency: EUR.
4. Public landing page
Create a cinematic, premium landing page presenting the concept of TWO STRANGERS.
Hero headline:
The best stories begin with two strangers.
Supporting text:
A private community for meaningful connections, extraordinary experiences and people who are open to more.
Primary buttons:
Become a Member
Explore the Experience
Include sections for:
The philosophy
How it works
Discover extraordinary people
Private social events
Shared travel experiences
Membership benefits
Privacy and safety
Frequently asked questions
Application for membership
Legal information
The landing page should communicate exclusivity without being intimidating or discriminatory.
5. Registration and member verification
Create a premium multi-step onboarding process.
Users must be at least 18 years old.
Registration options:
Email
Phone number
Google
Apple, when configured
Allow users to choose their account type:
Individual
Couple
Individual and couple accounts must support different profile configurations.
Couple profiles must be linked to two independently authenticated and consenting adult users.
Verification workflow:
Email verification
Phone verification
Profile photo verification
Identity verification through a suitable external provider
Manual approval when required
Acceptance of community guidelines
Acceptance of terms and privacy policy
Membership statuses:
Application submitted
Verification pending
Under review
Approved
Rejected
Suspended
Create a clear verification progress interface.
Never expose identity documents publicly. Minimize storage of sensitive verification information.
6. Configurable member profiles
Create advanced customizable profiles.
Profile information may include:
Display name
Age
Gender
Location
Languages
Profession
Biography
Personality
Interests
Lifestyle
Travel preferences
Social preferences
Relationship status
What the member is looking for
Preferred types of connections
Personal values
Photos
Short introduction videos
Questions and answers
Verified member status
Connection intentions:
Friendship
Dating
Social networking
Meaningful conversations
Travel companions
Shared activities
Couple friendships
Events and experiences
Users must be able to select multiple intentions.
Allow members to control the visibility of individual profile fields.
Profile visibility options:
All approved members
Compatible members only
Accepted connections only
Private
Create private photo albums that can be shared selectively with explicit permission.
For couple accounts, allow both partners to manage their shared profile while maintaining control over their own personal information.
7. Intelligent discovery and matching
Build a recommendation system that goes beyond traditional swipe-based dating.
Use explicitly provided preferences and compatible interests to recommend people.
Consider:
Shared interests
Connection intentions
Personality preferences
Languages
Geographic proximity
Lifestyle compatibility
Travel preferences
Availability
Event interests
Mutual preferences
Account type compatibility
Display a compatibility percentage where enough information exists.
Explain recommendations using meaningful indicators such as:
You both enjoy spontaneous travel.
You share five common interests.
You are interested in similar social experiences.
You are both attending an upcoming event.
Create a transparent, explainable initial matching algorithm.
Prepare the architecture for future AI-powered recommendations.
Never infer sensitive personal characteristics without consent.
Members must be able to:
Like profiles
Save profiles privately
React to photos
React to posts
Comment where permitted
Send connection requests
Introduce themselves before connecting
Hide recommendations
Block members
Report inappropriate behavior
Do not make payment or premium membership an automatic indicator of personal compatibility.
8. Connection requests
Create a more meaningful alternative to traditional dating matches.
Allow members to send a personalized introduction explaining:
Why they are interested in connecting
What they have in common
What kind of connection they are looking for
Recipients can:
Accept
Decline
Request more information
Respond before accepting
Ignore
Block or report
Once accepted, members can communicate according to their privacy settings.
Include protection against spam and excessive unsolicited requests.
9. Social network and community feed
Build a fully functional private social network.
Create a personalized feed where approved members can publish:
Photos
Videos
Text posts
Questions
Personal stories
Travel plans
Activity invitations
Event experiences
Polls
Social features:
Reactions
Comments
Replies
Mentions
Saved posts
Follow functionality
Connections
Notifications
Content reporting
Post visibility controls
Create curated community spaces based on interests.
Examples:
Travel Lovers
Fine Dining
Couples Social Club
Singles Experiences
Business & Networking
Wellness & Lifestyle
Outdoor Adventures
Weekend Escapes
Members should be able to discover people organically through shared interests and community interaction.
10. Private messaging
Build a premium real-time messaging system.
Include:
One-to-one conversations
Couple conversations
Group conversations
Event group chats
Text messages
Photos
Videos
Voice messages
Read receipts
Typing indicators
Reactions
Message notifications
Prepare future support for audio and video calls.
Allow users to restrict who can contact them.
Create message requests for users who are not yet connected.
Add reporting, blocking and moderation functionality.
11. TWO STRANGERS Experiences
Create a dedicated marketplace for real-world social experiences.
Experience categories:
Private dinners
Cocktail evenings
Exclusive parties
Singles meetups
Couples experiences
Secret locations
Wellness retreats
Luxury weekends
Adventure experiences
Cultural events
Group travel
Networking events
Private celebrations
Curated social activities
Each event must have:
Cover image
Title
Description
Location
Date and time
Capacity
Participant requirements
Event category
Pricing
Membership benefits
Available places
Organizer information
Cancellation policy
Registration deadline
Privacy settings
Event visibility options:
Public preview
Members only
Selected membership tiers
Invitation only
Private group
Allow members to:
Discover events
Apply for participation
Book tickets
Join waiting lists
Pay using money or eligible points
Receive digital tickets
View booking history
Join event group chats
Review attended experiences
Create QR-code-based digital tickets and an organizer check-in interface.
Do not reveal private event addresses before the applicable booking and approval conditions are met.
12. Signature events
Create a special category called TWO STRANGERS Signature Experiences.
These are professionally organized experiences designed to bring strangers together.
Examples:
Dinner with Strangers
The Secret Table
Six Strangers
Midnight Conversations
The Weekend Escape
Couples Beyond Routine
The Unknown Destination
The Private Circle
Allow administrators to curate participant groups based on voluntarily provided preferences, event requirements and participant availability.
Create an approval-based participation workflow.
These experiences should represent the premium identity of the brand.
13. Photography and video memories
Create a dedicated section called Memories.
Selected events may include professional photography and videography.
Participants can receive professionally edited personal memories depending on their membership or purchased experience.
Content may include:
Personal photographs
Couple photographs
Edited highlight videos
Cinematic event memories
Personalized reels
Travel memories
Private galleries
Create a consent management system.
Every participant must explicitly choose whether they agree to photography, filming and specific uses of their content.
Consent options:
No photography or filming
Private personal content only
Sharing with approved participants
Community publication
Promotional publication
These permissions must be independent and revocable for future use.
Individual participants should only receive footage featuring themselves and other people who have authorized that distribution.
Couples may receive personalized edited videos featuring them.
Do not automatically expose event footage to all participants.
Create a private media library with secure access, download permissions and configurable retention periods.
Administrators must be able to upload edited content and assign it to specific participants.
Premium memberships may include professional photo and video benefits.
14. Travel and shared adventures
Create a dedicated section called Journeys.
Allow administrators and authorized organizers to create:
Weekend trips
European city breaks
Wellness retreats
Beach holidays
Mountain adventures
Luxury travel experiences
Couples retreats
Small group travel
Travel pages must include:
Destination
Dates
Itinerary
Accommodation information
Participant requirements
Available places
Pricing
Included services
Optional upgrades
Booking terms
Group information
Allow members to express interest, apply and book eligible experiences.
Create group chats for confirmed participants.
Prepare the system for partnerships with licensed travel providers and accommodation partners.
15. Membership and monetization
Create a premium membership system with configurable benefits.
Suggested initial membership tiers:
ESSENTIAL — Free
Verified member profile
Limited member discovery
Basic social features
Limited connection requests
Access to selected paid experiences
Basic community participation
PLUS — €19.90/month
Extended discovery
Additional connection requests
Advanced filters
Monthly reward points
Selected event discounts
Enhanced profile customization
Access to exclusive community spaces
PREMIUM — €49.90/month
Expanded discovery and social functionality
Advanced compatibility insights
Priority event booking
Higher monthly reward points
Exclusive experiences
Selected professional photography benefits
Private memories access
Premium event discounts
BLACK — €99.90/month
Exclusive members' circle
Early access to signature experiences
VIP event benefits
Selected professional photo and video packages
Concierge request functionality
Higher monthly reward points
Exclusive travel offers
Invitation-only experiences
COUPLE MEMBERSHIPS
Create dedicated membership plans for verified couples.
Include benefits for both partners, shared experiences and personalized couple memories.
All prices, benefits, points, limitations and membership names must be fully configurable through the admin panel.
Do not hardcode business rules into frontend components.
Support:
Monthly subscriptions
Annual subscriptions
Promotional codes
Membership upgrades
Downgrades
Cancellation
Stripe Checkout
Customer billing portal
Invoices
Payment history
Safety, privacy, blocking and reporting features must never be restricted by membership tier.
16. TWO STRANGERS Points
Create an internal rewards ecosystem called Stranger Points.
Members can earn points through configurable activities such as:
Active membership
Attending experiences
Referral programs
Community participation
Loyalty milestones
Special promotions
Completing eligible activities
Points may be redeemed for:
Event tickets
Event discounts
Membership benefits
Premium experiences
Partner benefits
Photography packages
Personalized videos
Travel discounts
Support payments through:
EUR
Reward points
Combined EUR and points, where permitted
Create a premium digital wallet interface showing:
Current points balance
Earned points
Redeemed points
Expiring points
Transaction history
Available rewards
Implement an immutable server-side transaction ledger.
Points must not be transferable between users or redeemable for cash in the initial version.
Prevent duplicate transactions, unauthorized balance modifications and reward abuse.
17. Partner benefits
Create a section called Privileges.
Partner categories:
Hotels
Restaurants
Wellness centers
Spas
Lifestyle brands
Photographers
Event venues
Travel providers
Luxury services
Entertainment providers
Allow partners to offer:
Exclusive discounts
Special packages
Complimentary upgrades
Member-only offers
Reward point redemption
Unique experiences
Create a partner dashboard to manage offers, reservations and redemptions.
Show eligibility conditions based on membership tier.
18. Member dashboard
The main member dashboard must feel personalized, elegant and editorial.
Include:
Personalized welcome
Recommended members
Upcoming experiences
New connection requests
Latest conversations
Community highlights
Membership overview
Reward points balance
Upcoming journeys
Private memories
Exclusive partner privileges
Mobile bottom navigation:
Home
Discover
Experiences
Messages
Profile
Provide additional navigation for Community, Journeys, Memories, Privileges and Wallet.
Desktop navigation should use a refined sidebar or premium top navigation system.
19. Notifications
Implement in-app notifications and prepare email and push notification integrations.
Notification types:
Connection requests
New messages
Profile interactions
Event invitations
Booking confirmations
Upcoming event reminders
New private memories
Subscription updates
Reward points
Security alerts
Community activity
Allow users to configure notification preferences individually.
20. Administration Command Center
Build a complete administrative dashboard.
User roles:
Super Admin
Administrator
Community Moderator
Event Manager
Partner
Support Agent
Member
Admin modules:
Members
Member database
Verification management
Account approval
Member activity
Membership status
Suspensions
Reports
Account restrictions
Memberships
Membership plan editor
Pricing management
Benefits configuration
Subscription management
Discount campaigns
Membership analytics
Events
Event creation
Participant management
Application review
Waiting lists
Ticketing
Capacity management
Check-in
Revenue overview
Journeys
Travel experience management
Booking management
Participant groups
Travel partner management
Memories
Photo and video uploads
Participant assignment
Consent verification
Media access management
Download permissions
Rewards
Points rules
Reward configuration
Transaction history
Manual adjustments with audit logs
Fraud prevention
Partners
Partner applications
Partner approval
Offers
Redemptions
Performance analytics
Moderation
Reported profiles
Reported messages
Reported posts
Content review
Safety incidents
Moderator actions
Finance and analytics
Monthly recurring revenue
Active subscriptions
Event revenue
Membership conversion
Churn rate
Member acquisition
Event occupancy
Reward liabilities
Refunds
Payment failures
Partner performance
Platform settings
Branding
Languages
Countries
Currencies
Feature flags
Email templates
Legal documents
Notification settings
Verification requirements
Matching algorithm configuration
21. Privacy, security and GDPR
Build the platform using privacy-by-design principles.
Implement:
Supabase Row Level Security for every relevant table
Server-side authorization checks
Secure private storage buckets
Signed media URLs
Role-based permissions
Rate limiting
Audit logs
Account deletion
Personal data export
Consent history
Privacy controls
Session management
Secure payment webhooks
Data retention controls
Content moderation
Blocking and reporting
Age restrictions
Never expose private member information, financial data, identity verification information or private media through public database queries.
Treat sensitive profile information with additional protection and explicit consent where required.
Prepare legal pages for:
Impressum
Privacy Policy
Terms and Conditions
Community Guidelines
Membership Terms
Cancellation and Refund Policy
Event Participation Terms
Photography and Video Consent
Cookie Preferences
Legal templates must be marked for professional review before public launch.
22. Database architecture
Create proper relational database migrations and models for:
Users
Profiles
Couple accounts
Couple account members
Profile preferences
Interests
Profile visibility rules
Verification requests
Connections
Connection requests
Profile interactions
Recommendations
Posts
Comments
Reactions
Communities
Community memberships
Conversations
Conversation participants
Messages
Events
Event applications
Event bookings
Event participants
Event tickets
Waiting lists
Journeys
Journey bookings
Membership plans
Membership benefits
Subscriptions
Payments
Refunds
Wallets
Points transactions
Rewards
Partners
Partner offers
Redemptions
Media assets
Media permissions
Consent records
Notifications
Reports
Moderation actions
Audit logs
Platform settings
Use proper foreign keys, indexes, constraints and timestamps.
Implement permission policies and test access using different account roles.
23. Implementation strategy
Do not deliver only a landing page.
Build the application in functional stages.
Phase 1 — Core platform
Premium design system
Landing page
Registration
Authentication
Onboarding
Member profiles
Couple accounts
Member dashboard
Discovery
Connection requests
Basic administration
Phase 2 — Social functionality
Community feed
Posts
Comments
Reactions
Messaging
Notifications
Profile privacy
Moderation
Phase 3 — Experiences and monetization
Events
Bookings
Digital tickets
Membership plans
Stripe integration
Reward points
Digital wallet
Phase 4 — Premium ecosystem
Journeys
Memories
Media consent
Partner privileges
Couple benefits
Advanced administration
Analytics
Phase 5 — Quality assurance
Mobile optimization
Responsive testing
Security testing
Permission testing
Payment testing
Accessibility
Performance optimization
Translation validation
Error handling
24. Demo content
Create realistic fictional demo content so that the platform looks complete and visually impressive during development.
Include:
24 diverse fictional adult member profiles
Individual and couple profiles
Multiple community posts
12 upcoming events
6 travel experiences
Example private galleries
Partner offers
Membership plans
Example conversations
Notifications
Admin analytics
Clearly identify demo data and separate it from production data.
Provide an isolated demo preview environment for exploring member and administrator interfaces.
Never implement an authentication bypass in production.
25. Functional acceptance criteria
The application must allow a test user to:
Register and complete onboarding.
Create and edit a profile.
Configure discovery preferences.
Discover compatible members.
Send and accept connection requests.
Exchange messages.
Publish a community post.
React and comment.
Discover and book an event.
Select a membership plan.
Complete a test payment.
View reward points.
Redeem eligible rewards.
Access authorized private media.
Manage privacy and consent settings.
An administrator must be able to manage users, memberships, events, rewards, content, partners and private media.
Every visible button must perform a meaningful action or display a clearly labeled unavailable state.
Avoid broken routes, blank pages, placeholder navigation and nonfunctional controls.
Include loading states, validation, success feedback and meaningful error messages.
26. Final development instructions
Act as a senior product designer, full-stack engineer, database architect and security engineer.
Prioritize quality, scalability and maintainability.
Start by defining the complete application architecture, design system, database structure and navigation.
Then immediately implement Phase 1 as a working application.
Maintain a development checklist for all remaining modules.
Do not claim that external integrations work unless they have been configured and tested.
Use safe sandbox or test-mode integrations where production credentials are unavailable.
Preserve previously completed functionality when implementing new modules.
The final product must feel like a premium international private members' club, not a generic dating template.
TWO STRANGERS
Meet differently. Connect deeply. Live more.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/3c96521d-9dd8-49a8-97c9-c298670c08e5).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
