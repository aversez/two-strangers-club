// Option catalogs stored as slugs in the database; labels come from the translation system (opt.<group>.<slug>).
export const INTENTIONS = ["friendship", "dating", "networking", "conversations", "travel_companions", "shared_activities", "couple_friendships", "events"] as const;
export const INTERESTS = ["fine_dining", "wine", "cocktails", "art", "architecture", "design", "music", "jazz", "theatre", "cinema", "literature", "photography", "fashion", "wellness", "yoga", "running", "tennis", "sailing", "skiing", "hiking", "cooking", "coffee", "travel", "entrepreneurship", "technology", "dancing"] as const;
export const LIFESTYLE = ["early_riser", "night_owl", "active", "homebody", "social", "health_conscious", "non_smoker", "pet_lover"] as const;
export const TRAVEL_STYLES = ["spontaneous", "planned", "city_breaks", "beach", "mountains", "luxury", "adventure", "wellness_retreats", "road_trips"] as const;
export const PERSONAL_VALUES = ["honesty", "curiosity", "kindness", "discretion", "ambition", "humour", "loyalty", "openness", "independence", "family"] as const;
export const PERSONALITY = ["introvert", "extrovert", "ambivert", "thoughtful", "adventurous", "calm", "creative", "playful", "analytical"] as const;
export const GENDERS = ["woman", "man", "non_binary", "prefer_not"] as const;
export const RELATIONSHIP_STATUSES = ["single", "in_relationship", "married", "open", "divorced", "prefer_not"] as const;
export const LANGUAGES = ["en", "de", "ro", "fr", "it", "es", "pt", "nl", "pl", "hu"] as const;
export const COUNTRIES = ["DE", "AT", "CH", "RO", "GB", "FR", "IT", "ES", "PT", "NL", "BE", "PL", "HU", "US"] as const;
export const VISIBILITY_LEVELS = ["members", "compatible", "connections", "private"] as const;
export const VISIBILITY_FIELDS = ["age", "location", "profession", "bio", "relationship_status", "languages", "interests", "personality", "lifestyle", "travel_styles", "personal_values", "photos"] as const;
export const REPORT_REASONS = ["fake_profile", "harassment", "inappropriate_content", "spam", "underage", "other"] as const;
export const MEMBERSHIP_STATUSES = ["application_submitted", "verification_pending", "under_review", "approved", "rejected", "suspended"] as const;
export const APP_ROLES = ["super_admin", "admin", "moderator", "event_manager", "partner", "support_agent", "member"] as const;
export const UPCOMING_SECTIONS = ["journeys", "memories", "privileges", "wallet"] as const;

export type VisibilityLevel = (typeof VISIBILITY_LEVELS)[number];
export type VisibilityField = (typeof VISIBILITY_FIELDS)[number];
export type UpcomingSection = (typeof UPCOMING_SECTIONS)[number];
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];
export type AppRole = (typeof APP_ROLES)[number];
export const GAME_MODES = ["solo","duo","group","club","party"] as const;
export const GAME_STYLES = ["conversation","mystery","romance","roleplay","challenge","improv"] as const;
export type OptionGroup = "style" | "game" | "intentions" | "interests" | "lifestyle" | "travel" | "values" | "personality" | "gender" | "relationship" | "language" | "country" | "visibility" | "field" | "report" | "status" | "role" | "post_kind" | "reaction" | "event_category" | "booking_status" | "audience" | "event_status" | "booking_mode";
